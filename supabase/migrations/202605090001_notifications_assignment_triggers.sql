-- supabase/migrations/202605090001_notifications_assignment_triggers.sql

-- ── 1. expo_push_token sur profiles ──────────────────────────────────────────
alter table public.profiles
  add column if not exists expo_push_token text;

-- ── 2. Table notifications ────────────────────────────────────────────────────
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  type       text not null check (type in ('mission', 'message', 'system')),
  title      text not null,
  body       text not null,
  data       jsonb,
  read       boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user
  on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;

drop policy if exists "Users read own notifications" on public.notifications;
create policy "Users read own notifications"
  on public.notifications for select using (auth.uid() = user_id);

drop policy if exists "Users update own notifications" on public.notifications;
create policy "Users update own notifications"
  on public.notifications for update using (auth.uid() = user_id);

drop policy if exists "Users delete own notifications" on public.notifications;
create policy "Users delete own notifications"
  on public.notifications for delete using (auth.uid() = user_id);

drop policy if exists "No direct inserts on notifications" on public.notifications;
create policy "No direct inserts on notifications"
  on public.notifications for insert with check (false);

-- ── 3. Correction RLS service_requests : workers avec assignment peuvent lire ─
drop policy if exists "Request participants can read" on public.service_requests;

create policy "Request participants can read"
  on public.service_requests for select using (
    auth.uid() = client_id
    or auth.uid() = assigned_worker_id
    or exists (
      select 1 from public.request_assignments ra
      where ra.request_id = service_requests.id
        and ra.worker_id = auth.uid()
    )
  );

-- ── 4. RPC : demandes proposées au worker avec distance triée ─────────────────
create or replace function public.get_worker_incoming_requests(p_worker_id uuid)
returns table (
  assignment_id   uuid,
  request_id      uuid,
  category_name   text,
  category_slug   text,
  title           text,
  address         text,
  urgency         text,
  estimated_price numeric,
  distance_m      double precision
)
language sql
stable
security definer
set search_path = public, extensions
as $$
  select
    ra.id                                                         as assignment_id,
    sr.id                                                         as request_id,
    sc.name                                                       as category_name,
    sc.slug                                                       as category_slug,
    sr.title,
    sr.address,
    sr.urgency,
    sr.estimated_price,
    case
      when sr.location is not null and wp.last_location is not null
        then st_distance(sr.location, wp.last_location)
      else null
    end                                                           as distance_m
  from public.request_assignments ra
  join public.service_requests     sr on sr.id = ra.request_id
  left join public.service_categories sc on sc.id = sr.category_id
  join public.worker_profiles      wp on wp.user_id = p_worker_id
  where ra.worker_id = p_worker_id
    and ra.status    = 'proposed'
  order by
    case
      when sr.location is not null and wp.last_location is not null
        then st_distance(sr.location, wp.last_location)
    end asc nulls last,
    ra.proposed_at desc;
$$;

-- ── 5. Trigger : distribuer les assignments à l'INSERT d'une service_request ──
create or replace function public.distribute_request_assignments()
returns trigger as $$
begin
  if new.assigned_worker_id is not null then
    -- Demande directe : un seul assignment pour le travailleur choisi
    insert into public.request_assignments (request_id, worker_id, status)
    values (new.id, new.assigned_worker_id, 'proposed')
    on conflict (request_id, worker_id) do nothing;

    insert into public.notifications (user_id, type, title, body, data)
    values (
      new.assigned_worker_id,
      'mission',
      'Nouvelle demande pour vous',
      coalesce(new.title, 'Demande de service'),
      jsonb_build_object('request_id', new.id, 'kind', 'direct')
    );

  else
    -- Broadcast : tous les workers disponibles dans le rayon
    insert into public.request_assignments (request_id, worker_id, status)
    select new.id, wp.user_id, 'proposed'
    from public.worker_profiles wp
    where wp.is_available = true
      and wp.verification_status in ('pending', 'verified')
      and (new.category_id is null or new.category_id = any(wp.category_ids))
      and (
        -- si pas de localisation sur la demande ou le worker, on inclut quand même (ville)
        new.location is null
        or wp.last_location is null
        or st_dwithin(wp.last_location, new.location, wp.service_radius_km * 1000)
      )
    on conflict (request_id, worker_id) do nothing;

    -- Une notification par assignment créé
    insert into public.notifications (user_id, type, title, body, data)
    select
      ra.worker_id,
      'mission',
      'Nouvelle demande près de vous',
      coalesce(new.title, 'Demande de service'),
      jsonb_build_object('request_id', new.id, 'kind', 'broadcast')
    from public.request_assignments ra
    where ra.request_id = new.id
      and ra.status = 'proposed';

    -- Passer la demande en mode recherche
    update public.service_requests set status = 'searching' where id = new.id and status = 'draft';
  end if;

  return new;
end;
$$ language plpgsql security definer set search_path = public, extensions;

drop trigger if exists on_service_request_created on public.service_requests;
create trigger on_service_request_created
  after insert on public.service_requests
  for each row execute function public.distribute_request_assignments();

-- ── 6. Trigger : répondre à un assignment (accept / decline) ─────────────────
create or replace function public.handle_assignment_response()
returns trigger as $$
declare
  v_client_id           uuid;
  v_remaining_proposed  integer;
begin
  -- Ne traiter que les transitions proposed → accepted | declined
  if new.status not in ('accepted', 'declined') then return new; end if;
  if old.status != 'proposed' then return new; end if;

  new.responded_at = now();

  select client_id into v_client_id
  from public.service_requests
  where id = new.request_id;

  if v_client_id is null then return new; end if;

  if new.status = 'accepted' then
    -- Mettre à jour la demande
    update public.service_requests
    set assigned_worker_id = new.worker_id,
        status             = 'accepted'
    where id = new.request_id
      and status in ('draft', 'searching', 'proposed');

    -- Annuler tous les autres assignments en attente
    update public.request_assignments
    set status = 'cancelled'
    where request_id = new.request_id
      and worker_id != new.worker_id
      and status = 'proposed';

    -- Notifier le client
    insert into public.notifications (user_id, type, title, body, data)
    values (
      v_client_id,
      'mission',
      'Demande acceptée',
      'Un prestataire a accepté votre demande.',
      jsonb_build_object('request_id', new.request_id, 'worker_id', new.worker_id)
    );

  elsif new.status = 'declined' then
    select count(*) into v_remaining_proposed
    from public.request_assignments
    where request_id = new.request_id
      and worker_id != new.worker_id
      and status    = 'proposed';

    -- Si plus aucun worker disponible, annuler la demande et notifier le client
    if v_remaining_proposed = 0 then
      update public.service_requests
      set status = 'cancelled'
      where id = new.request_id
        and status in ('proposed', 'searching');

      insert into public.notifications (user_id, type, title, body, data)
      values (
        v_client_id,
        'mission',
        'Demande refusée',
        'Aucun prestataire n''est disponible pour votre demande.',
        jsonb_build_object('request_id', new.request_id)
      );
    end if;
  end if;

  return new;
end;
$$ language plpgsql security definer set search_path = public, extensions;

drop trigger if exists on_assignment_response on public.request_assignments;
create trigger on_assignment_response
  before update on public.request_assignments
  for each row execute function public.handle_assignment_response();

-- ── 7. Index manquant ─────────────────────────────────────────────────────────
-- idx_worker_profiles_available et idx_request_assignments_worker existent déjà dans 202604270001
create index if not exists idx_request_assignments_request_status
  on public.request_assignments (request_id, status);

-- supabase/migrations/202605310003_mission_ratings.sql

-- ── 1. Table des notations ────────────────────────────────────────────────────
create table if not exists public.mission_ratings (
  id          uuid primary key default gen_random_uuid(),
  request_id  uuid not null references public.service_requests(id) on delete cascade,
  rater_id    uuid not null references auth.users(id),
  ratee_id    uuid not null references auth.users(id),
  rating      smallint not null check (rating between 1 and 5),
  created_at  timestamptz not null default now(),
  unique (request_id, rater_id)
);

alter table public.mission_ratings enable row level security;

create policy "Rater can insert own rating"
  on public.mission_ratings for insert
  with check (auth.uid() = rater_id);

create policy "Anyone can read ratings"
  on public.mission_ratings for select using (true);

-- ── 2. Trigger : recalcule rating + completed_jobs sur worker ─────────────────
create or replace function public.update_worker_stats_on_rating()
returns trigger as $$
begin
  update public.worker_profiles
  set
    rating         = (select round(avg(mr.rating)::numeric, 2) from public.mission_ratings mr where mr.ratee_id = new.ratee_id),
    completed_jobs = (select count(*) from public.mission_ratings mr where mr.ratee_id = new.ratee_id)
  where user_id = new.ratee_id;
  return new;
end;
$$ language plpgsql security definer set search_path = public;

create trigger on_mission_rating_created
  after insert on public.mission_ratings
  for each row execute function public.update_worker_stats_on_rating();

-- ── 3. RPC submit_rating ──────────────────────────────────────────────────────
create or replace function public.submit_rating(
  p_request_id  uuid,
  p_rating      smallint
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_client_id uuid;
  v_worker_id uuid;
begin
  select client_id, assigned_worker_id
  into   v_client_id, v_worker_id
  from   public.service_requests
  where  id = p_request_id;

  if v_client_id is null then
    raise exception 'Request not found';
  end if;

  if auth.uid() != v_client_id then
    raise exception 'Not authorized: only the client can rate this mission';
  end if;

  if v_worker_id is null then
    raise exception 'No worker assigned to this mission';
  end if;

  insert into public.mission_ratings (request_id, rater_id, ratee_id, rating)
  values (p_request_id, auth.uid(), v_worker_id, p_rating);

  -- Ferme la mission
  update public.service_requests
  set status = 'closed'
  where id = p_request_id
    and status in ('client_confirmed', 'worker_done');
end;
$$;

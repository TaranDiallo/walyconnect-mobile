-- supabase/migrations/202605310006_mission_timeouts_cron.sql
-- Deux jobs pg_cron :
-- 1. Expire les assignments 'proposed' sans réponse après 30 min.
-- 2. Auto-close les missions 'worker_done' après 48h si le client ne valide pas.

-- ── 1. Expiration des assignments ────────────────────────────────────────────
create or replace function public.expire_stale_assignments()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cancelled_request_ids uuid[];
begin
  -- Marquer expired les assignments proposés depuis > 30 min
  update public.request_assignments
  set status = 'expired'
  where status = 'proposed'
    and proposed_at < now() - interval '30 minutes';

  -- Trouver les demandes dont TOUS les assignments sont terminés (expired/declined/cancelled)
  -- et dont la demande est encore active (searching/proposed)
  select array_agg(distinct ra.request_id)
  into v_cancelled_request_ids
  from public.request_assignments ra
  join public.service_requests sr on sr.id = ra.request_id
  where sr.status in ('searching', 'proposed')
    and not exists (
      select 1 from public.request_assignments ra2
      where ra2.request_id = ra.request_id
        and ra2.status in ('proposed', 'available', 'accepted')
    );

  if v_cancelled_request_ids is null then return; end if;

  -- Annuler ces demandes
  update public.service_requests
  set status    = 'cancelled'::public.service_request_status,
      closed_at = now()
  where id = any(v_cancelled_request_ids)
    and status in ('searching', 'proposed');

  -- Notifier les clients
  insert into public.notifications (user_id, type, title, body, data)
  select
    sr.client_id,
    'mission',
    'Aucun prestataire disponible',
    'Tous les prestataires ont expiré ou refusé votre demande. Vous pouvez relancer la recherche.',
    jsonb_build_object('request_id', sr.id, 'kind', 'all_expired')
  from public.service_requests sr
  where sr.id = any(v_cancelled_request_ids);
end;
$$;

-- ── 2. Auto-close des missions worker_done ────────────────────────────────────
create or replace function public.autoclose_pending_validations()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ids uuid[];
begin
  -- Collecter les missions worker_done depuis > 48h
  select array_agg(id) into v_ids
  from public.service_requests
  where status = 'worker_done'
    and worker_validated_at < now() - interval '48 hours';

  if v_ids is null then return; end if;

  -- Clôturer directement (worker_done → closed)
  -- Le trigger handle_mission_earning gère l'earning pour ce chemin.
  update public.service_requests
  set status    = 'closed'::public.service_request_status,
      closed_at = now()
  where id = any(v_ids);

  -- Notifier les workers que leur paiement est libéré
  insert into public.notifications (user_id, type, title, body, data)
  select
    sr.assigned_worker_id,
    'mission',
    'Paiement libéré',
    'La mission a été clôturée automatiquement. Votre gain est disponible.',
    jsonb_build_object('request_id', sr.id, 'kind', 'auto_closed')
  from public.service_requests sr
  where sr.id = any(v_ids)
    and sr.assigned_worker_id is not null;
end;
$$;

-- ── 3. Planifier avec pg_cron ─────────────────────────────────────────────────
select cron.schedule(
  'expire-stale-assignments',
  '*/5 * * * *',
  'select public.expire_stale_assignments()'
);

select cron.schedule(
  'autoclose-pending-validations',
  '*/30 * * * *',
  'select public.autoclose_pending_validations()'
);

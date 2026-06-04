-- supabase/migrations/202605310007_mission_cleanup_fixes.sql
-- 1. Changer le FK de mission_messages de CASCADE à SET NULL pour conserver
--    l'historique des conversations quand une demande est annulée.
-- 2. Trigger pour annuler les notes d'un worker quand une mission passe en litige.

-- ── 1. Conservation des messages ─────────────────────────────────────────────
alter table public.mission_messages
  drop constraint if exists mission_messages_request_id_fkey;

alter table public.mission_messages
  add constraint mission_messages_request_id_fkey
  foreign key (request_id)
  references public.service_requests(id)
  on delete set null;

-- ── 2. Annuler les notes en cas de litige ─────────────────────────────────────
create or replace function public.void_ratings_on_dispute()
returns trigger as $$
begin
  if new.status = 'disputed' and old.status <> 'disputed'
     and new.assigned_worker_id is not null
  then
    delete from public.mission_ratings
    where request_id = new.id;

    update public.worker_profiles
    set
      rating         = coalesce(
        (select round(avg(mr.rating)::numeric, 2)
           from public.mission_ratings mr
          where mr.ratee_id = new.assigned_worker_id),
        0
      ),
      completed_jobs = (
        select count(*)
          from public.mission_ratings mr
         where mr.ratee_id = new.assigned_worker_id
      )
    where user_id = new.assigned_worker_id;
  end if;
  return new;
end;
$$ language plpgsql security definer set search_path = public;

drop trigger if exists on_mission_disputed on public.service_requests;
create trigger on_mission_disputed
  after update on public.service_requests
  for each row execute function public.void_ratings_on_dispute();

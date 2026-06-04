-- supabase/migrations/202605310005_mission_state_machine.sql
-- Remplace les UPDATE directs non gardés sur service_requests par une RPC
-- qui valide les transitions autorisées selon le rôle (client / worker).
-- Corrige aussi le trigger earning pour gérer worker_done → closed (auto-close).

-- ── 1. RPC transition_mission_status ─────────────────────────────────────────
create or replace function public.transition_mission_status(
  p_request_id uuid,
  p_new_status  text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller_id uuid := auth.uid();
  v_req       record;
  v_role      text;
begin
  select * into v_req
  from   public.service_requests
  where  id = p_request_id
  for update;

  if not found then
    raise exception 'Mission introuvable';
  end if;

  -- Déterminer le rôle de l'appelant
  if v_caller_id = v_req.client_id then
    v_role := 'client';
  elsif v_caller_id = v_req.assigned_worker_id then
    v_role := 'worker';
  else
    raise exception 'Non autorisé';
  end if;

  -- ── Validation des transitions ──────────────────────────────────────────────
  if v_role = 'client' then
    case p_new_status
      when 'cancelled' then
        if v_req.status not in (
          'searching','proposed','accepted','en_route','arrived','in_progress','worker_done'
        ) then
          raise exception 'Annulation impossible depuis l''état %', v_req.status;
        end if;
      when 'client_confirmed' then
        if v_req.status <> 'worker_done' then
          raise exception 'Validation impossible : le prestataire n''a pas encore terminé';
        end if;
      when 'closed' then
        if v_req.status <> 'client_confirmed' then
          raise exception 'Clôture impossible depuis l''état %', v_req.status;
        end if;
      when 'disputed' then
        if v_req.status not in (
          'accepted','en_route','arrived','in_progress','worker_done'
        ) then
          raise exception 'Litige impossible depuis l''état %', v_req.status;
        end if;
      else
        raise exception 'Transition % non autorisée pour le client', p_new_status;
    end case;

  elsif v_role = 'worker' then
    case p_new_status
      when 'en_route' then
        if v_req.status <> 'accepted' then
          raise exception 'Impossible : statut actuel = %', v_req.status;
        end if;
      when 'arrived' then
        if v_req.status <> 'en_route' then
          raise exception 'Impossible : statut actuel = %', v_req.status;
        end if;
      when 'in_progress' then
        if v_req.status <> 'arrived' then
          raise exception 'Impossible : statut actuel = %', v_req.status;
        end if;
      when 'worker_done' then
        if v_req.status <> 'in_progress' then
          raise exception 'Impossible : statut actuel = %', v_req.status;
        end if;
      when 'cancelled' then
        if v_req.status not in ('accepted','en_route','arrived','in_progress') then
          raise exception 'Abandon impossible depuis l''état %', v_req.status;
        end if;
      when 'disputed' then
        if v_req.status not in ('in_progress','worker_done') then
          raise exception 'Litige impossible depuis l''état %', v_req.status;
        end if;
      else
        raise exception 'Transition % non autorisée pour le prestataire', p_new_status;
    end case;
  end if;

  -- ── Appliquer le changement ────────────────────────────────────────────────
  update public.service_requests
  set
    status              = p_new_status::public.service_request_status,
    worker_validated_at = case when p_new_status = 'worker_done'       then now() else worker_validated_at end,
    client_validated_at = case when p_new_status = 'client_confirmed'   then now() else client_validated_at end,
    closed_at           = case when p_new_status in ('closed','cancelled','disputed') then now() else closed_at end,
    updated_at          = now()
  where id = p_request_id;

  -- ── Effets de bord : notifications ────────────────────────────────────────
  if p_new_status = 'cancelled' then
    if v_role = 'client' and v_req.assigned_worker_id is not null then
      update public.request_assignments
      set status = 'cancelled'
      where request_id = p_request_id
        and status in ('proposed','available','accepted');
      insert into public.notifications (user_id, type, title, body, data)
      values (
        v_req.assigned_worker_id, 'mission',
        'Mission annulée',
        'Le client a annulé la demande.',
        jsonb_build_object('request_id', p_request_id)
      );
    elsif v_role = 'worker' then
      update public.request_assignments
      set status = 'cancelled'
      where request_id = p_request_id and worker_id = v_caller_id;
      insert into public.notifications (user_id, type, title, body, data)
      values (
        v_req.client_id, 'mission',
        'Mission abandonnée',
        'Le prestataire a quitté la mission.',
        jsonb_build_object('request_id', p_request_id)
      );
    end if;

  elsif p_new_status = 'disputed' then
    declare
      v_notify uuid;
    begin
      v_notify := case
        when v_role = 'client' then v_req.assigned_worker_id
        else v_req.client_id
      end;
      if v_notify is not null then
        insert into public.notifications (user_id, type, title, body, data)
        values (
          v_notify, 'mission',
          'Litige signalé',
          'Un problème a été signalé sur cette mission. Le support va intervenir.',
          jsonb_build_object('request_id', p_request_id)
        );
      end if;
    end;

  elsif p_new_status = 'worker_done' then
    insert into public.notifications (user_id, type, title, body, data)
    values (
      v_req.client_id, 'mission',
      'Travail terminé',
      'Le prestataire a terminé. Validez pour libérer le paiement.',
      jsonb_build_object('request_id', p_request_id)
    );

  elsif p_new_status = 'en_route' then
    insert into public.notifications (user_id, type, title, body, data)
    values (
      v_req.client_id, 'mission',
      'Prestataire en route',
      'Votre prestataire est en route.',
      jsonb_build_object('request_id', p_request_id)
    );
  end if;

end;
$$;

-- ── 2. Correction trigger earning : gérer worker_done → closed ───────────────
create or replace function public.handle_mission_earning()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_amount numeric;
begin
  if old.status = new.status or new.assigned_worker_id is null then
    return new;
  end if;

  if new.status = 'client_confirmed' and old.status <> 'client_confirmed' then
    v_amount := coalesce(new.final_price, new.estimated_price, 0);
    if v_amount > 0 then
      insert into public.wallet_transactions
        (worker_id, request_id, type, amount_gnf, status, label)
      values
        (new.assigned_worker_id, new.id, 'earning', v_amount, 'pending',
         coalesce(new.title, 'Mission'));
    end if;

  elsif new.status = 'closed' and old.status = 'client_confirmed' then
    update public.wallet_transactions
       set status = 'completed', updated_at = now()
     where request_id = new.id
       and worker_id  = new.assigned_worker_id
       and type       = 'earning'
       and status     = 'pending';

  elsif new.status = 'closed' and old.status = 'worker_done' then
    v_amount := coalesce(new.final_price, new.estimated_price, 0);
    if v_amount > 0 then
      insert into public.wallet_transactions
        (worker_id, request_id, type, amount_gnf, status, label)
      values
        (new.assigned_worker_id, new.id, 'earning', v_amount, 'completed',
         coalesce(new.title, 'Mission'));
    end if;

  elsif new.status in ('cancelled', 'disputed') then
    update public.wallet_transactions
       set status = 'cancelled', updated_at = now()
     where request_id = new.id
       and worker_id  = new.assigned_worker_id
       and type       = 'earning'
       and status     = 'pending';
  end if;

  return new;
end;
$$;

drop trigger if exists on_mission_status_change on public.service_requests;
create trigger on_mission_status_change
  after update on public.service_requests
  for each row execute function public.handle_mission_earning();

grant execute on function public.transition_mission_status(uuid, text) to authenticated;

-- Wallet transactions: one row per financial event (earning, withdrawal, bonus, adjustment).
-- Balance and pending amounts are computed dynamically from this table.
-- All writes go through SECURITY DEFINER functions — users have SELECT only.

create table public.wallet_transactions (
  id           uuid    primary key default gen_random_uuid(),
  worker_id    uuid    not null references auth.users(id) on delete cascade,
  request_id   uuid    references public.service_requests(id) on delete set null,
  type         text    not null check (type in ('earning', 'withdrawal', 'bonus', 'adjustment')),
  -- positive = credit, negative = debit
  amount_gnf   numeric not null,
  status       text    not null default 'pending'
                 check (status in ('pending', 'completed', 'failed', 'cancelled')),
  label        text    not null,
  -- external payment reference (Orange Money txn ID, Paycard ref, etc.)
  reference    text,
  metadata     jsonb   not null default '{}',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index idx_wallet_txn_worker     on public.wallet_transactions (worker_id, created_at desc);
create index idx_wallet_txn_request    on public.wallet_transactions (request_id) where request_id is not null;
create index idx_wallet_txn_status     on public.wallet_transactions (worker_id, status);

create trigger update_wallet_transactions_updated_at
before update on public.wallet_transactions
for each row execute function public.update_updated_at_column();

-- ── RLS ──────────────────────────────────────────────────────────────────────
alter table public.wallet_transactions enable row level security;

-- Workers can only read their own transactions. No direct INSERT/UPDATE/DELETE.
create policy "Workers view own transactions"
  on public.wallet_transactions for select
  using (auth.uid() = worker_id);

-- ── Trigger: auto-create earnings on mission status changes ──────────────────
create or replace function public.handle_mission_earning()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_amount numeric;
begin
  -- Guard: only fire when status actually changes and a worker is assigned.
  if old.status = new.status or new.assigned_worker_id is null then
    return new;
  end if;

  -- client_confirmed → create a pending earning
  if new.status = 'client_confirmed' and old.status != 'client_confirmed' then
    v_amount := coalesce(new.final_price, new.estimated_price, 0);
    if v_amount > 0 then
      insert into public.wallet_transactions
        (worker_id, request_id, type, amount_gnf, status, label)
      values
        (new.assigned_worker_id, new.id, 'earning', v_amount, 'pending',
         coalesce(new.title, 'Mission'));
    end if;

  -- closed → release the pending earning (complete it)
  elsif new.status = 'closed' and old.status = 'client_confirmed' then
    update public.wallet_transactions
       set status = 'completed'
     where request_id = new.id
       and worker_id  = new.assigned_worker_id
       and type       = 'earning'
       and status     = 'pending';

  -- cancelled / disputed → void any pending earning
  elsif new.status in ('cancelled', 'disputed') then
    update public.wallet_transactions
       set status = 'cancelled'
     where request_id = new.id
       and worker_id  = new.assigned_worker_id
       and type       = 'earning'
       and status     = 'pending';
  end if;

  return new;
end;
$$;

create trigger on_mission_status_change
after update on public.service_requests
for each row execute function public.handle_mission_earning();

-- ── RPC: get_worker_wallet() ─────────────────────────────────────────────────
-- Returns the caller's wallet summary: available balance, pending amount,
-- and the 20 most recent transactions.
create or replace function public.get_worker_wallet()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_worker_id   uuid;
  v_balance     numeric;
  v_pending     numeric;
  v_transactions json;
begin
  v_worker_id := auth.uid();
  if v_worker_id is null then
    raise exception 'Not authenticated';
  end if;

  -- Available = sum of all completed transactions (earnings completed, withdrawals completed)
  select coalesce(sum(amount_gnf), 0)
    into v_balance
    from public.wallet_transactions
   where worker_id = v_worker_id
     and status    = 'completed';

  -- Pending = sum of pending credits only (pending earnings not yet released)
  select coalesce(sum(amount_gnf), 0)
    into v_pending
    from public.wallet_transactions
   where worker_id   = v_worker_id
     and status      = 'pending'
     and amount_gnf  > 0;

  -- Last 20 transactions
  select json_agg(t order by t.created_at desc)
    into v_transactions
    from (
      select id, type, amount_gnf, status, label, reference, created_at
        from public.wallet_transactions
       where worker_id = v_worker_id
       order by created_at desc
       limit 20
    ) t;

  return json_build_object(
    'balance_gnf',   v_balance,
    'pending_gnf',   v_pending,
    'transactions',  coalesce(v_transactions, '[]'::json)
  );
end;
$$;

-- ── RPC: request_withdrawal(amount_gnf) ─────────────────────────────────────
-- Creates a pending withdrawal transaction. The actual payout is handled
-- externally (Orange Money, Paycard) and the status is updated by admin/webhook.
create or replace function public.request_withdrawal(p_amount_gnf numeric)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_worker_id uuid;
  v_balance   numeric;
  v_txn_id    uuid;
begin
  v_worker_id := auth.uid();
  if v_worker_id is null then
    raise exception 'Not authenticated';
  end if;

  if p_amount_gnf <= 0 then
    raise exception 'Amount must be positive';
  end if;

  -- Check sufficient available balance
  select coalesce(sum(amount_gnf), 0)
    into v_balance
    from public.wallet_transactions
   where worker_id = v_worker_id
     and status    = 'completed';

  if v_balance < p_amount_gnf then
    raise exception 'Insufficient balance';
  end if;

  insert into public.wallet_transactions
    (worker_id, type, amount_gnf, status, label)
  values
    (v_worker_id, 'withdrawal', -p_amount_gnf, 'pending', 'Demande de retrait')
  returning id into v_txn_id;

  return v_txn_id;
end;
$$;

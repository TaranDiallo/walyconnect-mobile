-- sms_logs: audit trail for every SMS sent through sms-hook
-- message_id + recipient uniqueness allows delivery webhook to find the right row

create table if not exists public.sms_logs (
  id           uuid        primary key default gen_random_uuid(),
  user_id      uuid        references auth.users(id) on delete set null,
  recipient    text        not null,
  message      text        not null,
  sender_name  text,
  message_id   text,
  batch_id     uuid,
  status       text        not null default 'pending'
                             check (status in ('pending', 'sent', 'delivered', 'failed')),
  error        text,
  created_at   timestamptz not null default now(),
  sent_at      timestamptz,
  delivered_at timestamptz
);

create index if not exists sms_logs_user_id_idx on public.sms_logs (user_id);
create index if not exists sms_logs_message_id_idx on public.sms_logs (message_id);
create unique index if not exists sms_logs_message_id_recipient_uidx on public.sms_logs (message_id, recipient)
  where message_id is not null;

alter table public.sms_logs enable row level security;

-- Service role (Edge Functions, triggers) : accès total
do $$ begin
  create policy "sms_logs_service_role_all" on public.sms_logs
    to service_role using (true) with check (true);
exception when duplicate_object then null;
end $$;

-- Utilisateurs authentifiés : lecture de leurs propres logs seulement
do $$ begin
  create policy "sms_logs_users_read_own" on public.sms_logs
    for select to authenticated
    using (user_id = auth.uid());
exception when duplicate_object then null;
end $$;

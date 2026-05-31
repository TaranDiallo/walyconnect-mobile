-- supabase/migrations/202605310004_push_notification_trigger.sql
-- Déclenche un push Expo à chaque notification in-app insérée.
-- Nécessite deux secrets Vault : supabase_url et service_role_key.
-- L'appel pg_net est asynchrone non-bloquant : une erreur push ne fait
-- pas échouer la transaction principale.

create or replace function public.notify_push_on_notification()
returns trigger as $$
declare
  v_url text;
  v_key text;
begin
  select decrypted_secret into v_url
  from vault.decrypted_secrets
  where name = 'supabase_url';

  select decrypted_secret into v_key
  from vault.decrypted_secrets
  where name = 'service_role_key';

  -- Si les secrets ne sont pas configurés, skip silencieusement
  if v_url is null or v_key is null then
    return new;
  end if;

  perform net.http_post(
    url     := v_url || '/functions/v1/send-push',
    body    := jsonb_build_object(
                 'user_id', new.user_id,
                 'title',   new.title,
                 'body',    new.body,
                 'data',    coalesce(new.data, '{}'::jsonb)
               )::text,
    headers := jsonb_build_object(
                 'Content-Type',  'application/json',
                 'Authorization', 'Bearer ' || v_key
               )
  );

  return new;
end;
$$ language plpgsql security definer set search_path = public, vault;

drop trigger if exists on_notification_push on public.notifications;
create trigger on_notification_push
  after insert on public.notifications
  for each row execute function public.notify_push_on_notification();

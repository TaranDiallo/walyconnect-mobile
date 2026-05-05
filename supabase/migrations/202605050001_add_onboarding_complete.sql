-- supabase/migrations/202605050001_add_onboarding_complete.sql
alter table public.profiles
  add column if not exists onboarding_complete boolean not null default false;

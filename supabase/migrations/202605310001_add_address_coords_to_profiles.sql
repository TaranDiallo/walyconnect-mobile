alter table public.profiles
  add column if not exists address text,
  add column if not exists latitude float8,
  add column if not exists longitude float8;

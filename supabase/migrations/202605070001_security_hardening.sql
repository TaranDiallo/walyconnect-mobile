-- ── 1. account_type immuable après onboarding ──────────────────────────────
create or replace function public.guard_account_type_change()
returns trigger as $$
begin
  if old.onboarding_complete = true and new.account_type <> old.account_type then
    raise exception 'account_type cannot be changed after onboarding is complete';
  end if;
  return new;
end;
$$ language plpgsql set search_path = public;

drop trigger if exists no_account_type_change on public.profiles;
create trigger no_account_type_change
  before update on public.profiles
  for each row execute function public.guard_account_type_change();

-- ── 2. RPC update_worker_location ──────────────────────────────────────────
create or replace function public.update_worker_location(
  _lat double precision,
  _lng double precision
)
returns void
language sql
security definer
set search_path = public, extensions
as $$
  update public.worker_profiles
  set
    last_location = st_setsrid(st_makepoint(_lng, _lat), 4326)::geography,
    last_location_at = now()
  where user_id = auth.uid();
$$;

-- ── 3. find_available_workers — catégorie optionnelle + champs enrichis ────
create or replace function public.find_available_workers(
  _lat double precision,
  _lng double precision,
  _radius_km integer default 10,
  _category_id uuid default null
)
returns table (
  worker_id uuid,
  full_name text,
  headline text,
  min_price numeric,
  rating numeric,
  completed_jobs integer,
  distance_m double precision,
  verification_status text
)
language sql
stable
security definer
set search_path = public, extensions
as $$
  select
    wp.user_id,
    p.full_name,
    wp.headline,
    wp.min_price,
    wp.rating,
    wp.completed_jobs,
    st_distance(
      wp.last_location,
      st_setsrid(st_makepoint(_lng, _lat), 4326)::geography
    ) as distance_m,
    wp.verification_status
  from public.worker_profiles wp
  join public.profiles p on p.user_id = wp.user_id
  where wp.is_available = true
    and wp.verification_status in ('pending', 'verified')
    and wp.last_location is not null
    and st_dwithin(
      wp.last_location,
      st_setsrid(st_makepoint(_lng, _lat), 4326)::geography,
      least(_radius_km, wp.service_radius_km) * 1000
    )
    and (_category_id is null or _category_id = any(wp.category_ids))
  order by distance_m asc, wp.rating desc, wp.completed_jobs desc;
$$;

-- ── 4. Storage avatars ─────────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = true,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Authenticated users upload their own avatar" on storage.objects;
create policy "Authenticated users upload their own avatar"
  on storage.objects for insert
  with check (
    bucket_id = 'avatars'
    and auth.role() = 'authenticated'
    and starts_with(name, auth.uid()::text)
  );

drop policy if exists "Authenticated users update their own avatar" on storage.objects;
create policy "Authenticated users update their own avatar"
  on storage.objects for update
  using (
    bucket_id = 'avatars'
    and auth.role() = 'authenticated'
    and starts_with(name, auth.uid()::text)
  );

drop policy if exists "Authenticated users delete their own avatar" on storage.objects;
create policy "Authenticated users delete their own avatar"
  on storage.objects for delete
  using (
    bucket_id = 'avatars'
    and auth.role() = 'authenticated'
    and starts_with(name, auth.uid()::text)
  );

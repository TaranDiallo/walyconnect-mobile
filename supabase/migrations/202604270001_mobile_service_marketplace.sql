-- WalyConnect Mobile service marketplace schema.
-- Recommended for a fresh Supabase project. The legacy web app uses a job-board
-- schema with candidat/recruteur roles and should be migrated deliberately.

create extension if not exists postgis with schema extensions;

do $$
begin
  create type public.account_type as enum ('client', 'worker', 'admin');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.service_request_status as enum (
    'draft',
    'searching',
    'proposed',
    'accepted',
    'en_route',
    'arrived',
    'in_progress',
    'worker_done',
    'client_confirmed',
    'closed',
    'cancelled',
    'disputed'
  );
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.assignment_status as enum ('proposed', 'accepted', 'declined', 'expired', 'cancelled');
exception
  when duplicate_object then null;
end $$;

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  full_name text not null default '',
  account_type public.account_type not null default 'client',
  phone text,
  city text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.service_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  icon text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.worker_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  headline text,
  bio text,
  category_ids uuid[] not null default '{}',
  base_city text,
  service_radius_km integer not null default 8,
  min_price numeric,
  is_available boolean not null default false,
  verification_status text not null default 'pending'
    check (verification_status in ('pending', 'verified', 'rejected')),
  rating numeric not null default 0 check (rating >= 0 and rating <= 5),
  completed_jobs integer not null default 0,
  last_location geography(point, 4326),
  last_location_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.service_requests (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid references public.service_categories(id),
  title text not null,
  description text not null default '',
  address text not null,
  city text,
  location geography(point, 4326),
  urgency text not null default 'now' check (urgency in ('now', 'today', 'scheduled')),
  status public.service_request_status not null default 'draft',
  assigned_worker_id uuid references auth.users(id),
  scheduled_for timestamptz,
  estimated_price numeric,
  final_price numeric,
  client_validated_at timestamptz,
  worker_validated_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.request_assignments (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests(id) on delete cascade,
  worker_id uuid not null references auth.users(id) on delete cascade,
  status public.assignment_status not null default 'proposed',
  proposed_at timestamptz not null default now(),
  responded_at timestamptz,
  unique (request_id, worker_id)
);

create table public.mission_messages (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests(id) on delete cascade,
  reviewer_id uuid not null references auth.users(id) on delete cascade,
  reviewee_id uuid not null references auth.users(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  unique (request_id, reviewer_id)
);

create or replace function public.update_updated_at_column()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql set search_path = public;

create trigger update_profiles_updated_at
before update on public.profiles
for each row execute function public.update_updated_at_column();

create trigger update_worker_profiles_updated_at
before update on public.worker_profiles
for each row execute function public.update_updated_at_column();

create trigger update_service_requests_updated_at
before update on public.service_requests
for each row execute function public.update_updated_at_column();

create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (user_id, full_name, account_type, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'account_type', 'client')::public.account_type,
    new.raw_user_meta_data->>'phone'
  );
  return new;
end;
$$ language plpgsql security definer set search_path = public;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create index idx_worker_profiles_category_ids on public.worker_profiles using gin (category_ids);
create index idx_worker_profiles_available on public.worker_profiles (is_available, verification_status);
create index idx_worker_profiles_location on public.worker_profiles using gist (last_location);
create index idx_service_requests_client on public.service_requests (client_id);
create index idx_service_requests_worker on public.service_requests (assigned_worker_id);
create index idx_service_requests_status on public.service_requests (status);
create index idx_service_requests_location on public.service_requests using gist (location);
create index idx_request_assignments_worker on public.request_assignments (worker_id, status);
create index idx_mission_messages_request on public.mission_messages (request_id, created_at);

alter table public.profiles enable row level security;
alter table public.service_categories enable row level security;
alter table public.worker_profiles enable row level security;
alter table public.service_requests enable row level security;
alter table public.request_assignments enable row level security;
alter table public.mission_messages enable row level security;
alter table public.reviews enable row level security;

create policy "Profiles are readable"
on public.profiles for select using (true);

create policy "Users insert own profile"
on public.profiles for insert with check (auth.uid() = user_id);

create policy "Users update own profile"
on public.profiles for update using (auth.uid() = user_id);

create policy "Categories are readable"
on public.service_categories for select using (active = true);

create policy "Worker profiles are readable"
on public.worker_profiles for select using (true);

create policy "Workers insert own profile"
on public.worker_profiles for insert with check (auth.uid() = user_id);

create policy "Workers update own profile"
on public.worker_profiles for update using (auth.uid() = user_id);

create policy "Clients create own requests"
on public.service_requests for insert with check (auth.uid() = client_id);

create policy "Request participants can read"
on public.service_requests for select using (
  auth.uid() = client_id or auth.uid() = assigned_worker_id
);

create policy "Request participants can update"
on public.service_requests for update using (
  auth.uid() = client_id or auth.uid() = assigned_worker_id
);

create policy "Assignment participants can read"
on public.request_assignments for select using (
  auth.uid() = worker_id
  or exists (
    select 1 from public.service_requests sr
    where sr.id = request_assignments.request_id
    and sr.client_id = auth.uid()
  )
);

create policy "Workers can update own assignments"
on public.request_assignments for update using (auth.uid() = worker_id);

create policy "Messages readable by request participants"
on public.mission_messages for select using (
  exists (
    select 1 from public.service_requests sr
    where sr.id = mission_messages.request_id
    and (sr.client_id = auth.uid() or sr.assigned_worker_id = auth.uid())
  )
);

create policy "Messages insertable by request participants"
on public.mission_messages for insert with check (
  auth.uid() = sender_id
  and exists (
    select 1 from public.service_requests sr
    where sr.id = mission_messages.request_id
    and (sr.client_id = auth.uid() or sr.assigned_worker_id = auth.uid())
  )
);

create policy "Reviews are readable"
on public.reviews for select using (true);

create policy "Participants create reviews"
on public.reviews for insert with check (
  auth.uid() = reviewer_id
  and exists (
    select 1 from public.service_requests sr
    where sr.id = reviews.request_id
    and sr.status = 'closed'
    and (sr.client_id = auth.uid() or sr.assigned_worker_id = auth.uid())
  )
);

create or replace function public.find_available_workers(
  _category_id uuid,
  _lat double precision,
  _lng double precision,
  _radius_km integer default 10
)
returns table (
  worker_id uuid,
  full_name text,
  rating numeric,
  completed_jobs integer,
  distance_m double precision
)
language sql
stable
security definer
set search_path = public, extensions
as $$
  select
    wp.user_id,
    p.full_name,
    wp.rating,
    wp.completed_jobs,
    st_distance(
      wp.last_location,
      st_setsrid(st_makepoint(_lng, _lat), 4326)::geography
    ) as distance_m
  from public.worker_profiles wp
  join public.profiles p on p.user_id = wp.user_id
  where wp.is_available = true
    and wp.verification_status in ('pending', 'verified')
    and _category_id = any(wp.category_ids)
    and wp.last_location is not null
    and st_dwithin(
      wp.last_location,
      st_setsrid(st_makepoint(_lng, _lat), 4326)::geography,
      least(_radius_km, wp.service_radius_km) * 1000
    )
  order by distance_m asc, wp.rating desc, wp.completed_jobs desc;
$$;

insert into public.service_categories (slug, name, description, icon)
values
  ('plumbing', 'Plomberie', 'Fuite, robinet, canalisation', 'water'),
  ('electricity', 'Électricité', 'Panne, prise, éclairage', 'flash'),
  ('carpentry', 'Menuiserie', 'Porte, meuble, montage', 'hammer'),
  ('painting', 'Peinture', 'Mur, retouche, rénovation', 'color-palette'),
  ('masonry', 'Maçonnerie', 'Réparation, pose, finition', 'cube'),
  ('cleaning', 'Nettoyage', 'Maison, bureau, chantier', 'sparkles')
on conflict (slug) do update
set name = excluded.name,
    description = excluded.description,
    icon = excluded.icon,
    active = true;

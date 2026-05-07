-- Update find_available_workers to return full worker preview data.
-- The original function was missing headline, min_price, verification_status,
-- and primary_category_id — fields the mobile app needs to display worker cards
-- and pre-select the correct service category when a worker is chosen.
--
-- Also makes _category_id optional (default null) so the home screen can load
-- all nearby workers without needing to filter by category upfront.

drop function if exists public.find_available_workers(uuid, double precision, double precision, integer);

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
  min_price integer,
  rating numeric,
  completed_jobs integer,
  distance_m double precision,
  verification_status text,
  primary_category_id uuid
)
language sql
stable
security definer
set search_path = public, extensions
as $$
  select
    wp.user_id                                                       as worker_id,
    p.full_name,
    wp.headline,
    wp.min_price,
    wp.rating,
    wp.completed_jobs,
    st_distance(
      wp.last_location,
      st_setsrid(st_makepoint(_lng, _lat), 4326)::geography
    )                                                                as distance_m,
    wp.verification_status::text,
    wp.category_ids[1]                                               as primary_category_id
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

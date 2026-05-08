-- Returns all data the client tracking screen needs in one call.
-- ST_AsGeoJSON converts the geography last_location column to usable {lat, lng} coordinates.

create or replace function public.get_mission_tracking(p_request_id uuid)
returns json
language sql
stable
security definer
set search_path = public, extensions
as $$
  select json_build_object(
    'id',                sr.id,
    'status',            sr.status::text,
    'title',             sr.title,
    'address',           sr.address,
    'worker_id',         wp.user_id,
    'worker_name',       p.full_name,
    'worker_headline',   wp.headline,
    'worker_phone',      p.phone,
    'worker_avatar_url', p.avatar_url,
    'worker_rating',     wp.rating,
    'worker_location',   case
                           when wp.last_location is not null
                           then st_asgeojson(wp.last_location)::json
                           else null
                         end
  )
  from public.service_requests sr
  left join public.worker_profiles wp on wp.user_id = sr.assigned_worker_id
  left join public.profiles p         on p.user_id  = wp.user_id
  where sr.id = p_request_id;
$$;

grant execute on function public.get_mission_tracking(uuid) to authenticated, anon;

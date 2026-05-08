-- RPC: get_request_detail
-- Accessible to the client, the assigned worker, and any worker who has
-- an assignment (any status) for this request — bypasses the base RLS
-- which only allows client_id OR assigned_worker_id.
CREATE OR REPLACE FUNCTION public.get_request_detail(p_request_id uuid)
RETURNS TABLE (
  request_id      uuid,
  title           text,
  description     text,
  address         text,
  urgency         text,
  estimated_price numeric,
  scheduled_for   timestamptz,
  category_name   text,
  category_icon   text,
  client_id       uuid,
  client_name     text,
  client_phone    text,
  client_avatar   text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.service_requests sr
    WHERE sr.id = p_request_id
      AND (
        sr.client_id = auth.uid()
        OR sr.assigned_worker_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM public.request_assignments ra
          WHERE ra.request_id = p_request_id
            AND ra.worker_id = auth.uid()
        )
      )
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  RETURN QUERY
  SELECT
    sr.id,
    sr.title,
    sr.description,
    sr.address,
    sr.urgency,
    sr.estimated_price,
    sr.scheduled_for,
    sc.name,
    sc.icon,
    p.user_id,
    p.full_name,
    p.phone,
    p.avatar_url
  FROM public.service_requests sr
  LEFT JOIN public.service_categories sc ON sc.id = sr.category_id
  LEFT JOIN public.profiles p ON p.user_id = sr.client_id
  WHERE sr.id = p_request_id;
END;
$$;

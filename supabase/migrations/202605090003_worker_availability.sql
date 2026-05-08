-- ── 1. Contrainte sur les statuts valides d'assignment ──────────────────────
ALTER TABLE public.request_assignments
  ADD CONSTRAINT request_assignments_status_check
  CHECK (status IN ('proposed', 'available', 'accepted', 'declined', 'expired', 'cancelled'));

-- ── 2. Mise à jour du RPC get_worker_incoming_requests ───────────────────────
-- Ajoute is_direct : true si la demande est adressée directement au worker
CREATE OR REPLACE FUNCTION public.get_worker_incoming_requests(p_worker_id uuid)
RETURNS TABLE (
  assignment_id   uuid,
  request_id      uuid,
  category_name   text,
  category_slug   text,
  title           text,
  address         text,
  urgency         text,
  estimated_price numeric,
  distance_m      double precision,
  is_direct       boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT
    ra.id                                                             AS assignment_id,
    sr.id                                                             AS request_id,
    sc.name                                                           AS category_name,
    sc.slug                                                           AS category_slug,
    sr.title,
    sr.address,
    sr.urgency,
    sr.estimated_price,
    CASE
      WHEN sr.location IS NOT NULL AND wp.last_location IS NOT NULL
        THEN ST_Distance(sr.location, wp.last_location)
      ELSE NULL
    END                                                               AS distance_m,
    (sr.assigned_worker_id = p_worker_id)                            AS is_direct
  FROM public.request_assignments ra
  JOIN public.service_requests     sr ON sr.id = ra.request_id
  LEFT JOIN public.service_categories sc ON sc.id = sr.category_id
  JOIN public.worker_profiles      wp ON wp.user_id = p_worker_id
  WHERE ra.worker_id = p_worker_id
    AND ra.status    = 'proposed'
  ORDER BY
    CASE
      WHEN sr.location IS NOT NULL AND wp.last_location IS NOT NULL
        THEN ST_Distance(sr.location, wp.last_location)
    END ASC NULLS LAST,
    ra.proposed_at DESC;
$$;

-- ── 3. RPC express_worker_availability ───────────────────────────────────────
-- Le worker exprime sa disponibilité sur une demande broadcast :
-- passe l'assignment à 'available' et notifie le client.
CREATE OR REPLACE FUNCTION public.express_worker_availability(p_assignment_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_worker_id   uuid;
  v_request_id  uuid;
  v_client_id   uuid;
  v_title       text;
  v_worker_name text;
BEGIN
  SELECT ra.worker_id, ra.request_id
  INTO   v_worker_id, v_request_id
  FROM   public.request_assignments ra
  WHERE  ra.id        = p_assignment_id
    AND  ra.worker_id = auth.uid()
    AND  ra.status    = 'proposed';

  IF v_worker_id IS NULL THEN
    RAISE EXCEPTION 'Assignment introuvable ou non autorisé';
  END IF;

  SELECT sr.client_id, sr.title
  INTO   v_client_id, v_title
  FROM   public.service_requests sr
  WHERE  sr.id = v_request_id;

  SELECT p.full_name
  INTO   v_worker_name
  FROM   public.profiles p
  WHERE  p.user_id = v_worker_id;

  UPDATE public.request_assignments
  SET    status = 'available'
  WHERE  id = p_assignment_id;

  INSERT INTO public.notifications (user_id, type, title, body, data)
  VALUES (
    v_client_id,
    'mission',
    'Un prestataire est disponible',
    COALESCE(v_worker_name, 'Un prestataire')
      || ' peut intervenir pour "' || COALESCE(v_title, 'votre demande') || '".',
    jsonb_build_object(
      'request_id',   v_request_id,
      'worker_id',    v_worker_id,
      'assignment_id', p_assignment_id,
      'kind',         'worker_available'
    )
  );
END;
$$;

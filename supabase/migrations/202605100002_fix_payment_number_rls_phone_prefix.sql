-- Fix 1: Add missing payment_number column (was in local migration but never applied via MCP)
ALTER TABLE public.worker_profiles
  ADD COLUMN IF NOT EXISTS payment_number text;

-- Fix 2: Remove infinite RLS recursion on service_requests.
--   The SELECT policy was referencing request_assignments, which itself references
--   service_requests → infinite loop on any request_assignments query.
--   Revert to the original simple policy; worker access uses SECURITY DEFINER RPCs.
DROP POLICY IF EXISTS "Request participants can read" ON public.service_requests;

CREATE POLICY "Request participants can read"
  ON public.service_requests FOR SELECT
  USING (
    auth.uid() = client_id
    OR auth.uid() = assigned_worker_id
  );

-- Fix 3: Normalise existing phone numbers to E.164 format (add missing + prefix)
UPDATE public.profiles
   SET phone = '+' || phone
 WHERE phone IS NOT NULL
   AND phone NOT LIKE '+%'
   AND phone <> '';

UPDATE public.worker_profiles
   SET payment_number = '+' || payment_number
 WHERE payment_number IS NOT NULL
   AND payment_number NOT LIKE '+%'
   AND payment_number <> '';

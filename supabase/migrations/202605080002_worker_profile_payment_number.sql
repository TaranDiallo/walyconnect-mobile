-- Add payment number field for Orange Money / Paycard payout accounts
ALTER TABLE public.worker_profiles
  ADD COLUMN IF NOT EXISTS payment_number text;

-- Add identity document tracking and payment method to worker profiles
ALTER TABLE public.worker_profiles
  ADD COLUMN IF NOT EXISTS identity_document_url text,
  ADD COLUMN IF NOT EXISTS payment_method text;

-- Private bucket for identity documents (not public — admin reviews only)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'identity-documents',
  'identity-documents',
  false,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'worker_upload_own_identity_doc'
  ) THEN
    CREATE POLICY "worker_upload_own_identity_doc"
    ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (
      bucket_id = 'identity-documents'
      AND (storage.foldername(name))[1] = auth.uid()::text
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'worker_read_own_identity_doc'
  ) THEN
    CREATE POLICY "worker_read_own_identity_doc"
    ON storage.objects FOR SELECT TO authenticated
    USING (
      bucket_id = 'identity-documents'
      AND (storage.foldername(name))[1] = auth.uid()::text
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'worker_update_own_identity_doc'
  ) THEN
    CREATE POLICY "worker_update_own_identity_doc"
    ON storage.objects FOR UPDATE TO authenticated
    USING (
      bucket_id = 'identity-documents'
      AND (storage.foldername(name))[1] = auth.uid()::text
    );
  END IF;
END
$$;

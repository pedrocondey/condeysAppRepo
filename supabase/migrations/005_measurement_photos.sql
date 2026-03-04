-- ============================================================
-- Migration 005: Progress photos for body measurements
-- ============================================================

-- Add 3 photo URL columns to body_measurements
ALTER TABLE public.body_measurements
  ADD COLUMN IF NOT EXISTS photo_front_url TEXT,
  ADD COLUMN IF NOT EXISTS photo_side_url  TEXT,
  ADD COLUMN IF NOT EXISTS photo_back_url  TEXT;

-- ============================================================
-- Supabase Storage bucket: progress-photos (private)
-- Create via Dashboard → Storage → New bucket (name: progress-photos, private)
-- Then run the RLS policies below.
-- ============================================================

-- Client: full access to their own folder ({client_id}/...)
DROP POLICY IF EXISTS "client_progress_photos_all" ON storage.objects;
CREATE POLICY "client_progress_photos_all"
  ON storage.objects FOR ALL
  USING (
    bucket_id = 'progress-photos'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'progress-photos'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- PT: read photos of their own clients
DROP POLICY IF EXISTS "pt_progress_photos_select" ON storage.objects;
CREATE POLICY "pt_progress_photos_select"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'progress-photos'
    AND public.current_user_role() = 'personal_trainer'
    AND EXISTS (
      SELECT 1 FROM public.client_profiles cp
      WHERE cp.profile_id::text = (storage.foldername(name))[1]
        AND cp.pt_id = auth.uid()
    )
  );

-- Admin: full access
DROP POLICY IF EXISTS "admin_progress_photos_all" ON storage.objects;
CREATE POLICY "admin_progress_photos_all"
  ON storage.objects FOR ALL
  USING (
    bucket_id = 'progress-photos'
    AND public.current_user_role() = 'admin'
  );

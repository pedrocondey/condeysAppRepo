-- ============================================================
-- Migration 007: Allow PT to insert/update client measurements
-- ============================================================

-- PT: insert measurements for their own clients
DROP POLICY IF EXISTS "pt_insert_client_measurements" ON public.body_measurements;
CREATE POLICY "pt_insert_client_measurements"
  ON public.body_measurements FOR INSERT
  WITH CHECK (
    public.current_user_role() = 'personal_trainer'
    AND public.is_pt_of_client(client_id)
  );

-- PT: update measurements of their own clients
DROP POLICY IF EXISTS "pt_update_client_measurements" ON public.body_measurements;
CREATE POLICY "pt_update_client_measurements"
  ON public.body_measurements FOR UPDATE
  USING (
    public.current_user_role() = 'personal_trainer'
    AND public.is_pt_of_client(client_id)
  )
  WITH CHECK (
    public.current_user_role() = 'personal_trainer'
    AND public.is_pt_of_client(client_id)
  );

-- ============================================================
-- Allow PT to upload progress photos for their own clients
-- (path: {client_id}/{measurement_id}/{angle}.jpg)
-- ============================================================

DROP POLICY IF EXISTS "pt_progress_photos_insert" ON storage.objects;
CREATE POLICY "pt_progress_photos_insert"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'progress-photos'
    AND public.current_user_role() = 'personal_trainer'
    AND EXISTS (
      SELECT 1 FROM public.client_profiles cp
      WHERE cp.profile_id::text = (storage.foldername(name))[1]
        AND cp.pt_id = auth.uid()
    )
  );

-- Allow PTs to create signed URLs (SELECT) for files uploaded by their clients
-- Client-uploaded files live at: client/{client_id}/{uuid}-{filename}
-- The existing pt_client_docs_all policy only covers {pt_id}/... paths.

CREATE POLICY "pt_read_client_uploaded_docs"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'client-docs'
    AND public.current_user_role() = 'personal_trainer'
    AND (storage.foldername(name))[1] = 'client'
    AND EXISTS (
      SELECT 1 FROM public.client_profiles cp
      WHERE cp.profile_id::text = (storage.foldername(name))[2]
        AND cp.pt_id = auth.uid()
    )
  );

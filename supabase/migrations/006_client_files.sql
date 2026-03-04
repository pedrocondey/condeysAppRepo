-- ============================================================
-- Migration 006: Client files (PT ↔ Client document exchange)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.client_files (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  pt_id        UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  filename     TEXT NOT NULL,
  mime_type    TEXT NOT NULL,
  file_size    BIGINT,
  description  TEXT,
  uploaded_by  UUID NOT NULL REFERENCES public.profiles(id),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.client_files ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "pt_client_files_all"          ON public.client_files;
DROP POLICY IF EXISTS "client_own_files_select"       ON public.client_files;
DROP POLICY IF EXISTS "client_own_files_insert"       ON public.client_files;
DROP POLICY IF EXISTS "admin_client_files_all"        ON public.client_files;

-- PT: full access to files of their own clients
CREATE POLICY "pt_client_files_all"
  ON public.client_files FOR ALL
  USING (
    public.current_user_role() = 'personal_trainer'
    AND EXISTS (
      SELECT 1 FROM public.client_profiles cp
      WHERE cp.profile_id = client_files.client_id
        AND cp.pt_id = auth.uid()
    )
  )
  WITH CHECK (
    public.current_user_role() = 'personal_trainer'
    AND EXISTS (
      SELECT 1 FROM public.client_profiles cp
      WHERE cp.profile_id = client_files.client_id
        AND cp.pt_id = auth.uid()
    )
  );

-- Client: can read own files
CREATE POLICY "client_own_files_select"
  ON public.client_files FOR SELECT
  USING (client_id = auth.uid());

-- Client: can insert files for themselves
CREATE POLICY "client_own_files_insert"
  ON public.client_files FOR INSERT
  WITH CHECK (client_id = auth.uid() AND uploaded_by = auth.uid());

-- Admin: full access
CREATE POLICY "admin_client_files_all"
  ON public.client_files FOR ALL
  USING (public.current_user_role() = 'admin');

-- ============================================================
-- Supabase Storage bucket: client-docs (private)
-- Create via Dashboard → Storage → New bucket (name: client-docs, private)
-- Then run the RLS policies below.
-- ============================================================

-- PT uploads files for their clients (path: {pt_id}/{client_id}/{uuid}-{filename})
DROP POLICY IF EXISTS "pt_client_docs_all"   ON storage.objects;
DROP POLICY IF EXISTS "client_docs_own"      ON storage.objects;
DROP POLICY IF EXISTS "admin_client_docs_all" ON storage.objects;

CREATE POLICY "pt_client_docs_all"
  ON storage.objects FOR ALL
  USING (
    bucket_id = 'client-docs'
    AND public.current_user_role() = 'personal_trainer'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'client-docs'
    AND public.current_user_role() = 'personal_trainer'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Client uploads their own docs (path: client/{client_id}/{uuid}-{filename})
CREATE POLICY "client_docs_own"
  ON storage.objects FOR ALL
  USING (
    bucket_id = 'client-docs'
    AND (storage.foldername(name))[1] = 'client'
    AND (storage.foldername(name))[2] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'client-docs'
    AND (storage.foldername(name))[1] = 'client'
    AND (storage.foldername(name))[2] = auth.uid()::text
  );

-- Admin: full access
CREATE POLICY "admin_client_docs_all"
  ON storage.objects FOR ALL
  USING (
    bucket_id = 'client-docs'
    AND public.current_user_role() = 'admin'
  );

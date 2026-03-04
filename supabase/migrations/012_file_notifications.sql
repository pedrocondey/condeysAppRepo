-- Add read_at to track when the recipient first opens a file
-- NULL = unread (shows as notification); NOT NULL = read (dismissed)
ALTER TABLE public.client_files
  ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ;

-- PT can mark as read files uploaded by their clients (uploaded_by = client, not PT)
CREATE POLICY "pt_can_mark_client_files_read"
  ON public.client_files FOR UPDATE
  USING (
    uploaded_by != auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.client_profiles cp
      WHERE cp.profile_id = client_files.client_id
        AND cp.pt_id = auth.uid()
    )
  );

-- Client can mark as read files uploaded by their PT (uploaded_by != client)
CREATE POLICY "client_can_mark_pt_files_read"
  ON public.client_files FOR UPDATE
  USING (
    client_id = auth.uid()
    AND uploaded_by != auth.uid()
  );

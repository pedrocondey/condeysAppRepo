-- Add updated_at to pt_sessions so we can show accurate notification timestamps.
-- updated_at reflects the last meaningful change (creation, cancellation, etc.)
-- rather than the static created_at.

ALTER TABLE public.pt_sessions
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Backfill: set updated_at = created_at for existing rows
UPDATE public.pt_sessions SET updated_at = created_at WHERE updated_at = NOW();

-- Trigger: auto-update updated_at on every UPDATE
CREATE OR REPLACE FUNCTION public.set_pt_sessions_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS pt_sessions_updated_at_trigger ON public.pt_sessions;

CREATE TRIGGER pt_sessions_updated_at_trigger
  BEFORE UPDATE ON public.pt_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_pt_sessions_updated_at();

-- Add cancellation_reason to pt_sessions
ALTER TABLE public.pt_sessions
  ADD COLUMN IF NOT EXISTS cancellation_reason TEXT;

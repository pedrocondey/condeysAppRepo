-- Add status column to pt_sessions
ALTER TABLE public.pt_sessions
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'pending'
  CHECK (status IN ('pending', 'completed', 'cancelled'));

-- PT can update session status (cancel / complete)
-- The existing pt_manage_sessions policy (FOR ALL) already covers UPDATE,
-- so no new policy is strictly needed. Adding a named one for clarity only
-- if the existing policy is SELECT-only. Drop and recreate if needed.

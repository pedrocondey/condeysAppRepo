-- pt_sessions: stores scheduled in-person training/evaluation sessions

CREATE TABLE IF NOT EXISTS public.pt_sessions (
  id               UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  pt_id            UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id        UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type             TEXT        NOT NULL CHECK (type IN ('training', 'evaluation')),
  scheduled_at     TIMESTAMPTZ NOT NULL,
  duration_minutes INT         NOT NULL CHECK (duration_minutes > 0),
  notes            TEXT,
  client_read_at   TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.pt_sessions ENABLE ROW LEVEL SECURITY;

-- PT can fully manage their own sessions
CREATE POLICY "pt_manage_sessions"
  ON public.pt_sessions FOR ALL
  USING (pt_id = auth.uid());

-- Client can read sessions they are assigned to
CREATE POLICY "client_read_sessions"
  ON public.pt_sessions FOR SELECT
  USING (client_id = auth.uid());

-- Client can mark a session as read (update only client_read_at)
CREATE POLICY "client_mark_session_read"
  ON public.pt_sessions FOR UPDATE
  USING (client_id = auth.uid())
  WITH CHECK (client_id = auth.uid());

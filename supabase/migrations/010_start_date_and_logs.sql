-- ============================================================
-- Migration 010: Add start_date to workout_plans + workout_exercise_logs
-- Run this in the Supabase SQL Editor
-- ============================================================

-- ── 1. Add start_date to workout_plans ───────────────────────────────────────

ALTER TABLE public.workout_plans
  ADD COLUMN IF NOT EXISTS start_date DATE;

-- Backfill: use created_at date for existing rows
UPDATE public.workout_plans
  SET start_date = created_at::date
  WHERE start_date IS NULL;

-- Set NOT NULL and default for future rows
ALTER TABLE public.workout_plans
  ALTER COLUMN start_date SET NOT NULL,
  ALTER COLUMN start_date SET DEFAULT CURRENT_DATE;

-- ── 2. workout_exercise_logs ──────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.workout_exercise_logs (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workout_day_exercise_id  UUID NOT NULL REFERENCES public.workout_day_exercises(id) ON DELETE CASCADE,
  client_id                UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  logged_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reps_done                SMALLINT,
  weight_kg                NUMERIC(5,2),
  notes                    TEXT
);

ALTER TABLE public.workout_exercise_logs ENABLE ROW LEVEL SECURITY;

-- Client: full access to own logs
DROP POLICY IF EXISTS "client_own_logs_all" ON public.workout_exercise_logs;
CREATE POLICY "client_own_logs_all" ON public.workout_exercise_logs FOR ALL
  USING (client_id = auth.uid())
  WITH CHECK (client_id = auth.uid());

-- PT: read-only access to logs of their clients
DROP POLICY IF EXISTS "pt_client_logs_select" ON public.workout_exercise_logs;
CREATE POLICY "pt_client_logs_select" ON public.workout_exercise_logs FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.workout_day_exercises wde
      JOIN public.workout_days wd ON wd.id = wde.workout_day_id
      JOIN public.workout_plans wp ON wp.id = wd.workout_plan_id
      WHERE wde.id = workout_exercise_logs.workout_day_exercise_id
        AND wp.pt_id = auth.uid()
    )
  );

-- Admin: full access
DROP POLICY IF EXISTS "admin_logs_all" ON public.workout_exercise_logs;
CREATE POLICY "admin_logs_all" ON public.workout_exercise_logs FOR ALL
  USING (public.current_user_role() = 'admin');

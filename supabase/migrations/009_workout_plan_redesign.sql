-- ============================================================
-- Migration 009: Workout Plan Redesign
-- Adds per-day structure: workout_plans → workout_days → workout_day_exercises
-- Run this in the Supabase SQL Editor
-- ============================================================

-- ── 1. Alter workout_plans ────────────────────────────────────────────────────

ALTER TABLE public.workout_plans
  ADD COLUMN IF NOT EXISTS client_id     UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS end_date      DATE,
  ADD COLUMN IF NOT EXISTS days_per_week SMALLINT NOT NULL DEFAULT 3;

-- RLS: allow client to read their own plan directly
DROP POLICY IF EXISTS "client_own_workout_plan_select" ON public.workout_plans;
CREATE POLICY "client_own_workout_plan_select" ON public.workout_plans FOR SELECT
  USING (client_id = auth.uid());

-- ── 2. workout_days ───────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.workout_days (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workout_plan_id UUID NOT NULL REFERENCES public.workout_plans(id) ON DELETE CASCADE,
  day_number      SMALLINT NOT NULL,
  name            TEXT,
  UNIQUE (workout_plan_id, day_number)
);

ALTER TABLE public.workout_days ENABLE ROW LEVEL SECURITY;

-- PT: full access to days of their own plans
DROP POLICY IF EXISTS "pt_workout_days_all" ON public.workout_days;
CREATE POLICY "pt_workout_days_all" ON public.workout_days FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.workout_plans wp
      WHERE wp.id = workout_days.workout_plan_id
        AND wp.pt_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.workout_plans wp
      WHERE wp.id = workout_days.workout_plan_id
        AND wp.pt_id = auth.uid()
    )
  );

-- Client: read their own days
DROP POLICY IF EXISTS "client_workout_days_select" ON public.workout_days;
CREATE POLICY "client_workout_days_select" ON public.workout_days FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.workout_plans wp
      WHERE wp.id = workout_days.workout_plan_id
        AND wp.client_id = auth.uid()
    )
  );

-- Admin: full access
DROP POLICY IF EXISTS "admin_workout_days_all" ON public.workout_days;
CREATE POLICY "admin_workout_days_all" ON public.workout_days FOR ALL
  USING (public.current_user_role() = 'admin');

-- ── 3. workout_day_exercises ──────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.workout_day_exercises (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workout_day_id   UUID NOT NULL REFERENCES public.workout_days(id) ON DELETE CASCADE,
  exercisedb_id    TEXT NOT NULL,
  exercise_name    TEXT NOT NULL,
  exercise_gif_url TEXT,
  exercise_muscles TEXT[],
  sets             SMALLINT NOT NULL DEFAULT 3,
  reps             SMALLINT,
  rest_seconds     SMALLINT NOT NULL DEFAULT 60,
  notes            TEXT,
  order_index      SMALLINT NOT NULL DEFAULT 0
);

ALTER TABLE public.workout_day_exercises ENABLE ROW LEVEL SECURITY;

-- PT: full access to exercises of their own plans
DROP POLICY IF EXISTS "pt_workout_day_exercises_all" ON public.workout_day_exercises;
CREATE POLICY "pt_workout_day_exercises_all" ON public.workout_day_exercises FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.workout_days wd
      JOIN public.workout_plans wp ON wp.id = wd.workout_plan_id
      WHERE wd.id = workout_day_exercises.workout_day_id
        AND wp.pt_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.workout_days wd
      JOIN public.workout_plans wp ON wp.id = wd.workout_plan_id
      WHERE wd.id = workout_day_exercises.workout_day_id
        AND wp.pt_id = auth.uid()
    )
  );

-- Client: read their own exercises
DROP POLICY IF EXISTS "client_workout_day_exercises_select" ON public.workout_day_exercises;
CREATE POLICY "client_workout_day_exercises_select" ON public.workout_day_exercises FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.workout_days wd
      JOIN public.workout_plans wp ON wp.id = wd.workout_plan_id
      WHERE wd.id = workout_day_exercises.workout_day_id
        AND wp.client_id = auth.uid()
    )
  );

-- Admin: full access
DROP POLICY IF EXISTS "admin_workout_day_exercises_all" ON public.workout_day_exercises;
CREATE POLICY "admin_workout_day_exercises_all" ON public.workout_day_exercises FOR ALL
  USING (public.current_user_role() = 'admin');

-- ── Notes ─────────────────────────────────────────────────────────────────────
-- Tables workout_plan_exercises and client_plans are kept intact for data safety.
-- They are no longer used by the app code but can be dropped manually later.

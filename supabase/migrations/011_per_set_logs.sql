-- ============================================================
-- Migration 011: Per-set exercise logging
-- Adds session_date + set_number to workout_exercise_logs
-- Run this in the Supabase SQL Editor
-- ============================================================

-- Add session_date to group sets from the same workout session
ALTER TABLE public.workout_exercise_logs
  ADD COLUMN IF NOT EXISTS session_date DATE NOT NULL DEFAULT CURRENT_DATE;

-- Add set_number (1-based index within the session)
ALTER TABLE public.workout_exercise_logs
  ADD COLUMN IF NOT EXISTS set_number SMALLINT NOT NULL DEFAULT 1;

-- Unique constraint: one row per set per exercise per session per client
ALTER TABLE public.workout_exercise_logs
  DROP CONSTRAINT IF EXISTS uq_log_set;
ALTER TABLE public.workout_exercise_logs
  ADD CONSTRAINT uq_log_set
    UNIQUE (workout_day_exercise_id, client_id, session_date, set_number);

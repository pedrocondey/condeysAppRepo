-- Add is_template flag to workout_plans so templates can be distinguished
-- from regular plans (which always have a client assigned).
-- Templates have client_id = NULL and is_template = TRUE.

ALTER TABLE public.workout_plans
  ADD COLUMN IF NOT EXISTS is_template BOOLEAN NOT NULL DEFAULT FALSE;

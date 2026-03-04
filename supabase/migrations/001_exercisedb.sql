-- ============================================================
-- Migration 001: Adaptar workout_plan_exercises para ExerciseDB
--
-- A coluna exercise_id passa de UUID (FK para exercises local)
-- para TEXT (ID do ExerciseDB, ex: "VPPtusI")
-- Adicionamos também colunas de cache para nome e GIF
-- ============================================================

-- 1. Remover a FK constraint existente
ALTER TABLE public.workout_plan_exercises
  DROP CONSTRAINT IF EXISTS workout_plan_exercises_exercise_id_fkey;

-- 2. Alterar o tipo de exercise_id para TEXT
ALTER TABLE public.workout_plan_exercises
  ALTER COLUMN exercise_id TYPE TEXT USING exercise_id::TEXT;

-- 3. Adicionar colunas de cache do ExerciseDB (para funcionar offline)
ALTER TABLE public.workout_plan_exercises
  ADD COLUMN IF NOT EXISTS exercise_name     TEXT,
  ADD COLUMN IF NOT EXISTS exercise_gif_url  TEXT,
  ADD COLUMN IF NOT EXISTS exercise_muscles  TEXT[];

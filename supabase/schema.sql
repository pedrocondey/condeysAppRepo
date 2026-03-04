-- ============================================================
-- FitApp – Supabase Database Schema
-- Run this in the Supabase SQL Editor
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- STEP 1: TODAS AS TABELAS (sem funções/triggers que as referenciem)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email       TEXT NOT NULL,
  full_name   TEXT,
  avatar_url  TEXT,
  role        TEXT NOT NULL DEFAULT 'client' CHECK (role IN ('admin', 'personal_trainer', 'client')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.invitations (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email       TEXT NOT NULL,
  role        TEXT NOT NULL CHECK (role IN ('personal_trainer', 'client')),
  status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'expired')),
  token       TEXT NOT NULL UNIQUE,
  invited_by  UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  pt_id       UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.exercises (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  description   TEXT,
  instructions  TEXT,
  muscle_groups TEXT[] NOT NULL DEFAULT '{}',
  equipment     TEXT,
  difficulty    TEXT NOT NULL DEFAULT 'beginner' CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  video_url     TEXT,
  image_url     TEXT,
  created_by    UUID NOT NULL REFERENCES public.profiles(id),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.workout_plans (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL,
  description TEXT,
  pt_id       UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.workout_plan_exercises (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workout_plan_id  UUID NOT NULL REFERENCES public.workout_plans(id) ON DELETE CASCADE,
  exercise_id      UUID NOT NULL REFERENCES public.exercises(id) ON DELETE CASCADE,
  sets             INTEGER NOT NULL DEFAULT 3,
  reps             INTEGER,
  duration_seconds INTEGER,
  rest_seconds     INTEGER NOT NULL DEFAULT 60,
  notes            TEXT,
  order_index      INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.client_profiles (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id  UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  pt_id       UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (profile_id, pt_id)
);

CREATE TABLE IF NOT EXISTS public.client_plans (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id        UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  workout_plan_id  UUID NOT NULL REFERENCES public.workout_plans(id) ON DELETE CASCADE,
  pt_id            UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assigned_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_active        BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS public.body_measurements (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id       UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  measured_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  weight_kg       NUMERIC(5,2),
  chest_cm        NUMERIC(5,2),
  waist_cm        NUMERIC(5,2),
  abdomen_cm      NUMERIC(5,2),
  hip_cm          NUMERIC(5,2),
  left_arm_cm     NUMERIC(5,2),
  right_arm_cm    NUMERIC(5,2),
  left_thigh_cm   NUMERIC(5,2),
  right_thigh_cm  NUMERIC(5,2),
  left_calf_cm    NUMERIC(5,2),
  right_calf_cm   NUMERIC(5,2),
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- STEP 2: FUNÇÕES (agora todas as tabelas já existem)
-- ============================================================

-- Helper: auto-update updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Helper: get current user role
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Helper: check if user is PT of a client
CREATE OR REPLACE FUNCTION public.is_pt_of_client(client_profile_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.client_profiles
    WHERE profile_id = client_profile_id AND pt_id = auth.uid()
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Auto-create profile on user signup (references invitations + client_profiles — ambas já existem)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  invitation_row public.invitations%ROWTYPE;
  user_role TEXT := 'client';
BEGIN
  IF NEW.raw_user_meta_data->>'invitation_token' IS NOT NULL THEN
    SELECT * INTO invitation_row
    FROM public.invitations
    WHERE token = NEW.raw_user_meta_data->>'invitation_token'
      AND status = 'pending'
      AND expires_at > NOW();

    IF FOUND THEN
      user_role := invitation_row.role;
      UPDATE public.invitations SET status = 'accepted' WHERE id = invitation_row.id;
      IF invitation_row.role = 'client' AND invitation_row.pt_id IS NOT NULL THEN
        INSERT INTO public.client_profiles (profile_id, pt_id)
        VALUES (NEW.id, invitation_row.pt_id);
      END IF;
    END IF;
  END IF;

  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    user_role
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================
-- STEP 3: TRIGGERS
-- ============================================================

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER exercises_updated_at
  BEFORE UPDATE ON public.exercises
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER workout_plans_updated_at
  BEFORE UPDATE ON public.workout_plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================
-- STEP 4: ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_plan_exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.body_measurements ENABLE ROW LEVEL SECURITY;

-- PROFILES
CREATE POLICY "Users can view own profile" ON public.profiles
  FOR SELECT USING (id = auth.uid());

CREATE POLICY "PT can view their clients profiles" ON public.profiles
  FOR SELECT USING (public.is_pt_of_client(id));

CREATE POLICY "Admin can view all profiles" ON public.profiles
  FOR SELECT USING (public.current_user_role() = 'admin');

CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE USING (id = auth.uid());

-- INVITATIONS
CREATE POLICY "Admin can manage all invitations" ON public.invitations
  FOR ALL USING (public.current_user_role() = 'admin');

CREATE POLICY "PT can manage client invitations" ON public.invitations
  FOR ALL USING (
    public.current_user_role() = 'personal_trainer'
    AND invited_by = auth.uid()
  );

-- EXERCISES
CREATE POLICY "Authenticated users can view exercises" ON public.exercises
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Admin can manage exercises" ON public.exercises
  FOR ALL USING (public.current_user_role() = 'admin');

-- WORKOUT PLANS
CREATE POLICY "PT can manage own workout plans" ON public.workout_plans
  FOR ALL USING (pt_id = auth.uid());

CREATE POLICY "Clients can view assigned workout plans" ON public.workout_plans
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.client_plans
      WHERE workout_plan_id = workout_plans.id AND client_id = auth.uid()
    )
  );

-- WORKOUT PLAN EXERCISES
CREATE POLICY "PT can manage own plan exercises" ON public.workout_plan_exercises
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.workout_plans
      WHERE id = workout_plan_id AND pt_id = auth.uid()
    )
  );

CREATE POLICY "Clients can view assigned plan exercises" ON public.workout_plan_exercises
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.client_plans cp
      WHERE cp.workout_plan_id = workout_plan_exercises.workout_plan_id
        AND cp.client_id = auth.uid()
    )
  );

-- CLIENT PROFILES
CREATE POLICY "PT can manage their client profiles" ON public.client_profiles
  FOR ALL USING (pt_id = auth.uid());

CREATE POLICY "Client can view own client_profile" ON public.client_profiles
  FOR SELECT USING (profile_id = auth.uid());

-- CLIENT PLANS
CREATE POLICY "PT can manage client plans" ON public.client_plans
  FOR ALL USING (pt_id = auth.uid());

CREATE POLICY "Client can view own plans" ON public.client_plans
  FOR SELECT USING (client_id = auth.uid());

-- BODY MEASUREMENTS
CREATE POLICY "Client can manage own measurements" ON public.body_measurements
  FOR ALL USING (client_id = auth.uid());

CREATE POLICY "PT can view client measurements" ON public.body_measurements
  FOR SELECT USING (public.is_pt_of_client(client_id));

-- ============================================================
-- STEP 5: INDEXES
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_client_profiles_pt_id ON public.client_profiles(pt_id);
CREATE INDEX IF NOT EXISTS idx_client_plans_client_id ON public.client_plans(client_id);
CREATE INDEX IF NOT EXISTS idx_client_plans_pt_id ON public.client_plans(pt_id);
CREATE INDEX IF NOT EXISTS idx_body_measurements_client_id ON public.body_measurements(client_id);
CREATE INDEX IF NOT EXISTS idx_workout_plan_exercises_plan_id ON public.workout_plan_exercises(workout_plan_id);
CREATE INDEX IF NOT EXISTS idx_invitations_token ON public.invitations(token);

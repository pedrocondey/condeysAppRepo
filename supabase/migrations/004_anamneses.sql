-- ============================================================
-- Migration 004: Anamnese table
-- One health assessment per client, managed by PT
-- ============================================================

CREATE TABLE IF NOT EXISTS public.anamneses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  pt_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,

  -- Section 1: Dados Pessoais
  birth_date  DATE,
  gender      TEXT CHECK (gender IN ('male', 'female', 'other')),
  height_cm   NUMERIC(5,1),
  phone       TEXT,
  address     TEXT,

  -- Section 2: Objetivo do Treino
  training_goals             TEXT[] DEFAULT '{}',
  specific_goal              TEXT,
  training_frequency_per_week INTEGER,
  preferred_schedule         TEXT,

  -- Section 3: Histórico de Saúde
  has_diseases    BOOLEAN NOT NULL DEFAULT FALSE,
  diseases        TEXT,
  has_surgeries   BOOLEAN NOT NULL DEFAULT FALSE,
  surgeries       TEXT,
  has_injuries    BOOLEAN NOT NULL DEFAULT FALSE,
  injuries        TEXT,
  family_history  TEXT,
  allergies       TEXT,

  -- Section 4: Medicação
  takes_medication BOOLEAN NOT NULL DEFAULT FALSE,
  medications      TEXT,

  -- Section 5: Histórico de Atividade Física
  is_currently_active BOOLEAN NOT NULL DEFAULT FALSE,
  past_sports         TEXT,
  years_training      INTEGER,
  training_type       TEXT,

  -- Section 6: Hábitos de Vida
  smokes                  BOOLEAN NOT NULL DEFAULT FALSE,
  drinks_alcohol          BOOLEAN NOT NULL DEFAULT FALSE,
  sleep_hours_per_night   NUMERIC(3,1),
  stress_level            INTEGER CHECK (stress_level BETWEEN 1 AND 10),
  diet_type               TEXT,
  water_intake_liters     NUMERIC(3,1),

  -- Section 7: Avaliação Física Inicial
  fitness_level         TEXT CHECK (fitness_level IN ('beginner', 'intermediate', 'advanced')),
  posture_notes         TEXT,
  flexibility_notes     TEXT,
  cardiovascular_notes  TEXT,
  strength_notes        TEXT,
  general_assessment    TEXT,

  -- Section 8: Termo de Responsabilidade
  terms_accepted    BOOLEAN NOT NULL DEFAULT FALSE,
  terms_accepted_at TIMESTAMPTZ,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT anamneses_client_unique UNIQUE (client_id)
);

-- Updated_at trigger
CREATE OR REPLACE FUNCTION public.touch_anamnese_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS anamneses_updated_at ON public.anamneses;
CREATE TRIGGER anamneses_updated_at
  BEFORE UPDATE ON public.anamneses
  FOR EACH ROW EXECUTE FUNCTION public.touch_anamnese_updated_at();

-- RLS
ALTER TABLE public.anamneses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_anamneses_all"           ON public.anamneses;
DROP POLICY IF EXISTS "pt_anamneses_own_clients"      ON public.anamneses;
DROP POLICY IF EXISTS "client_anamnese_own"           ON public.anamneses;

-- Admin: full access
CREATE POLICY "admin_anamneses_all"
  ON public.anamneses FOR ALL
  USING (public.current_user_role() = 'admin');

-- PT: access only to their clients' anamneses
CREATE POLICY "pt_anamneses_own_clients"
  ON public.anamneses FOR ALL
  USING (
    public.current_user_role() = 'personal_trainer'
    AND EXISTS (
      SELECT 1 FROM public.client_profiles cp
      WHERE cp.profile_id = anamneses.client_id
        AND cp.pt_id = auth.uid()
    )
  )
  WITH CHECK (
    public.current_user_role() = 'personal_trainer'
    AND EXISTS (
      SELECT 1 FROM public.client_profiles cp
      WHERE cp.profile_id = anamneses.client_id
        AND cp.pt_id = auth.uid()
    )
  );

-- Client: read only their own anamnese
CREATE POLICY "client_anamnese_own"
  ON public.anamneses FOR SELECT
  USING (client_id = auth.uid());

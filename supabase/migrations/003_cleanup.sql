-- ============================================================
-- Migration 003: Cleanup — remove old RPC functions
-- ============================================================

-- Drop both overloaded signatures of create_client_user
DROP FUNCTION IF EXISTS public.create_client_user(TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.create_client_user(TEXT, TEXT, TEXT, UUID);

-- Ensure invitations RLS allows PT and admin to insert
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;

-- Drop policies first in case they already exist (re-runnable)
DROP POLICY IF EXISTS "admin_invitations_all" ON public.invitations;
DROP POLICY IF EXISTS "pt_invitations_insert" ON public.invitations;
DROP POLICY IF EXISTS "pt_invitations_select" ON public.invitations;
DROP POLICY IF EXISTS "anon_invitations_select_by_token" ON public.invitations;

-- Admin: full access to invitations
CREATE POLICY "admin_invitations_all"
  ON public.invitations FOR ALL
  USING (public.current_user_role() = 'admin');

-- PT: can insert invitations (for clients only) and view own invitations
CREATE POLICY "pt_invitations_insert"
  ON public.invitations FOR INSERT
  WITH CHECK (
    public.current_user_role() = 'personal_trainer'
    AND invited_by = auth.uid()
    AND role = 'client'
  );

CREATE POLICY "pt_invitations_select"
  ON public.invitations FOR SELECT
  USING (
    public.current_user_role() = 'personal_trainer'
    AND invited_by = auth.uid()
  );

-- Anon/public: can read pending invitations (needed for register page token lookup)
CREATE POLICY "anon_invitations_select_by_token"
  ON public.invitations FOR SELECT
  USING (status = 'pending');

-- ============================================================
-- Ensure handle_new_user trigger exists and is up-to-date
-- (processes invitation tokens, creates profiles + client_profiles)
-- ============================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  invitation_row public.invitations%ROWTYPE;
  invitation_found BOOLEAN := FALSE;
  user_role TEXT := 'client';
BEGIN
  -- 1. Process invitation token to determine role (do NOT insert client_profiles yet)
  IF NEW.raw_user_meta_data->>'invitation_token' IS NOT NULL THEN
    SELECT * INTO invitation_row
    FROM public.invitations
    WHERE token = NEW.raw_user_meta_data->>'invitation_token'
      AND status = 'pending'
      AND expires_at > NOW();

    IF FOUND THEN
      invitation_found := TRUE;
      user_role := invitation_row.role;
      UPDATE public.invitations SET status = 'accepted' WHERE id = invitation_row.id;
    END IF;
  END IF;

  -- 2. Create profile FIRST (client_profiles has FK → profiles.id, must exist first)
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    user_role
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    full_name = EXCLUDED.full_name,
    role = EXCLUDED.role;

  -- 3. NOW create client_profiles link (profile already exists above)
  IF invitation_found AND invitation_row.role = 'client' AND invitation_row.pt_id IS NOT NULL THEN
    INSERT INTO public.client_profiles (profile_id, pt_id)
    VALUES (NEW.id, invitation_row.pt_id)
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

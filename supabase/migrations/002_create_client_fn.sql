-- ============================================================
-- Migration 002: Função RPC para criar cliente diretamente
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

CREATE OR REPLACE FUNCTION public.create_client_user(
  p_email     TEXT,
  p_password  TEXT,
  p_full_name TEXT DEFAULT NULL,
  p_pt_id     TEXT DEFAULT NULL   -- TEXT para evitar problemas de coerção UUID
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions
AS $$
DECLARE
  v_user_id      UUID := gen_random_uuid();
  v_encrypted_pw TEXT;
  v_pt_id        UUID;
  v_full_name    TEXT;
  v_calling_uid  UUID;
  v_calling_role TEXT;
BEGIN
  -- 1. Verificar autenticação
  v_calling_uid := auth.uid();
  IF v_calling_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated: chama a função com sessão válida';
  END IF;

  -- 2. Obter role do chamador
  SELECT role::TEXT INTO v_calling_role
  FROM public.profiles
  WHERE id = v_calling_uid;

  IF v_calling_role IS NULL THEN
    RAISE EXCEPTION 'profile_not_found: nenhum perfil para uid=%', v_calling_uid;
  END IF;

  IF v_calling_role NOT IN ('personal_trainer', 'admin') THEN
    RAISE EXCEPTION 'wrong_role: role actual é "%" — necessário PT ou admin', v_calling_role;
  END IF;

  -- 3. Resolver pt_id
  IF p_pt_id IS NOT NULL AND p_pt_id != '' THEN
    v_pt_id := p_pt_id::UUID;
  ELSE
    v_pt_id := v_calling_uid;
  END IF;

  -- 4. Verificar email duplicado
  IF EXISTS (SELECT 1 FROM auth.users WHERE email = lower(p_email)) THEN
    RAISE EXCEPTION 'email_exists: este email já está registado';
  END IF;

  v_full_name    := COALESCE(NULLIF(trim(p_full_name), ''), split_part(p_email, '@', 1));
  v_encrypted_pw := extensions.crypt(p_password, extensions.gen_salt('bf'));

  -- 5. Criar utilizador
  INSERT INTO auth.users (
    id,
    instance_id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    is_sso_user,
    created_at,
    updated_at
  ) VALUES (
    v_user_id,
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    lower(p_email),
    v_encrypted_pw,
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object(
      'full_name', v_full_name,
      'pt_id',     v_pt_id,
      'role',      'client'
    ),
    false,
    now(),
    now()
  );

  -- 6. Criar identidade email/password
  INSERT INTO auth.identities (
    id,
    provider_id,
    user_id,
    identity_data,
    provider,
    last_sign_in_at,
    created_at,
    updated_at
  ) VALUES (
    gen_random_uuid(),
    lower(p_email),
    v_user_id,
    jsonb_build_object(
      'sub',            v_user_id::TEXT,
      'email',          lower(p_email),
      'email_verified', true,
      'provider',       'email'
    ),
    'email',
    now(),
    now(),
    now()
  );

  -- 7. Relação PT → Cliente
  INSERT INTO public.client_profiles (profile_id, pt_id)
  VALUES (v_user_id, v_pt_id)
  ON CONFLICT DO NOTHING;

  RETURN jsonb_build_object(
    'user_id', v_user_id,
    'email',   lower(p_email)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_client_user(TEXT, TEXT, TEXT, TEXT) TO authenticated;

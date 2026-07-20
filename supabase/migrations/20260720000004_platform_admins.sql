-- Platform superadmin (SaaS owner)

CREATE TABLE IF NOT EXISTS public.platform_admins (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "platform_admins_select_own" ON public.platform_admins;
CREATE POLICY "platform_admins_select_own" ON public.platform_admins
  FOR SELECT
  USING (user_id = auth.uid());

-- Helper: is current user a platform superadmin?
CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.platform_admins WHERE user_id = auth.uid()
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_platform_admin() TO authenticated;

-- Tenant status for SaaS ops
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'ativo'
    CHECK (status IN ('ativo', 'suspenso', 'trial'));

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'pro';

-- Platform admins can read all orgs (for dashboard; writes via service role API)
DROP POLICY IF EXISTS "org_select_platform" ON public.organizations;
CREATE POLICY "org_select_platform" ON public.organizations
  FOR SELECT
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS "profiles_select_platform" ON public.profiles;
CREATE POLICY "profiles_select_platform" ON public.profiles
  FOR SELECT
  USING (public.is_platform_admin());

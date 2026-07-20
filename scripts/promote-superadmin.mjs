/**
 * Aplica migration de platform_admins + promove e-mail a superadmin.
 * Uso: node --env-file=.env scripts/promote-superadmin.mjs email@dominio.com
 */
import { createClient } from "@supabase/supabase-js";

const email = process.argv[2];
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  console.error("Configure .env com URL e SERVICE_ROLE_KEY");
  process.exit(1);
}

if (!email) {
  console.error("Uso: npm run promote-superadmin -- email@dominio.com");
  process.exit(1);
}

const supabase = createClient(url, key, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const migration = `
CREATE TABLE IF NOT EXISTS public.platform_admins (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "platform_admins_select_own" ON public.platform_admins;
CREATE POLICY "platform_admins_select_own" ON public.platform_admins
  FOR SELECT USING (user_id = auth.uid());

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

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'ativo';

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'pro';

DROP POLICY IF EXISTS "org_select_platform" ON public.organizations;
CREATE POLICY "org_select_platform" ON public.organizations
  FOR SELECT USING (public.is_platform_admin());

DROP POLICY IF EXISTS "profiles_select_platform" ON public.profiles;
CREATE POLICY "profiles_select_platform" ON public.profiles
  FOR SELECT USING (public.is_platform_admin());
`;

async function main() {
  // Apply DDL via rpc if available, else instruct — service role can use postgres? 
  // supabase-js doesn't run raw SQL. Use REST to upsert platform_admins after checking user.
  console.log("→ Verificando usuário Auth:", email);

  const { data: listed, error: listError } = await supabase.auth.admin.listUsers({
    perPage: 200,
  });
  if (listError) throw listError;

  const user = listed.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
  if (!user) {
    console.error("❌ Usuário não encontrado no Auth. Crie em Authentication → Users.");
    process.exit(1);
  }

  console.log("✓ User ID:", user.id);

  // Ensure table exists by attempting insert — if table missing, print migration SQL
  const { error: upsertError } = await supabase.from("platform_admins").upsert({
    user_id: user.id,
    full_name:
      (user.user_metadata?.full_name as string | undefined) ??
      user.email?.split("@")[0] ??
      "Super Admin",
  });

  if (upsertError) {
    console.error("\n❌ Não foi possível gravar em platform_admins:");
    console.error(upsertError.message);
    console.error("\nRode no SQL Editor do Supabase o arquivo:");
    console.error("  supabase/migrations/20260720000004_platform_admins.sql");
    console.error("\nDepois execute de novo: npm run promote-superadmin --", email);
    console.error("\n--- SQL completo ---\n");
    console.log(migration);
    process.exit(1);
  }

  console.log("✅ Super Admin promovido:", email);
  console.log("   Login → redireciona para /superadmin");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

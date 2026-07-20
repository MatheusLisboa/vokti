import { NextResponse } from "next/server";
import { createClient as createServerSupabase } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

async function requirePlatformAdmin() {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: NextResponse.json({ error: "Não autenticado" }, { status: 401 }) };
  }

  const admin = createAdminClient();
  const { data: pa } = await admin
    .from("platform_admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!pa) {
    return { error: NextResponse.json({ error: "Sem permissão" }, { status: 403 }) };
  }

  return { admin };
}

export async function GET(request: Request) {
  const auth = await requirePlatformAdmin();
  if ("error" in auth && auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const organizationId = searchParams.get("organization_id");

  let query = auth
    .admin!.from("profiles")
    .select("*")
    .order("created_at", { ascending: false });
  if (organizationId) {
    query = query.eq("organization_id", organizationId);
  }

  const { data, error } = await query.limit(200);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const { data: platformAdmins } = await auth.admin!.from("platform_admins").select("*");

  return NextResponse.json({
    profiles: data ?? [],
    platform_admins: platformAdmins ?? [],
  });
}

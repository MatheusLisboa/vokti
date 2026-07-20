import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerSupabase } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@supabase/supabase-js";
import {
  orgAllowsTenantAccess,
  resolveOrgAccessStatus,
} from "@/lib/org-subscription";

async function resolveUser(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  const bearer = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : null;

  if (bearer) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anon) {
      return { user: null as null, error: "Supabase não configurado" };
    }
    const supabase = createClient(url, anon, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await supabase.auth.getUser(bearer);
    if (error || !data.user) {
      return { user: null as null, error: error?.message ?? "Sessão inválida" };
    }
    return { user: data.user, error: null };
  }

  const supabase = await createServerSupabase();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { user: null as null, error: error?.message ?? "Não autenticado" };
  }
  return { user, error: null };
}

export async function GET(request: NextRequest) {
  const { user, error: authError } = await resolveUser(request);

  if (!user) {
    return NextResponse.json(
      { user: null, error: authError ?? "Não autenticado" },
      { status: 401 },
    );
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "SUPABASE_SERVICE_ROLE_KEY não configurada",
      },
      { status: 500 },
    );
  }

  const [{ data: platformRow, error: platformError }, { data: profile, error: profileError }] =
    await Promise.all([
      admin.from("platform_admins").select("user_id").eq("user_id", user.id).maybeSingle(),
      admin.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    ]);

  if (platformError || profileError) {
    return NextResponse.json(
      {
        error:
          platformError?.message ||
          profileError?.message ||
          "Falha ao consultar perfil",
      },
      { status: 500 },
    );
  }

  const is_platform_admin = !!platformRow;

  if (profile) {
    if (!profile.is_active && !is_platform_admin) {
      return NextResponse.json({ error: "Usuário inativo" }, { status: 403 });
    }

    const { data: organization } = await admin
      .from("organizations")
      .select("id, name, slug, logo_url, status, plan, plan_started_at, plan_expires_at")
      .eq("id", profile.organization_id)
      .maybeSingle();

    if (organization && !is_platform_admin) {
      const accessStatus = resolveOrgAccessStatus(organization);

      if (
        accessStatus === "expirado" &&
        organization.status !== "expirado" &&
        organization.status !== "suspenso"
      ) {
        await admin
          .from("organizations")
          .update({ status: "expirado" })
          .eq("id", organization.id);
      }

      if (!orgAllowsTenantAccess({ ...organization, status: accessStatus })) {
        const code = accessStatus === "suspenso" ? "ORG_SUSPENDED" : "ORG_EXPIRED";
        const message =
          accessStatus === "suspenso"
            ? "Organização suspensa. Contate o suporte."
            : "Plano expirado. Aguarde a confirmação de renovação do administrador da plataforma.";
        return NextResponse.json(
          {
            error: message,
            code,
            organization: {
              id: organization.id,
              name: organization.name,
              status: accessStatus,
              plan_expires_at: organization.plan_expires_at,
            },
          },
          { status: 403 },
        );
      }
    }

    return NextResponse.json({
      user: {
        id: profile.id,
        organization_id: profile.organization_id,
        email: profile.email,
        full_name: profile.full_name,
        phone: profile.phone,
        avatar_url: profile.avatar_url,
        role: profile.role,
        is_active: profile.is_active,
        created_at: profile.created_at,
        is_platform_admin,
        organization: organization
          ? {
              id: organization.id,
              name: organization.name,
              slug: organization.slug,
              logo_url: organization.logo_url,
              status: resolveOrgAccessStatus(organization),
              plan: organization.plan,
              plan_expires_at: organization.plan_expires_at,
            }
          : null,
      },
    });
  }

  if (is_platform_admin) {
    const metaName = user.user_metadata?.full_name;
    return NextResponse.json({
      user: {
        id: user.id,
        organization_id: "",
        email: user.email ?? "",
        full_name: (typeof metaName === "string" ? metaName : null) || "Super Admin",
        phone: null,
        avatar_url: null,
        role: "administrador",
        is_active: true,
        created_at: new Date().toISOString(),
        is_platform_admin: true,
      },
    });
  }

  return NextResponse.json(
    {
      error:
        "Conta autenticada, mas sem perfil de tenant e sem registro em platform_admins.",
    },
    { status: 403 },
  );
}

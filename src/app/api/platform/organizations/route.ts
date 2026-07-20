import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient as createServerSupabase } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  nextPlanCycle,
  resolveOrgAccessStatus,
} from "@/lib/org-subscription";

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
    return {
      error: NextResponse.json({ error: "Sem permissão de Super Admin" }, { status: 403 }),
    };
  }

  return { user, admin };
}

function mapOrgRow(org: Record<string, unknown>) {
  const resolved = resolveOrgAccessStatus({
    status: org.status as string | undefined,
    plan_expires_at: org.plan_expires_at as string | null | undefined,
  });
  return {
    ...org,
    status: resolved,
    plan: (org.plan as string | undefined) ?? "pro",
    plan_started_at: org.plan_started_at ?? null,
    plan_expires_at: org.plan_expires_at ?? null,
  };
}

export async function GET() {
  const auth = await requirePlatformAdmin();
  if ("error" in auth && auth.error) return auth.error;

  const { data, error } = await auth.admin!.from("organizations").select("*").order("created_at", {
    ascending: false,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const withCounts = await Promise.all(
    (data ?? []).map(async (org) => {
      const [users, clients, orders, contracts] = await Promise.all([
        auth.admin!
          .from("profiles")
          .select("*", { count: "exact", head: true })
          .eq("organization_id", org.id),
        auth.admin!
          .from("clients")
          .select("*", { count: "exact", head: true })
          .eq("organization_id", org.id),
        auth.admin!
          .from("service_orders")
          .select("*", { count: "exact", head: true })
          .eq("organization_id", org.id),
        auth.admin!
          .from("contracts")
          .select("*", { count: "exact", head: true })
          .eq("organization_id", org.id),
      ]);

      // Persist expirado se o ciclo já venceu
      const resolved = resolveOrgAccessStatus(org);
      if (
        resolved === "expirado" &&
        org.status !== "expirado" &&
        org.status !== "suspenso"
      ) {
        await auth.admin!
          .from("organizations")
          .update({ status: "expirado" })
          .eq("id", org.id);
      }

      return {
        ...mapOrgRow({ ...org, status: resolved === "expirado" ? "expirado" : org.status }),
        users_count: users.count ?? 0,
        clients_count: clients.count ?? 0,
        service_orders_count: orders.count ?? 0,
        contracts_count: contracts.count ?? 0,
      };
    }),
  );

  return NextResponse.json({ organizations: withCounts });
}

const createOrgSchema = z.object({
  name: z.string().min(2),
  slug: z.string().min(2).regex(/^[a-z0-9-]+$/),
  document: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  plan: z.enum(["starter", "pro", "enterprise"]).default("pro"),
  admin_email: z.string().email(),
  admin_name: z.string().min(2),
  admin_password: z.string().min(6),
});

export async function POST(request: Request) {
  const auth = await requirePlatformAdmin();
  if ("error" in auth && auth.error) return auth.error;

  const body = await request.json();
  const parsed = createOrgSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.message }, { status: 400 });
  }

  const admin = auth.admin!;
  const {
    name,
    slug,
    document,
    phone,
    email,
    plan,
    admin_email,
    admin_name,
    admin_password,
  } = parsed.data;

  const cycle = nextPlanCycle();

  const payload: Record<string, unknown> = {
    name,
    slug,
    document: document || null,
    phone: phone || null,
    email: email || null,
    plan,
    status: "ativo",
    plan_started_at: cycle.plan_started_at,
    plan_expires_at: cycle.plan_expires_at,
  };

  let { data: org, error: orgError } = await admin
    .from("organizations")
    .insert(payload)
    .select()
    .single();

  // Fallback se colunas novas ainda não existem
  if (
    orgError?.message?.includes("status") ||
    orgError?.message?.includes("plan") ||
    orgError?.message?.includes("plan_started") ||
    orgError?.message?.includes("plan_expires")
  ) {
    delete payload.plan;
    delete payload.status;
    delete payload.plan_started_at;
    delete payload.plan_expires_at;
    const retry = await admin.from("organizations").insert(payload).select().single();
    org = retry.data;
    orgError = retry.error;
  }

  if (orgError || !org) {
    return NextResponse.json(
      { error: orgError?.message ?? "Falha ao criar organização" },
      { status: 400 },
    );
  }

  const { data: created, error: userError } = await admin.auth.admin.createUser({
    email: admin_email,
    password: admin_password,
    email_confirm: true,
    user_metadata: { full_name: admin_name },
  });

  if (userError || !created.user) {
    await admin.from("organizations").delete().eq("id", org.id);
    return NextResponse.json(
      { error: userError?.message ?? "Falha ao criar admin do tenant" },
      { status: 400 },
    );
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: created.user.id,
    organization_id: org.id,
    email: admin_email,
    full_name: admin_name,
    role: "administrador",
    is_active: true,
  });

  if (profileError) {
    await admin.auth.admin.deleteUser(created.user.id);
    await admin.from("organizations").delete().eq("id", org.id);
    return NextResponse.json({ error: profileError.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true, organization: org, admin_id: created.user.id });
}

const patchSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["ativo", "suspenso", "trial", "expirado"]).optional(),
  plan: z.enum(["starter", "pro", "enterprise"]).optional(),
  name: z.string().optional(),
  /** Confirma renovação: +30 dias e status ativo */
  renew: z.boolean().optional(),
});

export async function PATCH(request: Request) {
  const auth = await requirePlatformAdmin();
  if ("error" in auth && auth.error) return auth.error;

  const body = await request.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.message }, { status: 400 });
  }

  const { id, renew, ...fields } = parsed.data;
  const update: Record<string, unknown> = { ...fields };

  if (renew) {
    const cycle = nextPlanCycle();
    update.status = "ativo";
    update.plan_started_at = cycle.plan_started_at;
    update.plan_expires_at = cycle.plan_expires_at;
  }

  // Reativar suspenso sem renew: só se ainda estiver no ciclo
  if (fields.status === "ativo" && !renew) {
    const { data: current } = await auth.admin!
      .from("organizations")
      .select("status, plan_expires_at")
      .eq("id", id)
      .maybeSingle();

    if (current && resolveOrgAccessStatus(current) === "expirado") {
      return NextResponse.json(
        {
          error:
            "Plano expirado. Use Confirmar renovação para reativar por mais 30 dias.",
        },
        { status: 400 },
      );
    }
  }

  const { error } = await auth.admin!.from("organizations").update(update).eq("id", id);

  if (error) {
    if (
      error.message.includes("status") ||
      error.message.includes("plan") ||
      error.message.includes("plan_expires") ||
      error.message.includes("plan_started")
    ) {
      return NextResponse.json(
        {
          error:
            "Rode a migration supabase/migrations/20260720000008_plan_expiry.sql no SQL Editor.",
        },
        { status: 400 },
      );
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({
    ok: true,
    renewed: !!renew,
    ...(renew
      ? {
          plan_started_at: update.plan_started_at,
          plan_expires_at: update.plan_expires_at,
        }
      : {}),
  });
}

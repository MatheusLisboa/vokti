import { createClient as createServerSupabase } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";
import { z } from "zod";

const createSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  full_name: z.string().min(2),
  phone: z.string().optional(),
  role: z.enum([
    "administrador",
    "supervisor",
    "financeiro",
    "atendente",
    "tecnico",
  ]),
});

const updateSchema = z.object({
  id: z.string().uuid(),
  full_name: z.string().min(2).optional(),
  phone: z.string().nullable().optional(),
  role: z
    .enum(["administrador", "supervisor", "financeiro", "atendente", "tecnico"])
    .optional(),
  is_active: z.boolean().optional(),
  password: z.string().min(6).optional(),
});

const deleteSchema = z.object({
  id: z.string().uuid(),
});

async function requireAdmin() {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: "Não autenticado" }, { status: 401 }) };

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile || profile.role !== "administrador") {
    return { error: NextResponse.json({ error: "Sem permissão" }, { status: 403 }) };
  }

  return { user, profile, supabase };
}

async function assertSameTenant(
  admin: ReturnType<typeof createAdminClient>,
  targetId: string,
  organizationId: string,
) {
  const { data: target, error } = await admin
    .from("profiles")
    .select("id, organization_id, role, email")
    .eq("id", targetId)
    .maybeSingle();

  if (error || !target) {
    return { error: NextResponse.json({ error: "Usuário não encontrado" }, { status: 404 }) };
  }

  if (target.organization_id !== organizationId) {
    return {
      error: NextResponse.json(
        { error: "Usuário não pertence ao seu tenant" },
        { status: 403 },
      ),
    };
  }

  return { target };
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if ("error" in auth && auth.error) return auth.error;

  const body = await request.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.message }, { status: 400 });
  }

  const admin = createAdminClient();
  const { email, password, full_name, phone, role } = parsed.data;

  const { assertCanAddUser } = await import("@/lib/plan-limits");
  const seatCheck = await assertCanAddUser(auth.profile!.organization_id, role);
  if (!seatCheck.ok) {
    return NextResponse.json(
      { error: seatCheck.error, code: seatCheck.code },
      { status: 403 },
    );
  }

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name },
  });

  if (createError || !created.user) {
    return NextResponse.json(
      { error: createError?.message ?? "Falha ao criar usuário" },
      { status: 400 },
    );
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: created.user.id,
    organization_id: auth.profile!.organization_id,
    email,
    full_name,
    phone: phone ?? null,
    role,
    is_active: true,
  });

  if (profileError) {
    await admin.auth.admin.deleteUser(created.user.id);
    return NextResponse.json({ error: profileError.message }, { status: 400 });
  }

  if (role === "tecnico") {
    const { error: techError } = await admin.from("technicians").upsert(
      {
        profile_id: created.user.id,
        organization_id: auth.profile!.organization_id,
        specialty: ["cftv"],
        is_online: false,
      },
      { onConflict: "profile_id" },
    );
    if (techError) {
      return NextResponse.json(
        {
          error: `Usuário criado, mas falha ao vincular como técnico: ${techError.message}`,
        },
        { status: 400 },
      );
    }
  }

  return NextResponse.json({ ok: true, id: created.user.id });
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if ("error" in auth && auth.error) return auth.error;

  const body = await request.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.message }, { status: 400 });
  }

  const admin = createAdminClient();
  const { id, password, ...profileFields } = parsed.data;

  const scoped = await assertSameTenant(admin, id, auth.profile!.organization_id);
  if ("error" in scoped && scoped.error) return scoped.error;

  if (profileFields.role) {
    const { getOrganizationPlan } = await import("@/lib/plan-limits");
    const { planHasModule, roleRequiresFinanceModule } = await import("@/lib/plans");
    const { plan } = await getOrganizationPlan(auth.profile!.organization_id);
    if (
      roleRequiresFinanceModule(profileFields.role) &&
      !planHasModule(plan.id, "financeiro")
    ) {
      return NextResponse.json(
        {
          error: `O papel Financeiro exige o plano Pro ou superior (atual: ${plan.name}).`,
          code: "PLAN_MODULE",
        },
        { status: 403 },
      );
    }
  }

  if (profileFields.is_active === true) {
    const { data: current } = await admin
      .from("profiles")
      .select("is_active")
      .eq("id", id)
      .maybeSingle();
    if (current && current.is_active === false) {
      const { assertCanActivateUser } = await import("@/lib/plan-limits");
      const check = await assertCanActivateUser(auth.profile!.organization_id);
      if (!check.ok) {
        return NextResponse.json(
          { error: check.error, code: check.code },
          { status: 403 },
        );
      }
    }
  }

  if (Object.keys(profileFields).length > 0) {
    const { error } = await admin
      .from("profiles")
      .update(profileFields)
      .eq("id", id)
      .eq("organization_id", auth.profile!.organization_id);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }

  // Mantém a tabela de técnicos em sincronia com o papel do usuário
  if (profileFields.role) {
    if (profileFields.role === "tecnico") {
      const { error: techError } = await admin.from("technicians").upsert(
        {
          profile_id: id,
          organization_id: auth.profile!.organization_id,
          specialty: ["cftv"],
          is_online: false,
        },
        { onConflict: "profile_id" },
      );
      if (techError) {
        return NextResponse.json(
          { error: `Falha ao vincular como técnico: ${techError.message}` },
          { status: 400 },
        );
      }
    } else {
      // Deixou de ser técnico: remove o vínculo e libera as OS atribuídas
      await admin
        .from("service_orders")
        .update({ technician_id: null })
        .eq("technician_id", id)
        .eq("organization_id", auth.profile!.organization_id);
      await admin.from("technicians").delete().eq("profile_id", id);
    }
  }

  if (password) {
    const { error } = await admin.auth.admin.updateUserById(id, { password });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin();
  if ("error" in auth && auth.error) return auth.error;

  const body = await request.json().catch(() => ({}));
  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Informe o id do usuário" }, { status: 400 });
  }

  const { id } = parsed.data;

  if (id === auth.user!.id) {
    return NextResponse.json(
      { error: "Você não pode excluir a própria conta" },
      { status: 400 },
    );
  }

  const admin = createAdminClient();
  const scoped = await assertSameTenant(admin, id, auth.profile!.organization_id);
  if ("error" in scoped && scoped.error) return scoped.error;

  // Limpa vínculos de técnico antes de remover o perfil/auth
  await admin.from("technicians").delete().eq("profile_id", id);

  // Desassocia OS atribuídas (mantém histórico)
  await admin
    .from("service_orders")
    .update({ technician_id: null })
    .eq("technician_id", id)
    .eq("organization_id", auth.profile!.organization_id);

  const { error: profileError } = await admin
    .from("profiles")
    .delete()
    .eq("id", id)
    .eq("organization_id", auth.profile!.organization_id);

  if (profileError) {
    return NextResponse.json({ error: profileError.message }, { status: 400 });
  }

  const { error: authError } = await admin.auth.admin.deleteUser(id);
  if (authError) {
    return NextResponse.json(
      {
        error: `Perfil removido, mas falha ao excluir auth: ${authError.message}`,
      },
      { status: 400 },
    );
  }

  return NextResponse.json({ ok: true });
}

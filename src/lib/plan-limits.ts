import { createAdminClient } from "@/lib/supabase/admin";
import {
  getPlan,
  planLimitMessage,
  planHasModule,
  roleRequiresFinanceModule,
  type PlanId,
} from "@/lib/plans";

export async function getOrganizationPlan(organizationId: string): Promise<{
  planId: PlanId;
  plan: ReturnType<typeof getPlan>;
}> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("organizations")
    .select("plan")
    .eq("id", organizationId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  const planId = (data?.plan as PlanId | undefined) ?? "pro";
  return { planId, plan: getPlan(planId) };
}

export async function countActiveUsers(organizationId: string): Promise<number> {
  const admin = createAdminClient();
  const { count, error } = await admin
    .from("profiles")
    .select("*", { count: "exact", head: true })
    .eq("organization_id", organizationId)
    .eq("is_active", true);

  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function countClients(organizationId: string): Promise<number> {
  const admin = createAdminClient();
  const { count, error } = await admin
    .from("clients")
    .select("*", { count: "exact", head: true })
    .eq("organization_id", organizationId);

  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function assertCanAddUser(
  organizationId: string,
  role: string,
): Promise<{ ok: true } | { ok: false; error: string; code: string }> {
  const { plan } = await getOrganizationPlan(organizationId);

  if (roleRequiresFinanceModule(role) && !planHasModule(plan.id, "financeiro")) {
    return {
      ok: false,
      code: "PLAN_MODULE",
      error: `O papel Financeiro exige o plano Pro ou superior (atual: ${plan.name}).`,
    };
  }

  const used = await countActiveUsers(organizationId);
  if (plan.limits.users !== null && used >= plan.limits.users) {
    return {
      ok: false,
      code: "PLAN_USER_LIMIT",
      error: planLimitMessage("users", plan),
    };
  }

  return { ok: true };
}

export async function assertCanActivateUser(
  organizationId: string,
): Promise<{ ok: true } | { ok: false; error: string; code: string }> {
  const { plan } = await getOrganizationPlan(organizationId);
  const used = await countActiveUsers(organizationId);
  if (plan.limits.users !== null && used >= plan.limits.users) {
    return {
      ok: false,
      code: "PLAN_USER_LIMIT",
      error: planLimitMessage("users", plan),
    };
  }
  return { ok: true };
}

export async function assertCanAddClient(
  organizationId: string,
): Promise<{ ok: true } | { ok: false; error: string; code: string }> {
  const { plan } = await getOrganizationPlan(organizationId);
  const used = await countClients(organizationId);
  if (plan.limits.clients !== null && used >= plan.limits.clients) {
    return {
      ok: false,
      code: "PLAN_CLIENT_LIMIT",
      error: planLimitMessage("clients", plan),
    };
  }
  return { ok: true };
}

import { PLAN_DURATION_DAYS } from "@/lib/plans";

export type OrgSubscriptionStatus = "ativo" | "suspenso" | "trial" | "expirado";

export type OrgSubscriptionFields = {
  status?: string | null;
  plan_started_at?: string | null;
  plan_expires_at?: string | null;
};

export function addPlanPeriod(from = new Date(), days = PLAN_DURATION_DAYS): Date {
  const d = new Date(from);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

export function nextPlanCycle(from = new Date(), days = PLAN_DURATION_DAYS) {
  const started = new Date(from);
  const expires = addPlanPeriod(started, days);
  return {
    plan_started_at: started.toISOString(),
    plan_expires_at: expires.toISOString(),
  };
}

export function isPastExpiry(expiresAt?: string | null, now = new Date()): boolean {
  if (!expiresAt) return false;
  return new Date(expiresAt).getTime() < now.getTime();
}

/** Status efetivo considerando vencimento do ciclo */
export function resolveOrgAccessStatus(
  org: OrgSubscriptionFields,
  now = new Date(),
): OrgSubscriptionStatus {
  const status = (org.status ?? "ativo") as OrgSubscriptionStatus;
  if (status === "suspenso") return "suspenso";
  if (isPastExpiry(org.plan_expires_at, now)) return "expirado";
  if (status === "expirado") return "expirado";
  if (status === "trial") return "trial";
  return "ativo";
}

export function orgAllowsTenantAccess(org: OrgSubscriptionFields, now = new Date()) {
  const status = resolveOrgAccessStatus(org, now);
  return status === "ativo" || status === "trial";
}

export function daysUntilExpiry(expiresAt?: string | null, now = new Date()): number | null {
  if (!expiresAt) return null;
  const ms = new Date(expiresAt).getTime() - now.getTime();
  return Math.ceil(ms / (1000 * 60 * 60 * 24));
}

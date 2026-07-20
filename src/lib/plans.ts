export const PLAN_IDS = ["starter", "pro", "enterprise"] as const;
export type PlanId = (typeof PLAN_IDS)[number];

/** Duração padrão do ciclo (dias) até renovação pelo superadmin */
export const PLAN_DURATION_DAYS = 30;

/**
 * Limites do plano.
 * `users` = assentos totais (qualquer perfil: admin, técnico, financeiro…).
 * O admin do tenant distribui os papéis como quiser — não há cota separada de técnico.
 */
export type PlanDefinition = {
  id: PlanId;
  name: string;
  tagline: string;
  priceLabel: string;
  priceNote: string;
  limits: {
    users: number | null;
    clients: number | null;
    storageGb: number | null;
  };
  features: string[];
  highlight?: boolean;
};

export const PLANS: Record<PlanId, PlanDefinition> = {
  starter: {
    id: "starter",
    name: "Starter",
    tagline: "Operação enxuta para equipes pequenas",
    priceLabel: "R$ 157",
    priceNote: "/mês · ciclo de 30 dias · até 5 usuários (assentos)",
    limits: {
      users: 5,
      clients: 100,
      storageGb: 5,
    },
    features: [
      "Até 5 usuários — papéis à escolha do admin",
      "Clientes e equipamentos",
      "Ordens de serviço e agenda",
      "Estoque simples",
      "Suporte por e-mail",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro",
    tagline: "Padrão para empresas em crescimento",
    priceLabel: "R$ 297",
    priceNote: "/mês · ciclo de 30 dias · até 25 usuários (assentos)",
    highlight: true,
    limits: {
      users: 25,
      clients: 1000,
      storageGb: 50,
    },
    features: [
      "Tudo do Starter",
      "Até 25 usuários — papéis livres",
      "Financeiro e contratos",
      "PDF de OS + checklist",
      "Fotos e assinatura digital",
      "Relatórios operacionais",
      "Suporte prioritário",
    ],
  },
  enterprise: {
    id: "enterprise",
    name: "Enterprise",
    tagline: "Escala, customização e operação multi-base",
    priceLabel: "Sob consulta",
    priceNote: "contrato anual · limites sob medida",
    limits: {
      users: null,
      clients: null,
      storageGb: null,
    },
    features: [
      "Tudo do Pro",
      "Usuários e clientes ilimitados",
      "SLA dedicado",
      "Onboarding assistido",
      "Integrações customizadas",
      "Ambiente dedicado (opcional)",
    ],
  },
};

export function normalizePlanId(plan?: string | null): PlanId {
  const value = (plan ?? "pro").toLowerCase();
  if (value === "starter" || value === "pro" || value === "enterprise") {
    return value;
  }
  return "pro";
}

export function getPlan(plan?: string | null): PlanDefinition {
  return PLANS[normalizePlanId(plan)];
}

export function formatLimit(value: number | null, suffix = ""): string {
  if (value === null) return "Ilimitado";
  return `${value.toLocaleString("pt-BR")}${suffix}`;
}

export function usagePercent(used: number, limit: number | null): number | null {
  if (limit === null || limit <= 0) return null;
  return Math.min(100, Math.round((used / limit) * 100));
}

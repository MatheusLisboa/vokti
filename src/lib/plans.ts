export const PLAN_IDS = ["starter", "pro", "enterprise"] as const;
export type PlanId = (typeof PLAN_IDS)[number];

/** Duração padrão do ciclo (dias) até renovação pelo superadmin */
export const PLAN_DURATION_DAYS = 30;

/** Módulos de navegação/API que podem ser restritos por plano */
export type PlanModule =
  | "financeiro"
  | "contratos"
  | "orcamentos"
  | "estoque"
  | "tecnicos";

/** Recursos pontuais (não são rotas) */
export type PlanFeature = "os_pdf" | "os_photos" | "os_signature";

/**
 * Limites do plano.
 * `users` = assentos ativos (qualquer perfil).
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
  /** Módulos liberados além do núcleo operacional */
  modules: PlanModule[];
  features: PlanFeature[];
  marketing: string[];
  highlight?: boolean;
};

const CORE_FEATURES: PlanFeature[] = [];
const PRO_FEATURES: PlanFeature[] = ["os_pdf", "os_photos", "os_signature"];

const STARTER_MODULES: PlanModule[] = ["orcamentos", "estoque", "tecnicos"];
const PRO_MODULES: PlanModule[] = [
  "orcamentos",
  "estoque",
  "tecnicos",
  "financeiro",
  "contratos",
];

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
    modules: STARTER_MODULES,
    features: CORE_FEATURES,
    marketing: [
      "Até 5 usuários — papéis à escolha do admin",
      "Clientes e equipamentos",
      "Ordens de serviço e agenda",
      "Orçamentos e estoque simples",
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
    modules: PRO_MODULES,
    features: PRO_FEATURES,
    marketing: [
      "Tudo do Starter",
      "Até 25 usuários — papéis livres",
      "Financeiro e contratos",
      "PDF de OS + fotos e assinatura",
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
    modules: PRO_MODULES,
    features: PRO_FEATURES,
    marketing: [
      "Tudo do Pro",
      "Usuários e clientes ilimitados",
      "SLA dedicado",
      "Onboarding assistido",
      "Integrações customizadas",
      "Ambiente dedicado (opcional)",
    ],
  },
};

/** Rotas → módulo de plano (ausente = liberado em todos) */
export const ROUTE_PLAN_MODULES: { prefix: string; module: PlanModule }[] = [
  { prefix: "/financeiro", module: "financeiro" },
  { prefix: "/contratos", module: "contratos" },
  { prefix: "/orcamentos", module: "orcamentos" },
  { prefix: "/estoque", module: "estoque" },
  { prefix: "/tecnicos", module: "tecnicos" },
];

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

export function planHasModule(plan: string | null | undefined, module: PlanModule): boolean {
  return getPlan(plan).modules.includes(module);
}

export function planHasFeature(
  plan: string | null | undefined,
  feature: PlanFeature,
): boolean {
  return getPlan(plan).features.includes(feature);
}

export function getRequiredPlanModuleForPath(pathname: string): PlanModule | null {
  const match = ROUTE_PLAN_MODULES.find(
    (r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`),
  );
  return match?.module ?? null;
}

export function isWithinLimit(used: number, limit: number | null): boolean {
  if (limit === null) return true;
  return used < limit;
}

export function formatLimit(value: number | null, suffix = ""): string {
  if (value === null) return "Ilimitado";
  return `${value.toLocaleString("pt-BR")}${suffix}`;
}

export function usagePercent(used: number, limit: number | null): number | null {
  if (limit === null || limit <= 0) return null;
  return Math.min(100, Math.round((used / limit) * 100));
}

export function planLimitMessage(
  kind: "users" | "clients",
  plan: PlanDefinition,
): string {
  const limit = plan.limits[kind];
  const label = kind === "users" ? "usuários ativos" : "clientes";
  return `Limite do plano ${plan.name}: máximo de ${formatLimit(limit)} ${label}. Faça upgrade com o superadmin.`;
}

/** Papéis que exigem módulo financeiro no plano */
export function roleRequiresFinanceModule(role: string): boolean {
  return role === "financeiro";
}

export function minPlanForModule(module: PlanModule): PlanId {
  if (module === "financeiro" || module === "contratos") return "pro";
  return "starter";
}

export function minPlanForFeature(feature: PlanFeature): PlanId {
  return "pro";
}

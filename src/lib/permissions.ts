import type { UserRole } from "@/types";
import { planHasModule } from "@/lib/plans";

export type Permission =
  | "dashboard:view"
  | "clientes:view"
  | "clientes:create"
  | "clientes:edit"
  | "clientes:delete"
  | "equipamentos:view"
  | "equipamentos:manage"
  | "os:view"
  | "os:view_all"
  | "os:create"
  | "os:edit"
  | "os:assign"
  | "os:close"
  | "agenda:view"
  | "agenda:manage"
  | "tecnicos:view"
  | "tecnicos:manage"
  | "orcamentos:view"
  | "orcamentos:create"
  | "orcamentos:edit"
  | "financeiro:view"
  | "financeiro:manage"
  | "contratos:view"
  | "contratos:manage"
  | "estoque:view"
  | "estoque:manage"
  | "usuarios:view"
  | "usuarios:manage"
  | "configuracoes:view"
  | "configuracoes:manage";

const ALL_PERMISSIONS: Permission[] = [
  "dashboard:view",
  "clientes:view",
  "clientes:create",
  "clientes:edit",
  "clientes:delete",
  "equipamentos:view",
  "equipamentos:manage",
  "os:view",
  "os:view_all",
  "os:create",
  "os:edit",
  "os:assign",
  "os:close",
  "agenda:view",
  "agenda:manage",
  "tecnicos:view",
  "tecnicos:manage",
  "orcamentos:view",
  "orcamentos:create",
  "orcamentos:edit",
  "financeiro:view",
  "financeiro:manage",
  "contratos:view",
  "contratos:manage",
  "estoque:view",
  "estoque:manage",
  "usuarios:view",
  "usuarios:manage",
  "configuracoes:view",
  "configuracoes:manage",
];

/**
 * Matriz de acesso por perfil:
 * - administrador: tudo
 * - supervisor: operação completa (sem usuários/config avançada)
 * - financeiro: financeiro + contratos (+ clientes para contexto)
 * - atendente: clientes, OS, agenda
 * - tecnico: só as próprias OS, agenda semanal e dashboard operacional
 */
const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  administrador: ALL_PERMISSIONS,
  supervisor: [
    "dashboard:view",
    "clientes:view",
    "clientes:create",
    "clientes:edit",
    "equipamentos:view",
    "equipamentos:manage",
    "os:view",
    "os:view_all",
    "os:create",
    "os:edit",
    "os:assign",
    "os:close",
    "agenda:view",
    "agenda:manage",
    "tecnicos:view",
    "tecnicos:manage",
    "estoque:view",
    "estoque:manage",
    "orcamentos:view",
    "orcamentos:create",
    "orcamentos:edit",
    "contratos:view",
  ],
  financeiro: [
    "dashboard:view",
    "clientes:view",
    "orcamentos:view",
    "orcamentos:create",
    "orcamentos:edit",
    "financeiro:view",
    "financeiro:manage",
    "contratos:view",
    "contratos:manage",
  ],
  atendente: [
    "dashboard:view",
    "clientes:view",
    "clientes:create",
    "clientes:edit",
    "equipamentos:view",
    "os:view",
    "os:view_all",
    "os:create",
    "os:edit",
    "agenda:view",
    "agenda:manage",
    "orcamentos:view",
    "orcamentos:create",
    "orcamentos:edit",
    "contratos:view",
    "estoque:view",
  ],
  tecnico: [
    "dashboard:view",
    "os:view",
    "os:edit",
    "os:close",
    "agenda:view",
  ],
};

/** Mapa rota → permissão mínima para acessar o módulo */
export const ROUTE_PERMISSIONS: { prefix: string; permission: Permission }[] = [
  { prefix: "/dashboard", permission: "dashboard:view" },
  { prefix: "/clientes", permission: "clientes:view" },
  { prefix: "/equipamentos", permission: "equipamentos:view" },
  { prefix: "/ordens-servico", permission: "os:view" },
  { prefix: "/agenda", permission: "agenda:view" },
  { prefix: "/tecnicos", permission: "tecnicos:view" },
  { prefix: "/orcamentos", permission: "orcamentos:view" },
  { prefix: "/financeiro", permission: "financeiro:view" },
  { prefix: "/contratos", permission: "contratos:view" },
  { prefix: "/estoque", permission: "estoque:view" },
  { prefix: "/usuarios", permission: "usuarios:view" },
  { prefix: "/configuracoes", permission: "configuracoes:view" },
];

export function getPermissions(role: UserRole): Permission[] {
  return ROLE_PERMISSIONS[role];
}

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function hasAnyPermission(
  role: UserRole,
  permissions: Permission[],
): boolean {
  return permissions.some((p) => hasPermission(role, p));
}

export function canViewAllOrders(role: UserRole): boolean {
  return hasPermission(role, "os:view_all");
}

export function getHomePathForRole(
  role: UserRole,
  plan?: string | null,
): string {
  if (role === "financeiro") {
    if (!planHasModule(plan, "financeiro")) return "/dashboard";
    return "/financeiro";
  }
  if (role === "tecnico") return "/ordens-servico";
  return "/dashboard";
}

export function getRequiredPermissionForPath(pathname: string): Permission | null {
  const match = ROUTE_PERMISSIONS.find(
    (r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`),
  );
  return match?.permission ?? null;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  administrador: "Administrador",
  supervisor: "Supervisor",
  financeiro: "Financeiro",
  atendente: "Atendente",
  tecnico: "Técnico",
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  administrador: "Acesso total à organização",
  supervisor: "Operação de campo, OS e técnicos",
  financeiro: "Financeiro, contratos e cobrança",
  atendente: "Atendimento, clientes e agenda",
  tecnico: "Suas OS e agenda semanal",
};

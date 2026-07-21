import type {
  EquipmentCategory,
  FinancialStatus,
  PaymentMethod,
  QuoteStatus,
  ServiceOrderStatus,
  UserRole,
} from "@/types";

export const APP_NAME = "Vokti";
export const APP_PRODUCT_NAME = "VoktiERP";
export const APP_FULL_NAME = "VoktiERP";
export const APP_DESCRIPTION =
  "ERP SaaS moderno para operação, gestão e multi-tenant — módulos sob medida para o seu negócio.";

export const SERVICE_ORDER_STATUS_LABELS: Record<ServiceOrderStatus, string> = {
  aberta: "Aberta",
  agendada: "Agendada",
  em_deslocamento: "Em deslocamento",
  em_atendimento: "Em atendimento",
  pausada: "Pausada",
  concluida: "Concluída",
  cancelada: "Cancelada",
};

export const SERVICE_ORDER_STATUS_COLORS: Record<
  ServiceOrderStatus,
  "default" | "secondary" | "destructive" | "outline" | "success" | "warning" | "info"
> = {
  aberta: "info",
  agendada: "secondary",
  em_deslocamento: "warning",
  em_atendimento: "default",
  pausada: "warning",
  concluida: "success",
  cancelada: "destructive",
};

export const SERVICE_ORDER_PRIORITY_LABELS: Record<
  "baixa" | "media" | "alta" | "urgente",
  string
> = {
  baixa: "Baixa",
  media: "Média",
  alta: "Alta",
  urgente: "Urgente",
};

export const EQUIPMENT_CATEGORY_LABELS: Record<EquipmentCategory, string> = {
  cftv: "CFTV",
  alarme: "Alarmes",
  controle_acesso: "Controle de Acesso",
  cerca_eletrica: "Cerca Elétrica",
  interfonia: "Interfonia",
  portao_automatico: "Portões Automáticos",
  rede: "Redes",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  pix: "PIX",
  cartao: "Cartão",
  boleto: "Boleto",
  dinheiro: "Dinheiro",
  transferencia: "Transferência",
};

export const FINANCIAL_STATUS_LABELS: Record<FinancialStatus, string> = {
  pendente: "Pendente",
  pago: "Pago",
  atrasado: "Atrasado",
  cancelado: "Cancelado",
};

export const QUOTE_STATUS_LABELS: Record<QuoteStatus, string> = {
  rascunho: "Rascunho",
  enviado: "Enviado",
  aprovado: "Aprovado",
  recusado: "Recusado",
  expirado: "Expirado",
  cancelado: "Cancelado",
};

export const QUOTE_STATUS_COLORS: Record<
  QuoteStatus,
  "default" | "secondary" | "destructive" | "outline" | "success" | "warning" | "info"
> = {
  rascunho: "secondary",
  enviado: "info",
  aprovado: "success",
  recusado: "destructive",
  expirado: "warning",
  cancelado: "outline",
};

export const QUOTE_ITEM_TYPE_LABELS: Record<"produto" | "mao_de_obra", string> = {
  produto: "Produto",
  mao_de_obra: "Mão de obra",
};

export const NAV_ITEMS = [
  { title: "Dashboard", href: "/dashboard", icon: "LayoutDashboard", permission: "dashboard:view" as const, planModule: null },
  { title: "Clientes", href: "/clientes", icon: "Users", permission: "clientes:view" as const, planModule: null },
  { title: "Equipamentos", href: "/equipamentos", icon: "Cpu", permission: "equipamentos:view" as const, planModule: null },
  { title: "Ordens de Serviço", href: "/ordens-servico", icon: "ClipboardList", permission: "os:view" as const, planModule: null },
  { title: "Agenda", href: "/agenda", icon: "Calendar", permission: "agenda:view" as const, planModule: null },
  { title: "Técnicos", href: "/tecnicos", icon: "HardHat", permission: "tecnicos:view" as const, planModule: "tecnicos" as const },
  { title: "Orçamentos", href: "/orcamentos", icon: "Calculator", permission: "orcamentos:view" as const, planModule: "orcamentos" as const },
  { title: "Financeiro", href: "/financeiro", icon: "Wallet", permission: "financeiro:view" as const, planModule: "financeiro" as const },
  { title: "Contratos", href: "/contratos", icon: "FileText", permission: "contratos:view" as const, planModule: "contratos" as const },
  { title: "Estoque", href: "/estoque", icon: "Package", permission: "estoque:view" as const, planModule: "estoque" as const },
  { title: "Usuários", href: "/usuarios", icon: "Shield", permission: "usuarios:view" as const, planModule: null },
  { title: "Configurações", href: "/configuracoes", icon: "Settings", permission: "configuracoes:view" as const, planModule: null },
] as const;

export const DEMO_USER = {
  id: "demo-user-001",
  organization_id: "demo-org-001",
  email: "admin@hashtag.seg.br",
  full_name: "Matheus Admin",
  phone: "(11) 99999-0000",
  avatar_url: null,
  role: "administrador" as UserRole,
  is_active: true,
  created_at: new Date().toISOString(),
};

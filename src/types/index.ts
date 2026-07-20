export type UserRole =
  | "administrador"
  | "supervisor"
  | "financeiro"
  | "atendente"
  | "tecnico";

export type ServiceOrderStatus =
  | "aberta"
  | "agendada"
  | "em_deslocamento"
  | "em_atendimento"
  | "pausada"
  | "concluida"
  | "cancelada";

export type EquipmentCategory =
  | "cftv"
  | "alarme"
  | "controle_acesso"
  | "cerca_eletrica"
  | "interfonia"
  | "portao_automatico"
  | "rede";

export type PaymentMethod = "pix" | "cartao" | "boleto" | "dinheiro" | "transferencia";

export type FinancialType = "receber" | "pagar";

export type FinancialStatus = "pendente" | "pago" | "atrasado" | "cancelado";

export type StockMovementType = "entrada" | "saida" | "ajuste";

export type QuoteStatus =
  | "rascunho"
  | "enviado"
  | "aprovado"
  | "recusado"
  | "expirado"
  | "cancelado";

export type QuoteItemType = "produto" | "mao_de_obra";

export interface Organization {
  id: string;
  name: string;
  slug: string;
  document: string;
  phone: string;
  email: string;
  logo_url: string | null;
  created_at: string;
}

export interface Profile {
  id: string;
  organization_id: string;
  email: string;
  full_name: string;
  phone: string | null;
  avatar_url: string | null;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}

export interface Client {
  id: string;
  organization_id: string;
  name: string;
  document: string;
  email: string | null;
  phone: string;
  secondary_phone: string | null;
  address_street: string;
  address_number: string;
  address_complement: string | null;
  address_neighborhood: string;
  address_city: string;
  address_state: string;
  address_zip: string;
  notes: string | null;
  status: "ativo" | "inativo" | "inadimplente";
  created_at: string;
  updated_at: string;
}

export interface ClientTimelineEvent {
  id: string;
  client_id: string;
  type: "os" | "contrato" | "financeiro" | "nota" | "equipamento" | "documento";
  title: string;
  description: string | null;
  created_at: string;
  created_by: string | null;
}

export interface Equipment {
  id: string;
  organization_id: string;
  client_id: string | null;
  name: string;
  category: EquipmentCategory;
  brand: string | null;
  model: string | null;
  serial_number: string | null;
  ip_address: string | null;
  location: string | null;
  installed_at: string | null;
  warranty_until: string | null;
  status: "instalado" | "estoque" | "manutencao" | "baixado";
  notes: string | null;
  created_at: string;
}

export interface ServiceOrder {
  id: string;
  organization_id: string;
  number: string;
  client_id: string;
  technician_id: string | null;
  title: string;
  description: string | null;
  status: ServiceOrderStatus;
  priority: "baixa" | "media" | "alta" | "urgente";
  category: EquipmentCategory | "outro";
  scheduled_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  address: string | null;
  signature_url: string | null;
  created_at: string;
  updated_at: string;
  client?: Client;
  technician?: Profile;
}

export interface ServiceOrderChecklistItem {
  id: string;
  service_order_id: string;
  label: string;
  checked: boolean;
  sort_order: number;
}

export interface ServiceOrderMaterial {
  id: string;
  service_order_id: string;
  product_id: string | null;
  name: string;
  quantity: number;
  unit_cost: number;
}

export interface Technician {
  id: string;
  profile_id: string;
  organization_id: string;
  specialty: EquipmentCategory[];
  is_online: boolean;
  current_lat: number | null;
  current_lng: number | null;
  vehicle_plate: string | null;
  profile?: Profile;
}

export interface Contract {
  id: string;
  organization_id: string;
  client_id: string;
  number: string;
  title: string;
  monthly_value: number;
  start_date: string;
  end_date: string | null;
  status: "ativo" | "suspenso" | "encerrado" | "rascunho";
  billing_day: number;
  services: string[];
  created_at: string;
  client?: Client;
}

export interface Quote {
  id: string;
  organization_id: string;
  client_id: string;
  number: string;
  title: string;
  status: QuoteStatus;
  valid_until: string | null;
  notes: string | null;
  discount_amount: number;
  subtotal: number;
  total: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  client?: Client;
  items?: QuoteItem[];
}

export interface QuoteItem {
  id: string;
  quote_id: string;
  product_id: string | null;
  description: string;
  quantity: number;
  unit_price: number;
  item_type: QuoteItemType;
  sort_order: number;
  product?: Product;
}

export interface FinancialTransaction {
  id: string;
  organization_id: string;
  client_id: string | null;
  contract_id: string | null;
  type: FinancialType;
  status: FinancialStatus;
  description: string;
  amount: number;
  due_date: string;
  paid_at: string | null;
  payment_method: PaymentMethod | null;
  category: string;
  created_at: string;
  client?: Client;
}

export interface Product {
  id: string;
  organization_id: string;
  sku: string;
  name: string;
  category: EquipmentCategory | "consumivel" | "outro";
  unit: string;
  quantity: number;
  min_quantity: number;
  unit_cost: number;
  unit_price: number;
  location: string | null;
  is_active: boolean;
  created_at: string;
}

export interface StockMovement {
  id: string;
  organization_id: string;
  product_id: string;
  type: StockMovementType;
  quantity: number;
  reason: string;
  service_order_id: string | null;
  created_by: string | null;
  created_at: string;
  product?: Product;
}

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  body: string;
  read: boolean;
  href: string | null;
  created_at: string;
}

export interface Activity {
  id: string;
  organization_id: string;
  actor_name: string;
  action: string;
  entity: string;
  entity_id: string;
  created_at: string;
}

export interface DashboardStats {
  os_abertas: number;
  os_em_andamento: number;
  os_concluidas: number;
  receita_mensal: number;
  clientes_ativos: number;
  clientes_inadimplentes: number;
  monthly_revenue: { month: string; receita: number; despesa: number }[];
  recent_activities: Activity[];
}

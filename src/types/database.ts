export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      organizations: {
        Row: {
          id: string;
          name: string;
          slug: string;
          document: string | null;
          phone: string | null;
          email: string | null;
          logo_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          document?: string | null;
          phone?: string | null;
          email?: string | null;
          logo_url?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["organizations"]["Insert"]>;
      };
      profiles: {
        Row: {
          id: string;
          organization_id: string;
          email: string;
          full_name: string;
          phone: string | null;
          avatar_url: string | null;
          role:
            | "administrador"
            | "supervisor"
            | "financeiro"
            | "atendente"
            | "tecnico";
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          organization_id: string;
          email: string;
          full_name: string;
          phone?: string | null;
          avatar_url?: string | null;
          role?: Database["public"]["Tables"]["profiles"]["Row"]["role"];
          is_active?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>;
      };
      clients: {
        Row: {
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
        };
        Insert: {
          id?: string;
          organization_id: string;
          name: string;
          document: string;
          email?: string | null;
          phone: string;
          secondary_phone?: string | null;
          address_street?: string;
          address_number?: string;
          address_complement?: string | null;
          address_neighborhood?: string;
          address_city?: string;
          address_state?: string;
          address_zip?: string;
          notes?: string | null;
          status?: "ativo" | "inativo" | "inadimplente";
        };
        Update: Partial<Database["public"]["Tables"]["clients"]["Insert"]>;
      };
      service_orders: {
        Row: {
          id: string;
          organization_id: string;
          number: string;
          client_id: string;
          technician_id: string | null;
          title: string;
          description: string | null;
          status:
            | "aberta"
            | "agendada"
            | "em_deslocamento"
            | "em_atendimento"
            | "pausada"
            | "concluida"
            | "cancelada";
          priority: "baixa" | "media" | "alta" | "urgente";
          category: string;
          scheduled_at: string | null;
          started_at: string | null;
          completed_at: string | null;
          address: string | null;
          signature_url: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          number: string;
          client_id: string;
          technician_id?: string | null;
          title: string;
          description?: string | null;
          status?: Database["public"]["Tables"]["service_orders"]["Row"]["status"];
          priority?: Database["public"]["Tables"]["service_orders"]["Row"]["priority"];
          category?: string;
          scheduled_at?: string | null;
          started_at?: string | null;
          completed_at?: string | null;
          address?: string | null;
          signature_url?: string | null;
          created_by?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["service_orders"]["Insert"]>;
      };
      equipments: {
        Row: {
          id: string;
          organization_id: string;
          client_id: string | null;
          name: string;
          category:
            | "cftv"
            | "alarme"
            | "controle_acesso"
            | "cerca_eletrica"
            | "interfonia"
            | "portao_automatico"
            | "rede";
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
          updated_at: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
      };
      products: {
        Row: {
          id: string;
          organization_id: string;
          sku: string;
          name: string;
          category: string;
          unit: string;
          quantity: number;
          min_quantity: number;
          unit_cost: number;
          unit_price: number;
          location: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
      };
      contracts: {
        Row: {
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
          updated_at: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
      };
      financial_transactions: {
        Row: {
          id: string;
          organization_id: string;
          client_id: string | null;
          contract_id: string | null;
          type: "receber" | "pagar";
          status: "pendente" | "pago" | "atrasado" | "cancelado";
          description: string;
          amount: number;
          due_date: string;
          paid_at: string | null;
          payment_method:
            | "pix"
            | "cartao"
            | "boleto"
            | "dinheiro"
            | "transferencia"
            | null;
          category: string;
          created_at: string;
          updated_at: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
      };
      technicians: {
        Row: {
          id: string;
          profile_id: string;
          organization_id: string;
          specialty: string[];
          is_online: boolean;
          current_lat: number | null;
          current_lng: number | null;
          vehicle_plate: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
      };
      activities: {
        Row: {
          id: string;
          organization_id: string;
          actor_id: string | null;
          actor_name: string;
          action: string;
          entity: string;
          entity_id: string | null;
          created_at: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
      };
      stock_movements: {
        Row: {
          id: string;
          organization_id: string;
          product_id: string;
          type: "entrada" | "saida" | "ajuste";
          quantity: number;
          reason: string;
          service_order_id: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
      };
    };
    Views: Record<string, never>;
    Functions: {
      current_organization_id: { Args: Record<string, never>; Returns: string };
      current_user_role: {
        Args: Record<string, never>;
        Returns: Database["public"]["Tables"]["profiles"]["Row"]["role"];
      };
    };
    Enums: Record<string, never>;
  };
};

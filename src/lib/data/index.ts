import { createClient } from "@/lib/supabase/client";
import type {
  Client,
  Contract,
  DashboardStats,
  Equipment,
  FinancialTransaction,
  Product,
  Profile,
  Quote,
  QuoteItem,
  ServiceOrder,
  StockMovement,
  Technician,
} from "@/types";

export async function getClients(): Promise<Client[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("clients")
    .select("*")
    .order("name");

  if (error) throw error;
  return (data ?? []) as Client[];
}

export async function getClient(id: string): Promise<Client | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("clients")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) throw error;
  return data as Client | null;
}

export async function createClientRecord(
  input: Omit<Client, "id" | "created_at" | "updated_at" | "organization_id"> & {
    organization_id: string;
  },
): Promise<Client> {
  const supabase = createClient();

  const [{ data: org }, { count, error: countError }] = await Promise.all([
    supabase
      .from("organizations")
      .select("plan")
      .eq("id", input.organization_id)
      .maybeSingle(),
    supabase
      .from("clients")
      .select("*", { count: "exact", head: true })
      .eq("organization_id", input.organization_id),
  ]);

  if (countError) throw countError;

  const { getPlan, planLimitMessage } = await import("@/lib/plans");
  const plan = getPlan(org?.plan);
  if (plan.limits.clients !== null && (count ?? 0) >= plan.limits.clients) {
    throw new Error(planLimitMessage("clients", plan));
  }

  const { data, error } = await supabase
    .from("clients")
    .insert(input)
    .select()
    .single();

  if (error) throw error;
  return data as Client;
}

export async function getServiceOrders(opts?: {
  technicianId?: string;
}): Promise<ServiceOrder[]> {
  const supabase = createClient();
  let query = supabase
    .from("service_orders")
    .select("*, client:clients(*), technician:profiles!technician_id(*)")
    .order("created_at", { ascending: false });

  if (opts?.technicianId) {
    query = query.eq("technician_id", opts.technicianId);
  }

  const { data, error } = await query;

  if (error) throw error;
  return (data ?? []).map(mapServiceOrder);
}

export async function getServiceOrder(id: string): Promise<ServiceOrder | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("service_orders")
    .select("*, client:clients(*), technician:profiles!technician_id(*)")
    .eq("id", id)
    .maybeSingle();

  if (error) throw error;
  return data ? mapServiceOrder(data) : null;
}

export async function updateServiceOrderStatus(
  id: string,
  status: ServiceOrder["status"],
): Promise<void> {
  const supabase = createClient();
  const patch: Record<string, string> = { status };
  if (status === "em_atendimento") patch.started_at = new Date().toISOString();
  if (status === "concluida") patch.completed_at = new Date().toISOString();

  const { error } = await supabase.from("service_orders").update(patch).eq("id", id);
  if (error) throw error;
}

export async function createServiceOrder(input: {
  organization_id: string;
  number: string;
  client_id: string;
  technician_id?: string | null;
  title: string;
  description?: string;
  category: string;
  priority: ServiceOrder["priority"];
  scheduled_at?: string | null;
  address?: string | null;
  created_by?: string;
}): Promise<ServiceOrder> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("service_orders")
    .insert({ ...input, status: input.scheduled_at ? "agendada" : "aberta" })
    .select("*, client:clients(*), technician:profiles!technician_id(*)")
    .single();

  if (error) throw error;
  return mapServiceOrder(data);
}

export async function getNextOsNumber(organizationId: string): Promise<string> {
  const supabase = createClient();
  const year = new Date().getFullYear();
  const { data } = await supabase
    .from("service_orders")
    .select("number")
    .eq("organization_id", organizationId)
    .like("number", `OS-${year}-%`)
    .order("number", { ascending: false })
    .limit(1);

  const last = data?.[0]?.number;
  const seq = last ? Number(last.split("-").pop()) + 1 : 1;
  return `OS-${year}-${String(seq).padStart(4, "0")}`;
}

export async function getEquipments(): Promise<Equipment[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("equipments")
    .select("*")
    .order("name");
  if (error) throw error;
  return (data ?? []) as Equipment[];
}

export async function getEquipmentsByClient(clientId: string): Promise<Equipment[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("equipments")
    .select("*")
    .eq("client_id", clientId)
    .order("name");
  if (error) throw error;
  return (data ?? []) as Equipment[];
}

export async function getProducts(): Promise<Product[]> {
  const supabase = createClient();
  const { data, error } = await supabase.from("products").select("*").order("name");
  if (error) throw error;
  return (data ?? []) as Product[];
}

export async function getStockMovements(): Promise<StockMovement[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("stock_movements")
    .select("*, product:products(*)")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    ...(row as StockMovement),
    product: (row as { product?: Product }).product,
  }));
}

export async function getContracts(): Promise<Contract[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("contracts")
    .select("*, client:clients(*)")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    ...(row as Contract),
    client: (row as { client?: Client }).client,
  }));
}

function mapQuote(row: unknown): Quote {
  const r = row as Quote & { items?: QuoteItem[] };
  return {
    ...r,
    discount_amount: Number(r.discount_amount ?? 0),
    subtotal: Number(r.subtotal ?? 0),
    total: Number(r.total ?? 0),
    items: (r.items ?? []).map((item) => ({
      ...item,
      item_type: item.item_type === "mao_de_obra" ? "mao_de_obra" : "produto",
      quantity: Number(item.quantity),
      unit_price: Number(item.unit_price),
    })),
  };
}

function calcQuoteTotals(
  items: { quantity: number; unit_price: number }[],
  discountAmount: number,
) {
  const subtotal = items.reduce(
    (sum, item) => sum + Number(item.quantity) * Number(item.unit_price),
    0,
  );
  const discount = Math.min(Math.max(0, discountAmount), subtotal);
  return { subtotal, total: Math.max(0, subtotal - discount) };
}

export async function getQuotes(): Promise<Quote[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("quotes")
    .select("*, client:clients(*)")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(mapQuote);
}

export async function getQuote(id: string): Promise<Quote | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("quotes")
    .select("*, client:clients(*), items:quote_items(*, product:products(*))")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const quote = mapQuote(data);
  quote.items = (quote.items ?? []).sort((a, b) => a.sort_order - b.sort_order);
  return quote;
}

export async function getNextQuoteNumber(organizationId: string): Promise<string> {
  const supabase = createClient();
  const year = new Date().getFullYear();
  const { data } = await supabase
    .from("quotes")
    .select("number")
    .eq("organization_id", organizationId)
    .like("number", `ORC-${year}-%`)
    .order("number", { ascending: false })
    .limit(1);

  const last = data?.[0]?.number;
  const seq = last ? Number(last.split("-").pop()) + 1 : 1;
  return `ORC-${year}-${String(seq).padStart(4, "0")}`;
}

export async function createQuote(input: {
  organization_id: string;
  number: string;
  client_id: string;
  title: string;
  valid_until?: string | null;
  notes?: string | null;
  discount_amount?: number;
  created_by?: string;
  items?: {
    product_id?: string | null;
    description: string;
    quantity: number;
    unit_price: number;
    item_type?: QuoteItem["item_type"];
  }[];
}): Promise<Quote> {
  const supabase = createClient();
  const items = input.items ?? [];
  const { subtotal, total } = calcQuoteTotals(items, input.discount_amount ?? 0);

  const { data, error } = await supabase
    .from("quotes")
    .insert({
      organization_id: input.organization_id,
      number: input.number,
      client_id: input.client_id,
      title: input.title,
      valid_until: input.valid_until || null,
      notes: input.notes || null,
      discount_amount: input.discount_amount ?? 0,
      subtotal,
      total,
      created_by: input.created_by ?? null,
      status: "rascunho",
    })
    .select("*, client:clients(*)")
    .single();

  if (error) throw error;

  if (items.length > 0) {
    const { error: itemsError } = await supabase.from("quote_items").insert(
      items.map((item, index) => {
        const itemType = item.item_type === "mao_de_obra" ? "mao_de_obra" : "produto";
        return {
          quote_id: data.id,
          product_id: itemType === "produto" ? item.product_id || null : null,
          description: item.description,
          quantity: item.quantity,
          unit_price: item.unit_price,
          item_type: itemType,
          sort_order: index,
        };
      }),
    );
    if (itemsError) throw itemsError;
  }

  return mapQuote(data);
}

export async function updateQuote(
  id: string,
  input: {
    title?: string;
    status?: Quote["status"];
    valid_until?: string | null;
    notes?: string | null;
    discount_amount?: number;
  },
): Promise<void> {
  const supabase = createClient();
  const patch: Record<string, unknown> = { ...input };

  if (input.discount_amount !== undefined) {
    const { data: items, error: itemsError } = await supabase
      .from("quote_items")
      .select("quantity, unit_price")
      .eq("quote_id", id);
    if (itemsError) throw itemsError;
    const totals = calcQuoteTotals(
      (items ?? []).map((i) => ({
        quantity: Number(i.quantity),
        unit_price: Number(i.unit_price),
      })),
      input.discount_amount,
    );
    patch.subtotal = totals.subtotal;
    patch.total = totals.total;
  }

  const { error } = await supabase.from("quotes").update(patch).eq("id", id);
  if (error) throw error;
}

export async function updateQuoteStatus(id: string, status: Quote["status"]) {
  await updateQuote(id, { status });
}

async function refreshQuoteTotals(quoteId: string) {
  const supabase = createClient();
  const [{ data: quote, error: quoteError }, { data: items, error: itemsError }] =
    await Promise.all([
      supabase.from("quotes").select("discount_amount").eq("id", quoteId).single(),
      supabase.from("quote_items").select("quantity, unit_price").eq("quote_id", quoteId),
    ]);
  if (quoteError) throw quoteError;
  if (itemsError) throw itemsError;

  const totals = calcQuoteTotals(
    (items ?? []).map((i) => ({
      quantity: Number(i.quantity),
      unit_price: Number(i.unit_price),
    })),
    Number(quote.discount_amount ?? 0),
  );

  const { error } = await supabase
    .from("quotes")
    .update({ subtotal: totals.subtotal, total: totals.total })
    .eq("id", quoteId);
  if (error) throw error;
}

export async function addQuoteItem(input: {
  quote_id: string;
  product_id?: string | null;
  description: string;
  quantity: number;
  unit_price: number;
  item_type?: QuoteItem["item_type"];
}): Promise<QuoteItem> {
  const supabase = createClient();
  const itemType = input.item_type === "mao_de_obra" ? "mao_de_obra" : "produto";
  const { data: existing } = await supabase
    .from("quote_items")
    .select("sort_order")
    .eq("quote_id", input.quote_id)
    .order("sort_order", { ascending: false })
    .limit(1);

  const sort_order = (existing?.[0]?.sort_order ?? -1) + 1;
  const { data, error } = await supabase
    .from("quote_items")
    .insert({
      quote_id: input.quote_id,
      product_id: itemType === "produto" ? input.product_id || null : null,
      description: input.description,
      quantity: input.quantity,
      unit_price: input.unit_price,
      item_type: itemType,
      sort_order,
    })
    .select("*, product:products(*)")
    .single();

  if (error) throw error;
  await refreshQuoteTotals(input.quote_id);
  return {
    ...(data as QuoteItem),
    item_type: itemType,
    quantity: Number((data as QuoteItem).quantity),
    unit_price: Number((data as QuoteItem).unit_price),
  };
}

export async function updateQuoteItem(
  id: string,
  input: {
    description?: string;
    quantity?: number;
    unit_price?: number;
  },
): Promise<void> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("quote_items")
    .update(input)
    .eq("id", id)
    .select("quote_id")
    .single();
  if (error) throw error;
  await refreshQuoteTotals(data.quote_id);
}

export async function deleteQuoteItem(id: string): Promise<void> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("quote_items")
    .delete()
    .eq("id", id)
    .select("quote_id")
    .single();
  if (error) throw error;
  await refreshQuoteTotals(data.quote_id);
}

export async function deleteQuote(id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from("quotes").delete().eq("id", id);
  if (error) throw error;
}

export async function getFinancial(): Promise<FinancialTransaction[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("financial_transactions")
    .select("*, client:clients(*)")
    .order("due_date", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    ...(row as FinancialTransaction),
    client: (row as { client?: Client }).client,
  }));
}

export async function getProfiles(): Promise<Profile[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .order("full_name");
  if (error) throw error;
  return (data ?? []) as Profile[];
}

export async function getTechnicians(): Promise<Technician[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("technicians")
    .select("*, profile:profiles(*)");
  if (error) throw error;
  return (data ?? []).map((row) => ({
    ...(row as Technician),
    specialty: (row as { specialty: string[] }).specialty as Technician["specialty"],
    profile: (row as { profile?: Profile }).profile,
  }));
}

export async function getDashboardStats(opts?: {
  technicianId?: string;
  financeOnly?: boolean;
}): Promise<DashboardStats> {
  const supabase = createClient();

  const [osRes, clientsRes, financialRes, activitiesRes] = await Promise.all([
    opts?.financeOnly
      ? Promise.resolve({ data: [] as { status: string }[], error: null })
      : (() => {
          let q = supabase
            .from("service_orders")
            .select("status, technician_id, scheduled_at");
          if (opts?.technicianId) q = q.eq("technician_id", opts.technicianId);
          return q;
        })(),
    opts?.technicianId
      ? Promise.resolve({ data: [] as { status: string }[], error: null })
      : supabase.from("clients").select("status"),
    opts?.technicianId
      ? Promise.resolve({
          data: [] as {
            type: string;
            status: string;
            amount: number;
            due_date: string | null;
            paid_at: string | null;
          }[],
          error: null,
        })
      : supabase
          .from("financial_transactions")
          .select("type, status, amount, due_date, paid_at"),
    opts?.technicianId || opts?.financeOnly
      ? Promise.resolve({ data: [] as Record<string, unknown>[], error: null })
      : supabase
          .from("activities")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(8),
  ]);

  if (osRes.error) throw osRes.error;
  if (clientsRes.error) throw clientsRes.error;
  if (financialRes.error) throw financialRes.error;

  const orders = osRes.data ?? [];
  const clients = clientsRes.data ?? [];
  const financial = financialRes.data ?? [];

  const inProgress = new Set([
    "agendada",
    "em_deslocamento",
    "em_atendimento",
    "pausada",
  ]);

  const now = new Date();
  const month = now.getMonth();
  const year = now.getFullYear();

  const receitaMensal = financial
    .filter(
      (f) =>
        f.type === "receber" &&
        f.status === "pago" &&
        f.paid_at &&
        new Date(f.paid_at).getMonth() === month &&
        new Date(f.paid_at).getFullYear() === year,
    )
    .reduce((s, f) => s + Number(f.amount), 0);

  const months = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
  const monthly_revenue = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(year, month - 5 + i, 1);
    const m = d.getMonth();
    const y = d.getFullYear();
    const receita = financial
      .filter(
        (f) =>
          f.type === "receber" &&
          f.status === "pago" &&
          f.paid_at &&
          new Date(f.paid_at).getMonth() === m &&
          new Date(f.paid_at).getFullYear() === y,
      )
      .reduce((s, f) => s + Number(f.amount), 0);
    const despesa = financial
      .filter(
        (f) =>
          f.type === "pagar" &&
          f.status === "pago" &&
          f.paid_at &&
          new Date(f.paid_at).getMonth() === m &&
          new Date(f.paid_at).getFullYear() === y,
      )
      .reduce((s, f) => s + Number(f.amount), 0);
    return { month: months[m], receita, despesa };
  });

  return {
    os_abertas: orders.filter((o) => o.status === "aberta").length,
    os_em_andamento: orders.filter((o) => inProgress.has(o.status)).length,
    os_concluidas: orders.filter((o) => o.status === "concluida").length,
    receita_mensal: receitaMensal,
    clientes_ativos: clients.filter((c) => c.status === "ativo").length,
    clientes_inadimplentes: clients.filter((c) => c.status === "inadimplente").length,
    monthly_revenue,
    recent_activities: ((activitiesRes.data ?? []) as Array<{
      id: string;
      organization_id: string;
      actor_name: string;
      action: string;
      entity: string;
      entity_id?: string | null;
      created_at: string;
    }>).map((a) => ({
      id: a.id,
      organization_id: a.organization_id,
      actor_name: a.actor_name,
      action: a.action,
      entity: a.entity,
      entity_id: a.entity_id ?? "",
      created_at: a.created_at,
    })),
  };
}

function mapServiceOrder(row: unknown): ServiceOrder {
  const r = row as ServiceOrder & {
    client?: Client | null;
    technician?: Profile | null;
  };
  return {
    ...r,
    client: r.client ?? undefined,
    technician: r.technician ?? undefined,
  };
}

export async function updateClientRecord(
  id: string,
  input: Partial<Client>,
): Promise<Client> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("clients")
    .update(input)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data as Client;
}

export async function deleteClientRecord(id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from("clients").delete().eq("id", id);
  if (error) {
    if (error.message.toLowerCase().includes("foreign key") || error.code === "23503") {
      throw new Error(
        "Não é possível excluir: cliente com OS ou contratos vinculados. Encerre ou remova esses registros antes.",
      );
    }
    throw error;
  }
}

export async function getClientTimeline(clientId: string) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("client_timeline")
    .select("*")
    .eq("client_id", clientId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function addClientTimelineEvent(input: {
  organization_id: string;
  client_id: string;
  type: string;
  title: string;
  description?: string;
  created_by?: string;
}) {
  const supabase = createClient();
  const { error } = await supabase.from("client_timeline").insert(input);
  if (error) throw error;
}

export async function getClientFiles(clientId: string) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("client_files")
    .select("*")
    .eq("client_id", clientId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function addClientFile(input: {
  organization_id: string;
  client_id: string;
  name: string;
  file_type: "photo" | "document";
  storage_path: string;
  mime_type?: string;
  size_bytes?: number;
  created_by?: string;
}) {
  const supabase = createClient();
  const { error } = await supabase.from("client_files").insert(input);
  if (error) throw error;
}

export async function getOsChecklist(serviceOrderId: string) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("service_order_checklist")
    .select("*")
    .eq("service_order_id", serviceOrderId)
    .order("sort_order");
  if (error) throw error;
  return (data ?? []) as import("@/types").ServiceOrderChecklistItem[];
}

export async function ensureOsChecklist(serviceOrderId: string) {
  const existing = await getOsChecklist(serviceOrderId);
  if (existing.length > 0) return existing;

  const defaults = [
    "Chegou no local",
    "Diagnosticou o problema",
    "Testou equipamentos",
    "Orientou o cliente",
    "Coletou assinatura",
  ].map((label, i) => ({
    service_order_id: serviceOrderId,
    label,
    checked: false,
    sort_order: i,
  }));

  const supabase = createClient();
  const { data, error } = await supabase
    .from("service_order_checklist")
    .insert(defaults)
    .select()
    .order("sort_order");
  if (error) throw error;
  return (data ?? []) as import("@/types").ServiceOrderChecklistItem[];
}

export async function toggleChecklistItem(id: string, checked: boolean) {
  const supabase = createClient();
  const { error } = await supabase
    .from("service_order_checklist")
    .update({ checked })
    .eq("id", id);
  if (error) throw error;
}

export async function getOsMaterials(serviceOrderId: string) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("service_order_materials")
    .select("*")
    .eq("service_order_id", serviceOrderId);
  if (error) throw error;
  return (data ?? []) as import("@/types").ServiceOrderMaterial[];
}

export async function addOsMaterial(input: {
  service_order_id: string;
  product_id?: string | null;
  name: string;
  quantity: number;
  unit_cost: number;
}) {
  const supabase = createClient();
  const { error } = await supabase.from("service_order_materials").insert(input);
  if (error) throw error;
}

export async function getOsPhotos(serviceOrderId: string) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("service_order_photos")
    .select("*")
    .eq("service_order_id", serviceOrderId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function addOsPhoto(input: {
  organization_id: string;
  service_order_id: string;
  storage_path: string;
  caption?: string;
  created_by?: string;
}) {
  const supabase = createClient();
  const { error } = await supabase.from("service_order_photos").insert(input);
  if (error) throw error;
}

export async function saveOsSignature(id: string, signatureUrl: string) {
  const supabase = createClient();
  const { error } = await supabase
    .from("service_orders")
    .update({ signature_url: signatureUrl })
    .eq("id", id);
  if (error) throw error;
}

export async function updateServiceOrder(
  id: string,
  input: Partial<{
    title: string;
    description: string | null;
    technician_id: string | null;
    priority: ServiceOrder["priority"];
    scheduled_at: string | null;
    address: string | null;
    status: ServiceOrder["status"];
  }>,
) {
  const supabase = createClient();
  const { error } = await supabase.from("service_orders").update(input).eq("id", id);
  if (error) throw error;
}

export async function createEquipment(input: Record<string, unknown>) {
  const supabase = createClient();
  const { data, error } = await supabase.from("equipments").insert(input).select().single();
  if (error) throw error;
  return data as Equipment;
}

export async function updateEquipment(id: string, input: Record<string, unknown>) {
  const supabase = createClient();
  const { error } = await supabase.from("equipments").update(input).eq("id", id);
  if (error) throw error;
}

export async function deleteEquipment(id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from("equipments").delete().eq("id", id);
  if (error) throw error;
}

export async function createProduct(input: Record<string, unknown>) {
  const supabase = createClient();
  const { data, error } = await supabase.from("products").insert(input).select().single();
  if (error) throw error;
  return data as Product;
}

export async function updateProduct(id: string, input: Record<string, unknown>) {
  const supabase = createClient();
  const { error } = await supabase.from("products").update(input).eq("id", id);
  if (error) throw error;
}

export async function deleteProduct(id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) {
    if (error.message.toLowerCase().includes("foreign key") || error.code === "23503") {
      throw new Error(
        "Não é possível excluir: produto vinculado a outros registros.",
      );
    }
    throw error;
  }
}

export async function createStockMovement(input: {
  organization_id: string;
  product_id: string;
  type: "entrada" | "saida" | "ajuste";
  quantity: number;
  reason: string;
  created_by?: string;
  service_order_id?: string | null;
}) {
  const supabase = createClient();
  const { error: movError } = await supabase.from("stock_movements").insert(input);
  if (movError) throw movError;

  const { data: product, error: pError } = await supabase
    .from("products")
    .select("quantity")
    .eq("id", input.product_id)
    .single();
  if (pError) throw pError;

  const current = Number(product.quantity);
  const next =
    input.type === "entrada"
      ? current + input.quantity
      : input.type === "saida"
        ? current - input.quantity
        : input.quantity;

  const { error: uError } = await supabase
    .from("products")
    .update({ quantity: next })
    .eq("id", input.product_id);
  if (uError) throw uError;
}

export async function createContract(input: Record<string, unknown>) {
  const supabase = createClient();
  const { data, error } = await supabase.from("contracts").insert(input).select().single();
  if (error) throw error;
  return data as Contract;
}

export async function updateContract(id: string, input: Record<string, unknown>) {
  const supabase = createClient();
  const { error } = await supabase.from("contracts").update(input).eq("id", id);
  if (error) throw error;
}

export async function createFinancial(input: Record<string, unknown>) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("financial_transactions")
    .insert(input)
    .select()
    .single();
  if (error) throw error;
  return data as FinancialTransaction;
}

export async function updateFinancial(id: string, input: Record<string, unknown>) {
  const supabase = createClient();
  const { error } = await supabase
    .from("financial_transactions")
    .update(input)
    .eq("id", id);
  if (error) throw error;
}

export async function markFinancialPaid(
  id: string,
  payment_method: string,
) {
  await updateFinancial(id, {
    status: "pago",
    paid_at: new Date().toISOString(),
    payment_method,
  });
}

export async function updateOrganization(
  id: string,
  input: { name?: string; document?: string; phone?: string; email?: string },
) {
  const supabase = createClient();
  const { error } = await supabase.from("organizations").update(input).eq("id", id);
  if (error) throw error;
}

export async function getOrganization(id: string) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("organizations")
    .select("*")
    .eq("id", id)
    .single();
  if (error) throw error;
  return data;
}

export async function logActivity(input: {
  organization_id: string;
  actor_id?: string;
  actor_name: string;
  action: string;
  entity: string;
  entity_id?: string;
}) {
  const supabase = createClient();
  await supabase.from("activities").insert(input);
}

export async function globalSearch(
  query: string,
  opts?: { technicianId?: string },
) {
  const q = query.trim();
  if (q.length < 2) return { clients: [], orders: [], products: [] };

  const supabase = createClient();
  let ordersQuery = supabase
    .from("service_orders")
    .select("id,number,title")
    .or(`number.ilike.%${q}%,title.ilike.%${q}%`)
    .limit(5);

  if (opts?.technicianId) {
    ordersQuery = ordersQuery.eq("technician_id", opts.technicianId);
  }

  const [clients, orders, products] = await Promise.all([
    opts?.technicianId
      ? Promise.resolve({ data: [] as { id: string; name: string; document: string | null }[] })
      : supabase.from("clients").select("id,name,document").ilike("name", `%${q}%`).limit(5),
    ordersQuery,
    opts?.technicianId
      ? Promise.resolve({ data: [] as { id: string; sku: string; name: string }[] })
      : supabase.from("products").select("id,sku,name").ilike("name", `%${q}%`).limit(5),
  ]);

  return {
    clients: clients.data ?? [],
    orders: orders.data ?? [],
    products: products.data ?? [],
  };
}


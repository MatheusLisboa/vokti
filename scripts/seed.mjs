/**
 * Seed HashTAG no Supabase: organização, admin, clientes, OS, estoque, etc.
 * Uso: npm run seed
 */
import { createClient } from "@supabase/supabase-js";

const ORG_ID = "a0000000-0000-4000-8000-000000000001";
const ADMIN_EMAIL = "admin@hashtag.seg.br";
const ADMIN_PASSWORD = "demo1234";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error("Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env");
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function ensureAdmin() {
  const { data: listed } = await supabase.auth.admin.listUsers({ perPage: 200 });
  const existing = listed?.users?.find((u) => u.email === ADMIN_EMAIL);

  if (existing) {
    console.log("✓ Admin já existe:", existing.id);
    await supabase.auth.admin.updateUserById(existing.id, {
      password: ADMIN_PASSWORD,
      email_confirm: true,
    });
    return existing.id;
  }

  const { data, error } = await supabase.auth.admin.createUser({
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: "Matheus Admin" },
  });

  if (error || !data.user) {
    throw new Error(`Falha ao criar admin: ${error?.message}`);
  }

  console.log("✓ Admin criado:", data.user.id);
  return data.user.id;
}

async function seed() {
  console.log("→ Seed HashTAG Segurança…\n");

  const { error: orgError } = await supabase.from("organizations").upsert(
    {
      id: ORG_ID,
      name: "HashTAG Segurança Eletrônica",
      slug: "hashtag-demo",
      document: "12.345.678/0001-90",
      phone: "(11) 3000-0000",
      email: "contato@hashtag.seg.br",
    },
    { onConflict: "id" },
  );
  if (orgError) throw orgError;
  console.log("✓ Organização");

  const adminId = await ensureAdmin();

  const { error: profileError } = await supabase.from("profiles").upsert(
    {
      id: adminId,
      organization_id: ORG_ID,
      email: ADMIN_EMAIL,
      full_name: "Matheus Admin",
      phone: "(11) 99999-0000",
      role: "administrador",
      is_active: true,
    },
    { onConflict: "id" },
  );
  if (profileError) throw profileError;
  console.log("✓ Perfil administrador");

  // Extra users (auth + profiles)
  const team = [
    {
      email: "carlos.tecnico@hashtag.seg.br",
      password: "demo1234",
      full_name: "Carlos Oliveira",
      role: "tecnico",
      phone: "(11) 98888-1111",
    },
    {
      email: "ana.tecnica@hashtag.seg.br",
      password: "demo1234",
      full_name: "Ana Ferreira",
      role: "tecnico",
      phone: "(11) 97777-2222",
    },
    {
      email: "pedro.supervisor@hashtag.seg.br",
      password: "demo1234",
      full_name: "Pedro Santos",
      role: "supervisor",
      phone: "(11) 96666-3333",
    },
    {
      email: "lucia.financeiro@hashtag.seg.br",
      password: "demo1234",
      full_name: "Lúcia Mendes",
      role: "financeiro",
      phone: "(11) 95555-4444",
    },
    {
      email: "julia.atendente@hashtag.seg.br",
      password: "demo1234",
      full_name: "Júlia Costa",
      role: "atendente",
      phone: "(11) 94444-5555",
    },
  ];

  const userIds = { admin: adminId };

  for (const member of team) {
    const { data: listed } = await supabase.auth.admin.listUsers({ perPage: 200 });
    let user = listed?.users?.find((u) => u.email === member.email);

    if (!user) {
      const { data, error } = await supabase.auth.admin.createUser({
        email: member.email,
        password: member.password,
        email_confirm: true,
        user_metadata: { full_name: member.full_name },
      });
      if (error || !data.user) throw new Error(error?.message ?? "user create failed");
      user = data.user;
    }

    userIds[member.email] = user.id;

    await supabase.from("profiles").upsert(
      {
        id: user.id,
        organization_id: ORG_ID,
        email: member.email,
        full_name: member.full_name,
        phone: member.phone,
        role: member.role,
        is_active: true,
      },
      { onConflict: "id" },
    );
  }
  console.log("✓ Equipe (5 usuários)");

  const carlosId = userIds["carlos.tecnico@hashtag.seg.br"];
  const anaId = userIds["ana.tecnica@hashtag.seg.br"];

  await supabase.from("technicians").upsert(
    [
      {
        id: "d0000000-0000-4000-8000-000000000001",
        profile_id: carlosId,
        organization_id: ORG_ID,
        specialty: ["cftv", "alarme", "rede"],
        is_online: true,
        current_lat: -23.5505,
        current_lng: -46.6333,
        vehicle_plate: "ABC-1D23",
      },
      {
        id: "d0000000-0000-4000-8000-000000000002",
        profile_id: anaId,
        organization_id: ORG_ID,
        specialty: [
          "controle_acesso",
          "interfonia",
          "portao_automatico",
          "cerca_eletrica",
        ],
        is_online: true,
        current_lat: -23.5629,
        current_lng: -46.6544,
        vehicle_plate: "XYZ-9K87",
      },
    ],
    { onConflict: "id" },
  );
  console.log("✓ Técnicos");

  const clients = [
    {
      id: "b0000000-0000-4000-8000-000000000001",
      name: "Condomínio Residencial Aurora",
      document: "12.345.678/0001-90",
      email: "sindico@aurora.com.br",
      phone: "(11) 3456-7890",
      address_street: "Av. Paulista",
      address_number: "1000",
      address_neighborhood: "Bela Vista",
      address_city: "São Paulo",
      address_state: "SP",
      address_zip: "01310-100",
      status: "ativo",
      notes: "Cliente premium com monitoramento 24h",
    },
    {
      id: "b0000000-0000-4000-8000-000000000002",
      name: "Indústria Metalúrgica Silva Ltda",
      document: "98.765.432/0001-10",
      email: "seguranca@metalurgicasilva.com.br",
      phone: "(11) 4567-8901",
      address_street: "Rua Industrial",
      address_number: "450",
      address_neighborhood: "Jardim Industrial",
      address_city: "Guarulhos",
      address_state: "SP",
      address_zip: "07000-000",
      status: "ativo",
    },
    {
      id: "b0000000-0000-4000-8000-000000000003",
      name: "Shopping Center Plaza",
      document: "11.222.333/0001-44",
      email: "facilities@plazashopping.com.br",
      phone: "(11) 3000-2000",
      address_street: "Rodovia Anhanguera",
      address_number: "Km 23",
      address_neighborhood: "Centro",
      address_city: "Osasco",
      address_state: "SP",
      address_zip: "06000-000",
      status: "inadimplente",
    },
    {
      id: "b0000000-0000-4000-8000-000000000004",
      name: "Clínica Médica Vida Saudável",
      document: "55.666.777/0001-88",
      email: "admin@vidasaudavel.med.br",
      phone: "(11) 2345-6789",
      address_street: "Rua das Flores",
      address_number: "88",
      address_neighborhood: "Jardins",
      address_city: "São Paulo",
      address_state: "SP",
      address_zip: "01400-000",
      status: "ativo",
    },
    {
      id: "b0000000-0000-4000-8000-000000000005",
      name: "Escritório Advocacia Mendes & Associados",
      document: "22.333.444/0001-55",
      email: "ti@mendes.adv.br",
      phone: "(11) 3123-4567",
      address_street: "Rua Augusta",
      address_number: "2500",
      address_neighborhood: "Consolação",
      address_city: "São Paulo",
      address_state: "SP",
      address_zip: "01412-000",
      status: "inativo",
    },
  ];

  await supabase.from("clients").upsert(
    clients.map((c) => ({ ...c, organization_id: ORG_ID })),
    { onConflict: "id" },
  );
  console.log("✓ Clientes");

  await supabase.from("products").upsert(
    [
      {
        id: "c0000000-0000-4000-8000-000000000001",
        organization_id: ORG_ID,
        sku: "CAM-4MP-001",
        name: "Câmera Dome IP 4MP",
        category: "cftv",
        unit: "un",
        quantity: 24,
        min_quantity: 10,
        unit_cost: 280,
        unit_price: 450,
        location: "Prateleira A1",
      },
      {
        id: "c0000000-0000-4000-8000-000000000002",
        organization_id: ORG_ID,
        sku: "CAB-UTP-305",
        name: "Cabo UTP Cat6 305m",
        category: "rede",
        unit: "cx",
        quantity: 8,
        min_quantity: 5,
        unit_cost: 420,
        unit_price: 680,
        location: "Prateleira B2",
      },
      {
        id: "c0000000-0000-4000-8000-000000000003",
        organization_id: ORG_ID,
        sku: "FON-12V-5A",
        name: "Fonte 12V 5A",
        category: "consumivel",
        unit: "un",
        quantity: 3,
        min_quantity: 15,
        unit_cost: 35,
        unit_price: 65,
        location: "Gaveta C3",
      },
      {
        id: "c0000000-0000-4000-8000-000000000004",
        organization_id: ORG_ID,
        sku: "BIO-IDF-001",
        name: "Leitor biométrico iDFace",
        category: "controle_acesso",
        unit: "un",
        quantity: 6,
        min_quantity: 2,
        unit_cost: 890,
        unit_price: 1450,
        location: "Prateleira A3",
      },
      {
        id: "c0000000-0000-4000-8000-000000000005",
        organization_id: ORG_ID,
        sku: "CON-RJ45",
        name: "Conector RJ45 Cat6",
        category: "consumivel",
        unit: "pct",
        quantity: 45,
        min_quantity: 20,
        unit_cost: 18,
        unit_price: 35,
        location: "Gaveta C1",
      },
    ],
    { onConflict: "id" },
  );
  console.log("✓ Produtos");

  await supabase.from("equipments").upsert(
    [
      {
        id: "e0000000-0000-4000-8000-000000000001",
        organization_id: ORG_ID,
        client_id: "b0000000-0000-4000-8000-000000000001",
        name: "Câmera Dome IP 4MP",
        category: "cftv",
        brand: "Hikvision",
        model: "DS-2CD2143G2-I",
        serial_number: "HK-884421",
        ip_address: "192.168.1.101",
        location: "Portaria principal",
        installed_at: "2025-01-20T10:00:00Z",
        warranty_until: "2027-01-20",
        status: "instalado",
      },
      {
        id: "e0000000-0000-4000-8000-000000000002",
        organization_id: ORG_ID,
        client_id: "b0000000-0000-4000-8000-000000000001",
        name: "NVR 32 canais",
        category: "cftv",
        brand: "Hikvision",
        model: "DS-7732NI-I4",
        serial_number: "HK-NVR-9912",
        ip_address: "192.168.1.10",
        location: "Sala técnica",
        installed_at: "2025-01-20T10:00:00Z",
        warranty_until: "2027-01-20",
        status: "instalado",
      },
      {
        id: "e0000000-0000-4000-8000-000000000003",
        organization_id: ORG_ID,
        client_id: "b0000000-0000-4000-8000-000000000002",
        name: "Energizador 30.000V",
        category: "cerca_eletrica",
        brand: "Intelbras",
        model: "ELC 5003",
        serial_number: "IN-ELC-4455",
        location: "Zona norte",
        installed_at: "2025-04-10T10:00:00Z",
        warranty_until: "2026-04-10",
        status: "manutencao",
        notes: "Aguardando peça",
      },
      {
        id: "e0000000-0000-4000-8000-000000000004",
        organization_id: ORG_ID,
        client_id: null,
        name: "Leitor biométrico facial",
        category: "controle_acesso",
        brand: "Control iD",
        model: "iDFace",
        serial_number: "CID-7788",
        location: "Almoxarifado",
        status: "estoque",
      },
    ],
    { onConflict: "id" },
  );
  console.log("✓ Equipamentos");

  await supabase.from("service_orders").upsert(
    [
      {
        id: "f0000000-0000-4000-8000-000000000001",
        organization_id: ORG_ID,
        number: "OS-2026-0142",
        client_id: "b0000000-0000-4000-8000-000000000001",
        technician_id: carlosId,
        title: "Manutenção preventiva CFTV",
        description: "Verificação de 32 câmeras e DVR principal",
        status: "em_atendimento",
        priority: "media",
        category: "cftv",
        scheduled_at: "2026-07-20T09:00:00Z",
        started_at: "2026-07-20T09:15:00Z",
        address: "Av. Paulista, 1000 — São Paulo/SP",
        created_by: adminId,
      },
      {
        id: "f0000000-0000-4000-8000-000000000002",
        organization_id: ORG_ID,
        number: "OS-2026-0143",
        client_id: "b0000000-0000-4000-8000-000000000002",
        technician_id: anaId,
        title: "Reparo cerca elétrica perimetral",
        description: "Falha no energizador zona norte",
        status: "agendada",
        priority: "alta",
        category: "cerca_eletrica",
        scheduled_at: "2026-07-21T08:00:00Z",
        address: "Rua Industrial, 450 — Guarulhos/SP",
        created_by: adminId,
      },
      {
        id: "f0000000-0000-4000-8000-000000000003",
        organization_id: ORG_ID,
        number: "OS-2026-0140",
        client_id: "b0000000-0000-4000-8000-000000000003",
        technician_id: carlosId,
        title: "Instalação controle de acesso",
        description: "Instalação de 4 leitores biométricos",
        status: "concluida",
        priority: "media",
        category: "controle_acesso",
        scheduled_at: "2026-07-15T10:00:00Z",
        started_at: "2026-07-15T10:20:00Z",
        completed_at: "2026-07-15T16:45:00Z",
        address: "Rodovia Anhanguera Km 23 — Osasco/SP",
        created_by: adminId,
      },
      {
        id: "f0000000-0000-4000-8000-000000000004",
        organization_id: ORG_ID,
        number: "OS-2026-0144",
        client_id: "b0000000-0000-4000-8000-000000000004",
        technician_id: null,
        title: "Alarme disparando sem motivo",
        description: "Cliente reporta falsos alarmes à noite",
        status: "aberta",
        priority: "urgente",
        category: "alarme",
        address: "Rua das Flores, 88 — São Paulo/SP",
        created_by: adminId,
      },
      {
        id: "f0000000-0000-4000-8000-000000000005",
        organization_id: ORG_ID,
        number: "OS-2026-0138",
        client_id: "b0000000-0000-4000-8000-000000000001",
        technician_id: anaId,
        title: "Ajuste interfone bloco B",
        status: "pausada",
        priority: "baixa",
        category: "interfonia",
        scheduled_at: "2026-07-19T14:00:00Z",
        started_at: "2026-07-19T14:10:00Z",
        address: "Av. Paulista, 1000 — São Paulo/SP",
        created_by: adminId,
      },
      {
        id: "f0000000-0000-4000-8000-000000000006",
        organization_id: ORG_ID,
        number: "OS-2026-0145",
        client_id: "b0000000-0000-4000-8000-000000000002",
        technician_id: carlosId,
        title: "Configuração switch PoE",
        description: "Ampliação de rede para novas câmeras",
        status: "em_deslocamento",
        priority: "media",
        category: "rede",
        scheduled_at: "2026-07-20T13:00:00Z",
        address: "Rua Industrial, 450 — Guarulhos/SP",
        created_by: adminId,
      },
    ],
    { onConflict: "id" },
  );
  console.log("✓ Ordens de serviço");

  await supabase.from("contracts").upsert(
    [
      {
        id: "g0000000-0000-4000-8000-000000000001",
        organization_id: ORG_ID,
        client_id: "b0000000-0000-4000-8000-000000000001",
        number: "CT-2025-001",
        title: "Monitoramento + Manutenção CFTV",
        monthly_value: 1850,
        start_date: "2025-02-01",
        status: "ativo",
        billing_day: 10,
        services: ["Monitoramento 24h", "Manutenção preventiva", "Suporte remoto"],
      },
      {
        id: "g0000000-0000-4000-8000-000000000002",
        organization_id: ORG_ID,
        client_id: "b0000000-0000-4000-8000-000000000002",
        number: "CT-2025-012",
        title: "Manutenção industrial completa",
        monthly_value: 3200,
        start_date: "2025-04-01",
        end_date: "2027-04-01",
        status: "ativo",
        billing_day: 5,
        services: ["Cerca elétrica", "CFTV", "Alarmes"],
      },
      {
        id: "g0000000-0000-4000-8000-000000000003",
        organization_id: ORG_ID,
        client_id: "b0000000-0000-4000-8000-000000000003",
        number: "CT-2024-088",
        title: "Pacote shopping security",
        monthly_value: 8900,
        start_date: "2024-12-01",
        status: "suspenso",
        billing_day: 1,
        services: ["CFTV", "Controle de acesso", "Monitoramento"],
      },
    ],
    { onConflict: "id" },
  );
  console.log("✓ Contratos");

  await supabase.from("financial_transactions").upsert(
    [
      {
        id: "h0000000-0000-4000-8000-000000000001",
        organization_id: ORG_ID,
        client_id: "b0000000-0000-4000-8000-000000000001",
        contract_id: "g0000000-0000-4000-8000-000000000001",
        type: "receber",
        status: "pago",
        description: "Mensalidade Jul/2026 — Condomínio Aurora",
        amount: 1850,
        due_date: "2026-07-10",
        paid_at: "2026-07-09T14:00:00Z",
        payment_method: "pix",
        category: "Mensalidade",
      },
      {
        id: "h0000000-0000-4000-8000-000000000002",
        organization_id: ORG_ID,
        client_id: "b0000000-0000-4000-8000-000000000002",
        contract_id: "g0000000-0000-4000-8000-000000000002",
        type: "receber",
        status: "pendente",
        description: "Mensalidade Jul/2026 — Metalúrgica Silva",
        amount: 3200,
        due_date: "2026-07-05",
        category: "Mensalidade",
      },
      {
        id: "h0000000-0000-4000-8000-000000000003",
        organization_id: ORG_ID,
        client_id: "b0000000-0000-4000-8000-000000000003",
        contract_id: "g0000000-0000-4000-8000-000000000003",
        type: "receber",
        status: "atrasado",
        description: "Mensalidade Jun/2026 — Plaza Shopping",
        amount: 8900,
        due_date: "2026-06-01",
        category: "Mensalidade",
      },
      {
        id: "h0000000-0000-4000-8000-000000000004",
        organization_id: ORG_ID,
        type: "pagar",
        status: "pago",
        description: "Compra câmeras Hikvision — estoque",
        amount: 4500,
        due_date: "2026-07-08",
        paid_at: "2026-07-08T11:00:00Z",
        payment_method: "boleto",
        category: "Fornecedores",
      },
      {
        id: "h0000000-0000-4000-8000-000000000005",
        organization_id: ORG_ID,
        client_id: "b0000000-0000-4000-8000-000000000004",
        type: "receber",
        status: "pago",
        description: "OS instalação alarme — Clínica Vida",
        amount: 2800,
        due_date: "2026-07-12",
        paid_at: "2026-07-12T16:00:00Z",
        payment_method: "cartao",
        category: "Serviços",
      },
      {
        id: "h0000000-0000-4000-8000-000000000006",
        organization_id: ORG_ID,
        type: "pagar",
        status: "pendente",
        description: "Combustível frota — Jul/2026",
        amount: 1200,
        due_date: "2026-07-25",
        category: "Operacional",
      },
    ],
    { onConflict: "id" },
  );
  console.log("✓ Financeiro");

  await supabase.from("activities").upsert(
    [
      {
        id: "i0000000-0000-4000-8000-000000000001",
        organization_id: ORG_ID,
        actor_id: carlosId,
        actor_name: "Carlos Oliveira",
        action: "iniciou atendimento",
        entity: "OS-2026-0142",
        entity_id: "f0000000-0000-4000-8000-000000000001",
      },
      {
        id: "i0000000-0000-4000-8000-000000000002",
        organization_id: ORG_ID,
        actor_id: adminId,
        actor_name: "Júlia Costa",
        action: "criou",
        entity: "OS-2026-0144",
        entity_id: "f0000000-0000-4000-8000-000000000004",
      },
      {
        id: "i0000000-0000-4000-8000-000000000003",
        organization_id: ORG_ID,
        actor_id: adminId,
        actor_name: "Lúcia Mendes",
        action: "registrou pagamento PIX",
        entity: "Mensalidade Aurora",
        entity_id: "h0000000-0000-4000-8000-000000000001",
      },
    ],
    { onConflict: "id" },
  );
  console.log("✓ Atividades");

  console.log("\n✅ Seed concluído!");
  console.log(`\nLogin: ${ADMIN_EMAIL}`);
  console.log(`Senha: ${ADMIN_PASSWORD}`);
}

seed().catch((err) => {
  console.error("\n❌ Seed falhou:", err.message ?? err);
  process.exit(1);
});

# HashTAG Segurança Eletrônica

ERP SaaS moderno para empresas de **Segurança Eletrônica** — CFTV, alarmes, controle de acesso, cerca elétrica, interfonia, portões e redes.

Stack: **Next.js 15 · React 19 · TypeScript · Tailwind · shadcn/ui · Supabase · PWA**

## Início rápido

```bash
npm install
cp .env.example .env.local
npm run dev
```

Acesse [http://localhost:3000](http://localhost:3000)

### Demo (sem Supabase)

| Campo | Valor |
|-------|-------|
| E-mail | `admin@hashtag.seg.br` |
| Senha | `demo1234` |

## Módulos

- Dashboard estilo Stripe
- Clientes (timeline, equipamentos, fotos/documentos)
- Equipamentos
- Ordens de Serviço (fluxo completo + checklist + assinatura + PDF)
- Agenda
- Técnicos (status online + mapa)
- Financeiro (receber/pagar/mensalidades)
- Contratos
- Estoque
- Usuários & permissões
- Configurações

## Supabase

1. Configure `.env` (veja `.env.example`)
2. Rode as migrations em `supabase/migrations/`
3. Popule dados e crie o admin:

```bash
npm run seed
```

Login após o seed: `admin@hashtag.seg.br` / `demo1234`

Auth, RLS multi-tenant e queries dos módulos usam o Supabase em tempo real.

## PWA

- Manifest: `public/manifest.webmanifest`
- Service Worker: `public/sw.js`
- Ícones: `public/icons/`
- Tema escuro (#0F172A)
- Nome: **HashTAG Segurança**

## Perfis

Administrador · Supervisor · Financeiro · Atendente · Técnico

## Scripts

- `npm run dev` — desenvolvimento
- `npm run build` — build de produção
- `npm run lint` — ESLint
- `npm run format` — Prettier

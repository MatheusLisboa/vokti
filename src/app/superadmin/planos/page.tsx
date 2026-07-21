"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Building2,
  Check,
  CreditCard,
  Users,
  BriefcaseBusiness,
  FileText,
} from "lucide-react";
import Link from "next/link";
import { PlanBadge } from "@/components/platform/plan-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  PLAN_IDS,
  PLANS,
  formatLimit,
  getPlan,
  normalizePlanId,
  usagePercent,
  type PlanId,
} from "@/lib/plans";
import { cn } from "@/lib/utils";

type Org = {
  id: string;
  name: string;
  slug: string;
  email?: string | null;
  status?: string;
  plan?: string;
  users_count?: number;
  clients_count?: number;
  service_orders_count?: number;
  contracts_count?: number;
  created_at: string;
};

async function fetchOrgs(): Promise<Org[]> {
  const res = await fetch("/api/platform/organizations");
  const json = await res.json();
  if (!res.ok) throw new Error(json.error ?? "Erro");
  return json.organizations ?? [];
}

export default function SuperAdminPlanosPage() {
  const [tab, setTab] = useState("resumo");
  const { data: orgs = [], isLoading } = useQuery({
    queryKey: ["platform-orgs"],
    queryFn: fetchOrgs,
  });

  const summary = useMemo(() => {
    const byPlan = Object.fromEntries(
      PLAN_IDS.map((id) => [
        id,
        {
          orgs: [] as Org[],
          users: 0,
          clients: 0,
          orders: 0,
          contracts: 0,
          ativos: 0,
          suspensos: 0,
        },
      ]),
    ) as Record<
      PlanId,
      {
        orgs: Org[];
        users: number;
        clients: number;
        orders: number;
        contracts: number;
        ativos: number;
        suspensos: number;
      }
    >;

    for (const org of orgs) {
      const id = normalizePlanId(org.plan);
      const bucket = byPlan[id];
      bucket.orgs.push(org);
      bucket.users += org.users_count ?? 0;
      bucket.clients += org.clients_count ?? 0;
      bucket.orders += org.service_orders_count ?? 0;
      bucket.contracts += org.contracts_count ?? 0;
      if (org.status === "suspenso") bucket.suspensos += 1;
      else bucket.ativos += 1;
    }

    return byPlan;
  }, [orgs]);

  const totals = useMemo(
    () => ({
      orgs: orgs.length,
      users: orgs.reduce((s, o) => s + (o.users_count ?? 0), 0),
      clients: orgs.reduce((s, o) => s + (o.clients_count ?? 0), 0),
      orders: orgs.reduce((s, o) => s + (o.service_orders_count ?? 0), 0),
    }),
    [orgs],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">Planos</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Catálogo, distribuição de clientes e uso por tenant
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/superadmin/organizacoes">Gerenciar tenants</Link>
        </Button>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="resumo">Resumo</TabsTrigger>
          <TabsTrigger value="catalogo">Catálogo</TabsTrigger>
          <TabsTrigger value="clientes">Clientes por plano</TabsTrigger>
        </TabsList>

        <TabsContent value="resumo" className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Metric
              title="Tenants"
              value={isLoading ? "—" : String(totals.orgs)}
              icon={Building2}
              loading={isLoading}
            />
            <Metric
              title="Usuários"
              value={isLoading ? "—" : String(totals.users)}
              icon={Users}
              loading={isLoading}
            />
            <Metric
              title="Clientes finais"
              value={isLoading ? "—" : String(totals.clients)}
              icon={BriefcaseBusiness}
              loading={isLoading}
            />
            <Metric
              title="Ordens de serviço"
              value={isLoading ? "—" : String(totals.orders)}
              icon={FileText}
              loading={isLoading}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {PLAN_IDS.map((id) => {
              const plan = PLANS[id];
              const stats = summary[id];
              const share =
                totals.orgs > 0
                  ? Math.round((stats.orgs.length / totals.orgs) * 100)
                  : 0;

              return (
                <Card
                  key={id}
                  className={cn(plan.highlight && "ring-1 ring-primary/40")}
                >
                  <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
                    <div>
                      <CardTitle className="text-base text-foreground">{plan.name}</CardTitle>
                      <p className="mt-1 text-xs text-muted-foreground">{plan.tagline}</p>
                    </div>
                    <PlanBadge plan={id} />
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {isLoading ? (
                      <Skeleton className="h-20 w-full" />
                    ) : (
                      <>
                        <div className="flex items-end justify-between">
                          <div>
                            <p className="text-3xl font-semibold text-foreground">
                              {stats.orgs.length}
                            </p>
                            <p className="text-xs text-muted-foreground">tenants · {share}% da base</p>
                          </div>
                          <p className="text-sm font-medium text-muted-foreground">
                            {plan.priceLabel}
                          </p>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <StatChip label="Ativos" value={stats.ativos} />
                          <StatChip label="Suspensos" value={stats.suspensos} tone="warn" />
                          <StatChip label="Usuários" value={stats.users} />
                          <StatChip label="Clientes" value={stats.clients} />
                        </div>
                        <UsageBar
                          label="Uso médio de usuários"
                          used={
                            stats.orgs.length
                              ? Math.round(stats.users / stats.orgs.length)
                              : 0
                          }
                          limit={plan.limits.users}
                        />
                        <UsageBar
                          label="Uso médio de clientes"
                          used={
                            stats.orgs.length
                              ? Math.round(stats.clients / stats.orgs.length)
                              : 0
                          }
                          limit={plan.limits.clients}
                        />
                      </>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="catalogo" className="mt-4">
          <div className="grid gap-4 lg:grid-cols-3">
            {PLAN_IDS.map((id) => {
              const plan = PLANS[id];
              return (
                <Card
                  key={id}
                  className={cn(plan.highlight && "ring-1 ring-primary/40")}
                >
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-lg text-foreground">{plan.name}</CardTitle>
                      {plan.highlight && (
                        <Badge className="bg-primary text-primary-foreground hover:bg-primary">
                          Mais comum
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">{plan.tagline}</p>
                    <div className="pt-2">
                      <p className="text-2xl font-semibold text-foreground">{plan.priceLabel}</p>
                      <p className="text-xs text-muted-foreground">{plan.priceNote}</p>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                      <LimitCell label="Usuários (assentos)" value={formatLimit(plan.limits.users)} />
                      <LimitCell label="Clientes" value={formatLimit(plan.limits.clients)} />
                      <LimitCell
                        label="Storage"
                        value={formatLimit(plan.limits.storageGb, " GB")}
                      />
                    </div>
                    <p className="text-[11px] leading-relaxed text-muted-foreground">
                      Técnico é um perfil de acesso, não um tipo de cobrança. O admin
                      distribui os assentos entre admin, técnico, financeiro etc.
                    </p>
                    <ul className="space-y-2">
                      {plan.marketing.map((feature) => (
                        <li
                          key={feature}
                          className="flex items-start gap-2 text-sm text-foreground"
                        >
                          <Check className="mt-0.5 size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          {feature}
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="clientes" className="mt-4 space-y-4">
          {isLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : orgs.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                Nenhum tenant para avaliar. Crie organizações e atribua planos.
              </CardContent>
            </Card>
          ) : (
            <Card className="overflow-hidden py-0">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="text-muted-foreground">Tenant</TableHead>
                    <TableHead className="text-muted-foreground">Plano</TableHead>
                    <TableHead className="text-muted-foreground">Status</TableHead>
                    <TableHead className="text-muted-foreground">Usuários</TableHead>
                    <TableHead className="text-muted-foreground">Clientes</TableHead>
                    <TableHead className="text-muted-foreground">OS</TableHead>
                    <TableHead className="text-muted-foreground">Contratos</TableHead>
                    <TableHead className="text-muted-foreground">Avaliação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[...orgs]
                    .sort(
                      (a, b) => (b.clients_count ?? 0) - (a.clients_count ?? 0),
                    )
                    .map((org) => {
                      const plan = getPlan(org.plan);
                      const usersPct = usagePercent(
                        org.users_count ?? 0,
                        plan.limits.users,
                      );
                      const clientsPct = usagePercent(
                        org.clients_count ?? 0,
                        plan.limits.clients,
                      );
                      const evaluation = evaluateTenant(usersPct, clientsPct);

                      return (
                        <TableRow key={org.id}>
                          <TableCell>
                            <p className="font-medium text-foreground">{org.name}</p>
                            <p className="text-xs text-muted-foreground">{org.slug}</p>
                          </TableCell>
                          <TableCell>
                            <PlanBadge plan={org.plan} />
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={
                                org.status === "suspenso"
                                  ? "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300"
                                  : "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                              }
                            >
                              {org.status ?? "ativo"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-foreground">
                            {org.users_count ?? 0}
                            <span className="text-muted-foreground">
                              /{formatLimit(plan.limits.users)}
                            </span>
                          </TableCell>
                          <TableCell className="text-foreground">
                            {org.clients_count ?? 0}
                            <span className="text-muted-foreground">
                              /{formatLimit(plan.limits.clients)}
                            </span>
                          </TableCell>
                          <TableCell className="text-foreground">
                            {org.service_orders_count ?? 0}
                          </TableCell>
                          <TableCell className="text-foreground">
                            {org.contracts_count ?? 0}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={evaluation.className}
                            >
                              {evaluation.label}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                </TableBody>
              </Table>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function evaluateTenant(
  usersPct: number | null,
  clientsPct: number | null,
): { label: string; className: string } {
  const max = Math.max(usersPct ?? 0, clientsPct ?? 0);
  if (usersPct === null && clientsPct === null) {
    return {
      label: "Enterprise",
      className:
        "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200",
    };
  }
  if (max >= 85) {
    return {
      label: "Upgrade sugerido",
      className:
        "border-orange-500/30 bg-orange-500/10 text-orange-800 dark:text-orange-200",
    };
  }
  if (max <= 25) {
    return {
      label: "Subutilizado",
      className:
        "border-border bg-muted/30 text-muted-foreground",
    };
  }
  return {
    label: "Saudável",
    className:
      "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  };
}

function Metric({
  title,
  value,
  icon: Icon,
  loading,
}: {
  title: string;
  value: string;
  icon: typeof CreditCard;
  loading?: boolean;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <Icon className="size-4 text-primary" />
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-8 w-16" />
        ) : (
          <div className="text-2xl font-semibold text-foreground">{value}</div>
        )}
      </CardContent>
    </Card>
  );
}

function StatChip({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: "warn";
}) {
  return (
    <div className="rounded-lg border border-border bg-muted/30 px-2.5 py-2">
      <p className="text-muted-foreground">{label}</p>
      <p
        className={cn(
          "mt-0.5 text-sm font-semibold",
          tone === "warn"
            ? "text-orange-700 dark:text-orange-300"
            : "text-foreground",
        )}
      >
        {value}
      </p>
    </div>
  );
}

function LimitCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-muted/30 px-2.5 py-2">
      <p className="text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-medium text-foreground">{value}</p>
    </div>
  );
}

function UsageBar({
  label,
  used,
  limit,
}: {
  label: string;
  used: number;
  limit: number | null;
}) {
  const pct = usagePercent(used, limit) ?? 0;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[11px] text-muted-foreground">
        <span>{label}</span>
        <span>
          {used}
          {limit === null ? "" : ` / ${limit}`}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className={cn(
            "h-full rounded-full transition-all",
            pct >= 85 ? "bg-orange-500" : pct >= 50 ? "bg-primary" : "bg-emerald-500",
          )}
          style={{ width: `${limit === null ? 12 : pct}%` }}
        />
      </div>
    </div>
  );
}

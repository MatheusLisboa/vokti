"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Building2, CreditCard, ShieldAlert, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { PlanBadge } from "@/components/platform/plan-badge";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PLAN_IDS, PLANS, normalizePlanId } from "@/lib/plans";

type Org = {
  id: string;
  name: string;
  slug: string;
  status?: string;
  plan?: string;
  users_count?: number;
  clients_count?: number;
  created_at: string;
};

async function fetchOrgs(): Promise<Org[]> {
  const res = await fetch("/api/platform/organizations");
  const json = await res.json();
  if (!res.ok) throw new Error(json.error ?? "Erro");
  return json.organizations ?? [];
}

export default function SuperAdminHomePage() {
  const { data: orgs = [], isLoading } = useQuery({
    queryKey: ["platform-orgs"],
    queryFn: fetchOrgs,
  });

  const ativos = orgs.filter((o) => (o.status ?? "ativo") === "ativo").length;
  const suspensos = orgs.filter((o) => o.status === "suspenso").length;
  const users = orgs.reduce((s, o) => s + (o.users_count ?? 0), 0);
  const clients = orgs.reduce((s, o) => s + (o.clients_count ?? 0), 0);

  const planCounts = useMemo(() => {
    const counts = Object.fromEntries(PLAN_IDS.map((id) => [id, 0])) as Record<
      string,
      number
    >;
    for (const org of orgs) {
      counts[normalizePlanId(org.plan)] += 1;
    }
    return counts;
  }, [orgs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">
            Overview
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Visão geral dos tenants VoktiERP
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link href="/superadmin/planos">Ver planos</Link>
          </Button>
          <Button asChild>
            <Link href="/superadmin/organizacoes">Gerenciar organizações</Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          title="Organizações ativas"
          value={isLoading ? "—" : String(ativos)}
          icon={Building2}
          loading={isLoading}
        />
        <Stat
          title="Suspensas"
          value={isLoading ? "—" : String(suspensos)}
          icon={ShieldAlert}
          loading={isLoading}
        />
        <Stat
          title="Usuários (tenants)"
          value={isLoading ? "—" : String(users)}
          icon={Users}
          loading={isLoading}
        />
        <Stat
          title="Clientes finais"
          value={isLoading ? "—" : String(clients)}
          icon={CreditCard}
          loading={isLoading}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {PLAN_IDS.map((id) => (
          <Card key={id}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {PLANS[id].name}
              </CardTitle>
              <PlanBadge plan={id} />
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-8 w-12" />
              ) : (
                <>
                  <div className="text-2xl font-semibold text-foreground">
                    {planCounts[id]}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {PLANS[id].priceLabel}
                  </p>
                </>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Tenants recentes</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {isLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))
          ) : orgs.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma organização ainda.</p>
          ) : (
            orgs.slice(0, 8).map((org) => (
              <div
                key={org.id}
                className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-4 py-3"
              >
                <div>
                  <p className="font-medium text-foreground">{org.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {org.slug} · {org.users_count ?? 0} usuários ·{" "}
                    {org.clients_count ?? 0} clientes
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <PlanBadge plan={org.plan} />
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
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({
  title,
  value,
  icon: Icon,
  loading,
}: {
  title: string;
  value: string;
  icon: typeof Building2;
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

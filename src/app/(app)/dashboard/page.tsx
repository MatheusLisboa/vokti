"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Users,
  Wallet,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getDashboardStats, getServiceOrders } from "@/lib/data";
import { formatCurrency, formatDateTime, formatRelative, getCurrentWeekRange, isWithinRange } from "@/lib/format";
import { canViewAllOrders, hasPermission } from "@/lib/permissions";
import { planHasModule } from "@/lib/plans";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { useAuthStore } from "@/stores";

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const role = user?.role ?? "administrador";
  const isTech = role === "tecnico";
  const isFinance = role === "financeiro";
  const viewAll = canViewAllOrders(role);
  const showFinance =
    hasPermission(role, "financeiro:view") &&
    planHasModule(user?.organization?.plan, "financeiro");

  const { data: stats, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["dashboard-stats", role, user?.id],
    queryFn: () =>
      getDashboardStats(
        isTech
          ? { technicianId: user!.id }
          : isFinance
            ? { financeOnly: true }
            : undefined,
      ),
    enabled: !!user,
  });

  const week = getCurrentWeekRange();
  const techAgendaQ = useQuery({
    queryKey: ["service-orders", user?.id, "dash-week"],
    queryFn: () => getServiceOrders({ technicianId: user!.id }),
    enabled: !!user && isTech,
  });

  const weekOrders = (techAgendaQ.data ?? [])
    .filter((o) => o.scheduled_at && isWithinRange(o.scheduled_at, week.start, week.end))
    .sort((a, b) => +new Date(a.scheduled_at!) - +new Date(b.scheduled_at!))
    .slice(0, 5);

  if (isError) {
    return (
      <EmptyState
        title="Erro ao carregar dashboard"
        description={error instanceof Error ? error.message : "Tente novamente"}
        actionLabel="Recarregar"
        onAction={() => void refetch()}
      />
    );
  }

  if (isTech) {
    return (
      <div>
        <PageHeader
          title={`Olá, ${user?.full_name?.split(" ")[0] ?? "técnico"}`}
          description="Suas OS e agenda da semana"
          actions={
            <Button asChild variant="outline">
              <Link href="/ordens-servico">Ver minhas OS</Link>
            </Button>
          }
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            title="Minhas OS abertas"
            value={stats?.os_abertas ?? "—"}
            icon={ClipboardList}
            loading={isLoading}
          />
          <StatCard
            title="Em andamento"
            value={stats?.os_em_andamento ?? "—"}
            icon={Loader2}
            loading={isLoading}
          />
          <StatCard
            title="Concluídas"
            value={stats?.os_concluidas ?? "—"}
            icon={CheckCircle2}
            loading={isLoading}
          />
        </div>
        <Card className="mt-6 border-border/80 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base font-semibold">Agenda desta semana</CardTitle>
            <Button asChild variant="ghost" size="sm">
              <Link href="/agenda">Abrir agenda</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {techAgendaQ.isLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full rounded-xl" />
              ))
            ) : weekOrders.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhuma visita agendada nesta semana.
              </p>
            ) : (
              weekOrders.map((os) => (
                <Link
                  key={os.id}
                  href={`/ordens-servico/${os.id}`}
                  className="flex items-center justify-between rounded-xl border border-border/60 bg-muted/20 px-3 py-2.5 transition-colors hover:bg-muted/40"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{os.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {os.number} · {formatDateTime(os.scheduled_at!)}
                    </p>
                  </div>
                  <StatusBadge status={os.status} kind="os" />
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isFinance) {
    return (
      <div>
        <PageHeader
          title="Dashboard financeiro"
          description="Receitas, despesas e inadimplência"
          actions={
            <Button asChild>
              <Link href="/financeiro">Abrir financeiro</Link>
            </Button>
          }
        />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <StatCard
            title="Receita mensal"
            value={stats ? formatCurrency(stats.receita_mensal) : "—"}
            icon={Wallet}
            description="Pagamentos do mês"
            loading={isLoading}
          />
          <StatCard
            title="Clientes ativos"
            value={stats?.clientes_ativos ?? "—"}
            icon={Users}
            loading={isLoading}
          />
          <StatCard
            title="Inadimplentes"
            value={stats?.clientes_inadimplentes ?? "—"}
            icon={AlertTriangle}
            description="Requer atenção"
            loading={isLoading}
          />
        </div>
        <Card className="mt-6 border-border/80 shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-semibold">Fluxo mensal</CardTitle>
          </CardHeader>
          <CardContent className="h-[280px]">
            {isLoading || !stats ? (
              <Skeleton className="h-full w-full rounded-xl" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.monthly_revenue}>
                  <defs>
                    <linearGradient id="receita-fin" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2563EB" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#2563EB" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    fontSize={12}
                    tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
                  />
                  <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                  <Area
                    type="monotone"
                    dataKey="receita"
                    stroke="#2563EB"
                    fill="url(#receita-fin)"
                    strokeWidth={2}
                    name="Receita"
                  />
                  <Area
                    type="monotone"
                    dataKey="despesa"
                    stroke="#94A3B8"
                    fill="transparent"
                    strokeWidth={2}
                    name="Despesa"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="Visão geral da operação de segurança eletrônica"
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <StatCard
          title="OS abertas"
          value={stats?.os_abertas ?? "—"}
          icon={ClipboardList}
          description="Aguardando atribuição"
          loading={isLoading}
        />
        <StatCard
          title="Em andamento"
          value={stats?.os_em_andamento ?? "—"}
          icon={Loader2}
          description="Campo + deslocamento"
          loading={isLoading}
        />
        <StatCard
          title="OS concluídas"
          value={stats?.os_concluidas ?? "—"}
          icon={CheckCircle2}
          description="Total concluídas"
          loading={isLoading}
        />
        {showFinance && (
          <StatCard
            title="Receita mensal"
            value={stats ? formatCurrency(stats.receita_mensal) : "—"}
            icon={Wallet}
            description="Pagamentos do mês"
            loading={isLoading}
          />
        )}
        <StatCard
          title="Clientes ativos"
          value={stats?.clientes_ativos ?? "—"}
          icon={Users}
          description="Com status ativo"
          loading={isLoading}
        />
        {showFinance && (
          <StatCard
            title="Inadimplentes"
            value={stats?.clientes_inadimplentes ?? "—"}
            icon={AlertTriangle}
            description="Requer atenção"
            loading={isLoading}
          />
        )}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-5">
        {showFinance && (
          <Card className="border-border/80 shadow-sm lg:col-span-3">
            <CardHeader>
              <CardTitle className="text-base font-semibold">Fluxo mensal</CardTitle>
            </CardHeader>
            <CardContent className="h-[280px]">
              {isLoading || !stats ? (
                <Skeleton className="h-full w-full rounded-xl" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={stats.monthly_revenue}>
                    <defs>
                      <linearGradient id="receita" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#2563EB" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#2563EB" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="despesa" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#94A3B8" stopOpacity={0.3} />
                        <stop offset="100%" stopColor="#94A3B8" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      fontSize={12}
                      tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
                    />
                    <Tooltip
                      formatter={(value) => formatCurrency(Number(value))}
                      contentStyle={{
                        borderRadius: 12,
                        border: "1px solid var(--border)",
                        background: "var(--card)",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="receita"
                      stroke="#2563EB"
                      fill="url(#receita)"
                      strokeWidth={2}
                      name="Receita"
                    />
                    <Area
                      type="monotone"
                      dataKey="despesa"
                      stroke="#94A3B8"
                      fill="url(#despesa)"
                      strokeWidth={2}
                      name="Despesa"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        )}

        <Card
          className={`border-border/80 shadow-sm ${showFinance ? "lg:col-span-2" : "lg:col-span-5"}`}
        >
          <CardHeader>
            <CardTitle className="text-base font-semibold">Últimas atividades</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading || !stats ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full rounded-lg" />
                ))}
              </div>
            ) : stats.recent_activities.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma atividade recente.</p>
            ) : (
              <ul className="space-y-3">
                {stats.recent_activities.map((activity) => (
                  <li
                    key={activity.id}
                    className="flex items-start gap-3 rounded-xl border border-border/60 bg-muted/20 px-3 py-2.5"
                  >
                    <div className="mt-0.5 size-2 shrink-0 rounded-full bg-primary" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">
                        <span className="font-medium">{activity.actor_name}</span>{" "}
                        <span className="text-muted-foreground">{activity.action}</span>{" "}
                        <span className="font-medium">{activity.entity}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {formatRelative(activity.created_at)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {!viewAll && (
        <p className="mt-4 text-xs text-muted-foreground">
          Visão filtrada pelo seu perfil de acesso.
        </p>
      )}
    </div>
  );
}

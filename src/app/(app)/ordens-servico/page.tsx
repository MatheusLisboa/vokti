"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { SearchInput } from "@/components/shared/search-input";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PermissionGate } from "@/components/shared/permission-gate";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getServiceOrders } from "@/lib/data";
import {
  SERVICE_ORDER_PRIORITY_LABELS,
  SERVICE_ORDER_STATUS_LABELS,
} from "@/lib/constants";
import { canViewAllOrders } from "@/lib/permissions";
import type { ServiceOrderStatus } from "@/types";
import { formatDateTime } from "@/lib/format";
import { useAuthStore } from "@/stores";

const priorityStyles: Record<string, string> = {
  baixa: "bg-slate-500/10 text-slate-700 dark:text-slate-300",
  media: "bg-sky-500/10 text-sky-800 dark:text-sky-300",
  alta: "bg-amber-500/10 text-amber-800 dark:text-amber-300",
  urgente: "bg-red-500/10 text-red-700 dark:text-red-300",
};

export default function OrdensServicoPage() {
  const user = useAuthStore((s) => s.user);
  const role = user?.role ?? "administrador";
  const viewAll = canViewAllOrders(role);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>("todos");

  const { data: orders = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ["service-orders", viewAll ? "all" : user?.id],
    queryFn: () =>
      getServiceOrders(viewAll ? undefined : { technicianId: user!.id }),
    enabled: !!user,
  });

  const filtered = useMemo(() => {
    return orders.filter((os) => {
      const q = search.toLowerCase();
      const matches =
        !q ||
        os.number.toLowerCase().includes(q) ||
        os.title.toLowerCase().includes(q) ||
        (os.client?.name.toLowerCase().includes(q) ?? false);
      return matches && (status === "todos" || os.status === status);
    });
  }, [orders, search, status]);

  if (isError) {
    return (
      <EmptyState
        title="Erro ao carregar OS"
        description={error instanceof Error ? error.message : undefined}
        actionLabel="Tentar novamente"
        onAction={() => void refetch()}
      />
    );
  }

  return (
    <div>
      <PageHeader
        title={viewAll ? "Ordens de Serviço" : "Minhas OS"}
        description={
          viewAll
            ? "Fluxo completo: aberta → concluída, com fotos, checklist e assinatura"
            : "Ordens de serviço atribuídas a você"
        }
        actions={
          <PermissionGate permission="os:create">
            <Button asChild>
              <Link href="/ordens-servico/nova">
                <Plus className="size-4" />
                Nova OS
              </Link>
            </Button>
          </PermissionGate>
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Buscar OS, cliente…"
          className="sm:max-w-sm"
        />
        <Select value={status} onValueChange={(v) => setStatus(v ?? "todos")}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos</SelectItem>
            {(Object.keys(SERVICE_ORDER_STATUS_LABELS) as ServiceOrderStatus[]).map(
              (s) => (
                <SelectItem key={s} value={s}>
                  {SERVICE_ORDER_STATUS_LABELS[s]}
                </SelectItem>
              ),
            )}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full rounded-xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Nenhuma OS encontrada"
          description={
            viewAll
              ? "Crie uma nova ordem de serviço."
              : "Quando uma OS for atribuída a você, ela aparecerá aqui."
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Número</TableHead>
                <TableHead>Título</TableHead>
                <TableHead className="hidden md:table-cell">Cliente</TableHead>
                {viewAll && (
                  <TableHead className="hidden lg:table-cell">Técnico</TableHead>
                )}
                <TableHead>Prioridade</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden xl:table-cell">Agendada</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((os) => (
                <TableRow key={os.id}>
                  <TableCell>
                    <Link
                      href={`/ordens-servico/${os.id}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {os.number}
                    </Link>
                  </TableCell>
                  <TableCell className="max-w-[220px] truncate">{os.title}</TableCell>
                  <TableCell className="hidden md:table-cell text-muted-foreground">
                    {os.client?.name}
                  </TableCell>
                  {viewAll && (
                    <TableCell className="hidden lg:table-cell text-muted-foreground">
                      {os.technician?.full_name ?? "—"}
                    </TableCell>
                  )}
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={priorityStyles[os.priority]}
                    >
                      {SERVICE_ORDER_PRIORITY_LABELS[os.priority] ?? os.priority}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={os.status} kind="os" />
                  </TableCell>
                  <TableCell className="hidden xl:table-cell text-muted-foreground">
                    {os.scheduled_at ? formatDateTime(os.scheduled_at) : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

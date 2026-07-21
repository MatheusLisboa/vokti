"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Building2, Plus, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { SearchInput } from "@/components/shared/search-input";
import { EmptyState } from "@/components/shared/empty-state";
import { PermissionGate } from "@/components/shared/permission-gate";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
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
import { deleteClientRecord, getClients } from "@/lib/data";
import { cn } from "@/lib/utils";
import type { Client } from "@/types";
import { getPlan } from "@/lib/plans";
import { PlanLimitBanner } from "@/components/shared/plan-upgrade";
import { useAuthStore } from "@/stores";

const statusStyles = {
  ativo: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  inativo: "bg-slate-500/10 text-slate-600 dark:text-slate-400",
  inadimplente: "bg-red-500/10 text-red-700 dark:text-red-400",
};

export default function ClientesPage() {
  const queryClient = useQueryClient();
  const plan = getPlan(useAuthStore((s) => s.user?.organization?.plan));
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>("todos");
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<Client | null>(null);
  const pageSize = 8;

  const { data: clients = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ["clients"],
    queryFn: getClients,
  });

  const atClientLimit =
    plan.limits.clients !== null && clients.length >= plan.limits.clients;

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteClientRecord(id),
    onSuccess: () => {
      toast.success("Cliente excluído");
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["clients"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const filtered = useMemo(() => {
    return clients.filter((c) => {
      const q = search.toLowerCase();
      const matchesSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.document.includes(q) ||
        c.phone.includes(q) ||
        (c.email?.toLowerCase().includes(q) ?? false);
      const matchesStatus = status === "todos" || c.status === status;
      return matchesSearch && matchesStatus;
    });
  }, [clients, search, status]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const rows = filtered.slice((page - 1) * pageSize, page * pageSize);

  if (isError) {
    return (
      <EmptyState
        title="Erro ao carregar clientes"
        description={error instanceof Error ? error.message : undefined}
        actionLabel="Tentar novamente"
        onAction={() => void refetch()}
      />
    );
  }

  return (
    <div>
      <PageHeader
        title="Clientes"
        description={`Cadastro · ${clients.length}${plan.limits.clients !== null ? ` / ${plan.limits.clients}` : ""} no plano ${plan.name}`}
        actions={
          atClientLimit ? (
            <Button disabled title="Limite de clientes do plano atingido">
              <Plus className="size-4" />
              Novo cliente
            </Button>
          ) : (
            <Button asChild>
              <Link href="/clientes/novo">
                <Plus className="size-4" />
                Novo cliente
              </Link>
            </Button>
          )
        }
      />

      <PlanLimitBanner
        className="mb-4"
        used={clients.length}
        limit={plan.limits.clients}
        label="clientes"
      />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Buscar por nome, documento, telefone…"
          className="sm:max-w-sm"
        />
        <Select
          value={status}
          onValueChange={(v) => {
            setStatus(v ?? "todos");
            setPage(1);
          }}
        >
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os status</SelectItem>
            <SelectItem value="ativo">Ativo</SelectItem>
            <SelectItem value="inativo">Inativo</SelectItem>
            <SelectItem value="inadimplente">Inadimplente</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={UserRound}
          title="Nenhum cliente encontrado"
          description="Ajuste os filtros ou cadastre um novo cliente."
          actionLabel="Novo cliente"
          onAction={() => {
            window.location.href = "/clientes/novo";
          }}
        />
      ) : (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm"
        >
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Cliente</TableHead>
                <TableHead className="hidden md:table-cell">Documento</TableHead>
                <TableHead className="hidden lg:table-cell">Cidade</TableHead>
                <TableHead>Telefone</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((client) => (
                <TableRow key={client.id}>
                  <TableCell>
                    <Link href={`/clientes/${client.id}`} className="flex items-center gap-3">
                      <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Building2 className="size-4" />
                      </div>
                      <div>
                        <p className="font-medium">{client.name}</p>
                        <p className="text-xs text-muted-foreground">{client.email}</p>
                      </div>
                    </Link>
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-muted-foreground">
                    {client.document}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-muted-foreground">
                    {client.address_city}/{client.address_state}
                  </TableCell>
                  <TableCell>{client.phone}</TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={cn("capitalize", statusStyles[client.status])}
                    >
                      {client.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <PermissionGate permission="clientes:delete">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-destructive hover:text-destructive"
                        onClick={(e) => {
                          e.preventDefault();
                          setDeleteTarget(client);
                        }}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </PermissionGate>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="flex items-center justify-between border-t border-border px-4 py-3 text-sm">
            <span className="text-muted-foreground">
              {filtered.length} cliente{filtered.length !== 1 ? "s" : ""}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Anterior
              </Button>
              <span className="text-muted-foreground">
                {page} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Próxima
              </Button>
            </div>
          </div>
        </motion.div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Excluir cliente"
        description={
          deleteTarget
            ? `Remover “${deleteTarget.name}”? Clientes com OS ou contratos ativos não podem ser excluídos.`
            : undefined
        }
        confirmLabel="Excluir"
        destructive
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
      />
    </div>
  );
}

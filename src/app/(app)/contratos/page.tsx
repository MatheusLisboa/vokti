"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, Plus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { PermissionGate } from "@/components/shared/permission-gate";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { createContract, getClients, getContracts } from "@/lib/data";
import { formatCurrency, formatDate } from "@/lib/format";
import { useAuthStore } from "@/stores";
import { cn } from "@/lib/utils";

const statusClass = {
  ativo: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  suspenso: "bg-amber-500/10 text-amber-800 dark:text-amber-300",
  encerrado: "bg-slate-500/10 text-slate-700 dark:text-slate-300",
  rascunho: "bg-sky-500/10 text-sky-800 dark:text-sky-300",
};

export default function ContratosPage() {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const { data: contracts = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ["contracts"],
    queryFn: getContracts,
  });
  const { data: clients = [] } = useQuery({ queryKey: ["clients"], queryFn: getClients });

  const [form, setForm] = useState({
    client_id: "",
    number: "",
    title: "",
    monthly_value: "",
    start_date: "",
    billing_day: "10",
    status: "ativo",
  });

  const createMutation = useMutation({
    mutationFn: () => {
      if (!user) throw new Error("Sessão inválida");
      return createContract({
        organization_id: user.organization_id,
        client_id: form.client_id,
        number: form.number,
        title: form.title,
        monthly_value: Number(form.monthly_value),
        start_date: form.start_date,
        billing_day: Number(form.billing_day),
        status: form.status,
        services: ["Monitoramento", "Manutenção"],
      });
    },
    onSuccess: () => {
      toast.success("Contrato criado");
      setOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["contracts"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (isError) {
    return (
      <EmptyState
        title="Erro ao carregar contratos"
        description={error instanceof Error ? error.message : undefined}
        actionLabel="Tentar novamente"
        onAction={() => void refetch()}
      />
    );
  }

  return (
    <div>
      <PageHeader
        title="Contratos"
        description="Mensalidades, vigência e pacotes de monitoramento"
        actions={
          <PermissionGate permission="contratos:manage">
            <Button onClick={() => setOpen(true)}>
              <Plus className="size-4" />
              Novo contrato
            </Button>
          </PermissionGate>
        }
      />
      {isLoading ? (
        <Skeleton className="h-48 w-full rounded-xl" />
      ) : contracts.length === 0 ? (
        <EmptyState icon={FileText} title="Sem contratos" />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Contrato</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Valor</TableHead>
                <TableHead className="hidden md:table-cell">Início</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {contracts.map((ct) => (
                <TableRow key={ct.id}>
                  <TableCell>
                    <p className="font-medium">{ct.title}</p>
                    <p className="text-xs text-muted-foreground">{ct.number}</p>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {ct.client?.name}
                  </TableCell>
                  <TableCell className="font-medium">
                    {formatCurrency(Number(ct.monthly_value))}/mês
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-muted-foreground">
                    {formatDate(ct.start_date)}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={cn("capitalize", statusClass[ct.status])}
                    >
                      {ct.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Novo contrato</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Select
              value={form.client_id}
              onValueChange={(v) => setForm((f) => ({ ...f, client_id: v ?? "" }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Cliente" />
              </SelectTrigger>
              <SelectContent>
                {clients.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              placeholder="Número (ex: CT-2026-010)"
              value={form.number}
              onChange={(e) => setForm((f) => ({ ...f, number: e.target.value }))}
            />
            <Input
              placeholder="Título"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            />
            <div className="grid grid-cols-2 gap-2">
              <Input
                type="number"
                placeholder="Valor mensal"
                value={form.monthly_value}
                onChange={(e) =>
                  setForm((f) => ({ ...f, monthly_value: e.target.value }))
                }
              />
              <Input
                type="date"
                value={form.start_date}
                onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))}
              />
            </div>
            <Input
              type="number"
              placeholder="Dia do faturamento"
              value={form.billing_day}
              onChange={(e) => setForm((f) => ({ ...f, billing_day: e.target.value }))}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button
              disabled={
                !form.client_id ||
                !form.number ||
                !form.title ||
                !form.monthly_value ||
                !form.start_date ||
                createMutation.isPending
              }
              onClick={() => createMutation.mutate()}
            >
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

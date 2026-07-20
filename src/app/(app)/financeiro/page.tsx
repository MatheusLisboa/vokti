"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowUpRight, Check, Plus, Wallet } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { SearchInput } from "@/components/shared/search-input";
import { EmptyState } from "@/components/shared/empty-state";
import { PermissionGate } from "@/components/shared/permission-gate";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  createFinancial,
  getClients,
  getFinancial,
  markFinancialPaid,
} from "@/lib/data";
import { formatCurrency, formatDate } from "@/lib/format";
import { PAYMENT_METHOD_LABELS } from "@/lib/constants";
import { useAuthStore } from "@/stores";
import type { FinancialTransaction, PaymentMethod } from "@/types";

function FinancialTable({
  rows,
  onPay,
}: {
  rows: FinancialTransaction[];
  onPay?: (id: string) => void;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Descrição</TableHead>
            <TableHead>Vencimento</TableHead>
            <TableHead>Valor</TableHead>
            <TableHead>Método</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="w-12" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((f) => (
            <TableRow key={f.id}>
              <TableCell>
                <p className="font-medium">{f.description}</p>
                <p className="text-xs text-muted-foreground">{f.category}</p>
              </TableCell>
              <TableCell className="text-muted-foreground">
                {formatDate(f.due_date)}
              </TableCell>
              <TableCell className="font-medium">
                {formatCurrency(Number(f.amount))}
              </TableCell>
              <TableCell>
                {f.payment_method ? (
                  <Badge variant="secondary">
                    {PAYMENT_METHOD_LABELS[f.payment_method]}
                  </Badge>
                ) : (
                  "—"
                )}
              </TableCell>
              <TableCell>
                <StatusBadge status={f.status} kind="financial" />
              </TableCell>
              <TableCell>
                {onPay && f.status !== "pago" && f.status !== "cancelado" && (
                  <PermissionGate permission="financeiro:manage">
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      title="Marcar como pago"
                      onClick={() => onPay(f.id)}
                    >
                      <Check className="size-3.5" />
                    </Button>
                  </PermissionGate>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export default function FinanceiroPage() {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [payId, setPayId] = useState<string | null>(null);
  const [payMethod, setPayMethod] = useState<PaymentMethod>("pix");
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);

  const { data: financial = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ["financial"],
    queryFn: getFinancial,
  });
  const { data: clients = [] } = useQuery({ queryKey: ["clients"], queryFn: getClients });

  const [form, setForm] = useState({
    type: "receber" as "receber" | "pagar",
    description: "",
    amount: "",
    due_date: "",
    category: "Geral",
    client_id: "",
  });

  const createMutation = useMutation({
    mutationFn: () => {
      if (!user) throw new Error("Sessão inválida");
      return createFinancial({
        organization_id: user.organization_id,
        type: form.type,
        description: form.description,
        amount: Number(form.amount),
        due_date: form.due_date,
        category: form.category,
        client_id: form.client_id || null,
        status: "pendente",
      });
    },
    onSuccess: () => {
      toast.success("Lançamento criado");
      setOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["financial"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const payMutation = useMutation({
    mutationFn: () => markFinancialPaid(payId!, payMethod),
    onSuccess: () => {
      toast.success("Pagamento registrado");
      setPayId(null);
      void queryClient.invalidateQueries({ queryKey: ["financial"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return financial.filter((f) => !q || f.description.toLowerCase().includes(q));
  }, [financial, search]);

  const receber = filtered.filter((f) => f.type === "receber");
  const pagar = filtered.filter((f) => f.type === "pagar");
  const receita = financial
    .filter((f) => f.type === "receber" && f.status === "pago")
    .reduce((s, f) => s + Number(f.amount), 0);
  const aReceber = financial
    .filter(
      (f) => f.type === "receber" && f.status !== "pago" && f.status !== "cancelado",
    )
    .reduce((s, f) => s + Number(f.amount), 0);
  const aPagar = financial
    .filter((f) => f.type === "pagar" && f.status !== "pago")
    .reduce((s, f) => s + Number(f.amount), 0);

  if (isError) {
    return (
      <EmptyState
        title="Erro ao carregar financeiro"
        description={error instanceof Error ? error.message : undefined}
        actionLabel="Tentar novamente"
        onAction={() => void refetch()}
      />
    );
  }

  return (
    <div>
      <PageHeader
        title="Financeiro"
        description="Fluxo de caixa, mensalidades, PIX, cartão e boletos"
        actions={
          <PermissionGate permission="financeiro:manage">
            <Button onClick={() => setOpen(true)}>
              <Plus className="size-4" />
              Novo lançamento
            </Button>
          </PermissionGate>
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard
          title="Recebido"
          value={formatCurrency(receita)}
          icon={Wallet}
          loading={isLoading}
        />
        <StatCard
          title="A receber"
          value={formatCurrency(aReceber)}
          icon={ArrowDownLeft}
          loading={isLoading}
        />
        <StatCard
          title="A pagar"
          value={formatCurrency(aPagar)}
          icon={ArrowUpRight}
          loading={isLoading}
        />
      </div>
      <SearchInput
        value={search}
        onChange={setSearch}
        className="mb-4 sm:max-w-sm"
        placeholder="Buscar lançamento…"
      />
      {isLoading ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : (
        <Tabs defaultValue="receber">
          <TabsList>
            <TabsTrigger value="receber">Receber</TabsTrigger>
            <TabsTrigger value="pagar">Pagar</TabsTrigger>
            <TabsTrigger value="mensalidades">Mensalidades</TabsTrigger>
          </TabsList>
          <TabsContent value="receber" className="mt-4">
            <FinancialTable rows={receber} onPay={setPayId} />
          </TabsContent>
          <TabsContent value="pagar" className="mt-4">
            <FinancialTable rows={pagar} onPay={setPayId} />
          </TabsContent>
          <TabsContent value="mensalidades" className="mt-4">
            <FinancialTable
              rows={receber.filter((f) => f.category === "Mensalidade")}
              onPay={setPayId}
            />
          </TabsContent>
        </Tabs>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Novo lançamento</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Select
              value={form.type}
              onValueChange={(v) =>
                setForm((f) => ({ ...f, type: (v as typeof f.type) ?? "receber" }))
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="receber">A receber</SelectItem>
                <SelectItem value="pagar">A pagar</SelectItem>
              </SelectContent>
            </Select>
            <Input
              placeholder="Descrição"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
            <div className="grid grid-cols-2 gap-2">
              <Input
                type="number"
                placeholder="Valor"
                value={form.amount}
                onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
              />
              <Input
                type="date"
                value={form.due_date}
                onChange={(e) => setForm((f) => ({ ...f, due_date: e.target.value }))}
              />
            </div>
            <Input
              placeholder="Categoria"
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
            />
            <Select
              value={form.client_id}
              onValueChange={(v) => setForm((f) => ({ ...f, client_id: v ?? "" }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Cliente (opcional)" />
              </SelectTrigger>
              <SelectContent>
                {clients.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button
              disabled={
                !form.description || !form.amount || !form.due_date || createMutation.isPending
              }
              onClick={() => createMutation.mutate()}
            >
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!payId} onOpenChange={(o) => !o && setPayId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Registrar pagamento</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label>Método</Label>
            <Select
              value={payMethod}
              onValueChange={(v) => setPayMethod((v as PaymentMethod) ?? "pix")}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(PAYMENT_METHOD_LABELS).map(([k, v]) => (
                  <SelectItem key={k} value={k}>
                    {v}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPayId(null)}>
              Cancelar
            </Button>
            <Button disabled={payMutation.isPending} onClick={() => payMutation.mutate()}>
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

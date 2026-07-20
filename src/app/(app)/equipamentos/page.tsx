"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Cpu, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { SearchInput } from "@/components/shared/search-input";
import { EmptyState } from "@/components/shared/empty-state";
import { PermissionGate } from "@/components/shared/permission-gate";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { createEquipment, deleteEquipment, getClients, getEquipments } from "@/lib/data";
import { EQUIPMENT_CATEGORY_LABELS } from "@/lib/constants";
import { useAuthStore } from "@/stores";
import type { Equipment, EquipmentCategory } from "@/types";

export default function EquipamentosPage() {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Equipment | null>(null);
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);

  const { data: equipments = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ["equipments"],
    queryFn: getEquipments,
  });
  const { data: clients = [] } = useQuery({ queryKey: ["clients"], queryFn: getClients });

  const [form, setForm] = useState({
    name: "",
    category: "cftv" as EquipmentCategory,
    brand: "",
    model: "",
    client_id: "",
    location: "",
    status: "estoque",
  });

  const createMutation = useMutation({
    mutationFn: () => {
      if (!user) throw new Error("Sessão inválida");
      return createEquipment({
        organization_id: user.organization_id,
        name: form.name,
        category: form.category,
        brand: form.brand || null,
        model: form.model || null,
        client_id: form.client_id || null,
        location: form.location || null,
        status: form.status,
      });
    },
    onSuccess: () => {
      toast.success("Equipamento cadastrado");
      setOpen(false);
      setForm({
        name: "",
        category: "cftv",
        brand: "",
        model: "",
        client_id: "",
        location: "",
        status: "estoque",
      });
      void queryClient.invalidateQueries({ queryKey: ["equipments"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteEquipment(id),
    onSuccess: () => {
      toast.success("Equipamento excluído");
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["equipments"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return equipments.filter(
      (e) =>
        !q ||
        e.name.toLowerCase().includes(q) ||
        e.serial_number?.toLowerCase().includes(q) ||
        e.brand?.toLowerCase().includes(q),
    );
  }, [equipments, search]);

  if (isError) {
    return (
      <EmptyState
        title="Erro ao carregar equipamentos"
        description={error instanceof Error ? error.message : undefined}
        actionLabel="Tentar novamente"
        onAction={() => void refetch()}
      />
    );
  }

  return (
    <div>
      <PageHeader
        title="Equipamentos"
        description="Inventário instalado e em estoque"
        actions={
          <PermissionGate permission="equipamentos:manage">
            <Button onClick={() => setOpen(true)}>
              <Plus className="size-4" /> Novo equipamento
            </Button>
          </PermissionGate>
        }
      />
      <SearchInput
        value={search}
        onChange={setSearch}
        className="mb-4 sm:max-w-sm"
        placeholder="Buscar equipamento…"
      />
      {isLoading ? (
        <Skeleton className="h-48 w-full rounded-xl" />
      ) : filtered.length === 0 ? (
        <EmptyState icon={Cpu} title="Nenhum equipamento" />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Equipamento</TableHead>
                <TableHead>Categoria</TableHead>
                <TableHead className="hidden md:table-cell">Cliente</TableHead>
                <TableHead className="hidden lg:table-cell">Local</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((eq) => (
                <TableRow key={eq.id}>
                  <TableCell>
                    <p className="font-medium">{eq.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {eq.brand} {eq.model}
                    </p>
                  </TableCell>
                  <TableCell>{EQUIPMENT_CATEGORY_LABELS[eq.category]}</TableCell>
                  <TableCell className="hidden md:table-cell text-muted-foreground">
                    {clients.find((c) => c.id === eq.client_id)?.name ?? "—"}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-muted-foreground">
                    {eq.location ?? "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="capitalize">
                      {eq.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <PermissionGate permission="equipamentos:manage">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-destructive hover:text-destructive"
                        onClick={() => setDeleteTarget(eq)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </PermissionGate>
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
            <DialogTitle>Novo equipamento</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label>Nome</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Categoria</Label>
              <Select
                value={form.category}
                onValueChange={(v) =>
                  setForm((f) => ({
                    ...f,
                    category: (v as EquipmentCategory) ?? "cftv",
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(EQUIPMENT_CATEGORY_LABELS).map(([k, v]) => (
                    <SelectItem key={k} value={k}>
                      {v}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Input
                placeholder="Marca"
                value={form.brand}
                onChange={(e) => setForm((f) => ({ ...f, brand: e.target.value }))}
              />
              <Input
                placeholder="Modelo"
                value={form.model}
                onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Cliente (opcional)</Label>
              <Select
                value={form.client_id}
                onValueChange={(v) => setForm((f) => ({ ...f, client_id: v ?? "" }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Em estoque" />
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
            <Input
              placeholder="Local"
              value={form.location}
              onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button
              disabled={!form.name || createMutation.isPending}
              onClick={() => createMutation.mutate()}
            >
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Excluir equipamento"
        description={
          deleteTarget
            ? `Remover “${deleteTarget.name}” do inventário? Esta ação não pode ser desfeita.`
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

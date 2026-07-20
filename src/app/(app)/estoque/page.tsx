"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Package, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { PermissionGate } from "@/components/shared/permission-gate";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  createProduct,
  createStockMovement,
  deleteProduct,
  getProducts,
  getStockMovements,
} from "@/lib/data";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { useAuthStore } from "@/stores";
import { cn } from "@/lib/utils";
import type { Product } from "@/types";

export default function EstoquePage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const [productOpen, setProductOpen] = useState(false);
  const [movOpen, setMovOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [productForm, setProductForm] = useState({
    sku: "",
    name: "",
    category: "consumivel",
    quantity: "0",
    min_quantity: "5",
    unit_cost: "0",
    unit_price: "0",
  });
  const [movForm, setMovForm] = useState({
    product_id: "",
    type: "entrada" as "entrada" | "saida" | "ajuste",
    quantity: "1",
    reason: "",
  });

  const productsQ = useQuery({ queryKey: ["products"], queryFn: getProducts });
  const movementsQ = useQuery({
    queryKey: ["stock-movements"],
    queryFn: getStockMovements,
  });

  const products = productsQ.data ?? [];
  const movements = movementsQ.data ?? [];
  const lowStock = products.filter((p) => Number(p.quantity) <= Number(p.min_quantity));

  const createProductMutation = useMutation({
    mutationFn: () => {
      if (!user) throw new Error("Sessão inválida");
      return createProduct({
        organization_id: user.organization_id,
        sku: productForm.sku,
        name: productForm.name,
        category: productForm.category,
        unit: "un",
        quantity: Number(productForm.quantity),
        min_quantity: Number(productForm.min_quantity),
        unit_cost: Number(productForm.unit_cost),
        unit_price: Number(productForm.unit_price),
      });
    },
    onSuccess: () => {
      toast.success("Produto criado");
      setProductOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const movMutation = useMutation({
    mutationFn: () => {
      if (!user) throw new Error("Sessão inválida");
      return createStockMovement({
        organization_id: user.organization_id,
        product_id: movForm.product_id,
        type: movForm.type,
        quantity: Number(movForm.quantity),
        reason: movForm.reason,
        created_by: user.id,
      });
    },
    onSuccess: () => {
      toast.success("Movimentação registrada");
      setMovOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["products"] });
      void queryClient.invalidateQueries({ queryKey: ["stock-movements"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteProduct(id),
    onSuccess: () => {
      toast.success("Produto excluído");
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["products"] });
      void queryClient.invalidateQueries({ queryKey: ["stock-movements"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (productsQ.isError) {
    return (
      <EmptyState
        title="Erro ao carregar estoque"
        description={
          productsQ.error instanceof Error ? productsQ.error.message : undefined
        }
        actionLabel="Tentar novamente"
        onAction={() => void productsQ.refetch()}
      />
    );
  }

  return (
    <div>
      <PageHeader
        title="Estoque"
        description="Produtos, entradas, saídas e estoque mínimo"
        actions={
          <PermissionGate permission="estoque:manage">
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setMovOpen(true)}>
                Movimentar
              </Button>
              <Button onClick={() => setProductOpen(true)}>
                <Plus className="size-4" />
                Produto
              </Button>
            </div>
          </PermissionGate>
        }
      />
      {lowStock.length > 0 && (
        <div className="mb-4 flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <p>
            <span className="font-medium">{lowStock.length} produto(s)</span> abaixo do
            estoque mínimo.
          </p>
        </div>
      )}
      <Tabs defaultValue="produtos">
        <TabsList>
          <TabsTrigger value="produtos">Produtos</TabsTrigger>
          <TabsTrigger value="movimentacoes">Movimentações</TabsTrigger>
        </TabsList>
        <TabsContent value="produtos" className="mt-4">
          {productsQ.isLoading ? (
            <Skeleton className="h-48 w-full rounded-xl" />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>SKU</TableHead>
                    <TableHead>Produto</TableHead>
                    <TableHead>Qtd</TableHead>
                    <TableHead>Mín.</TableHead>
                    <TableHead className="hidden md:table-cell">Custo</TableHead>
                    <TableHead className="hidden lg:table-cell">Venda</TableHead>
                    <TableHead className="w-12" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {products.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-mono text-xs">{p.sku}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Package className="size-4 text-muted-foreground" />
                          <span className="font-medium">{p.name}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={cn(
                            Number(p.quantity) <= Number(p.min_quantity) &&
                              "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300",
                          )}
                        >
                          {p.quantity} {p.unit}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {p.min_quantity}
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {formatCurrency(Number(p.unit_cost))}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {formatCurrency(Number(p.unit_price))}
                      </TableCell>
                      <TableCell>
                        <PermissionGate permission="estoque:manage">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-destructive hover:text-destructive"
                            onClick={() => setDeleteTarget(p)}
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
        </TabsContent>
        <TabsContent value="movimentacoes" className="mt-4">
          {movementsQ.isLoading ? (
            <Skeleton className="h-48 w-full rounded-xl" />
          ) : movements.length === 0 ? (
            <EmptyState
              title="Sem movimentações"
              description="Entradas e saídas aparecerão aqui."
            />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Data</TableHead>
                    <TableHead>Produto</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Qtd</TableHead>
                    <TableHead>Motivo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {movements.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell className="text-muted-foreground">
                        {formatDateTime(m.created_at)}
                      </TableCell>
                      <TableCell className="font-medium">{m.product?.name}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="capitalize">
                          {m.type}
                        </Badge>
                      </TableCell>
                      <TableCell>{m.quantity}</TableCell>
                      <TableCell className="text-muted-foreground">{m.reason}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={productOpen} onOpenChange={setProductOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Novo produto</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>SKU</Label>
              <Input
                value={productForm.sku}
                onChange={(e) => setProductForm((f) => ({ ...f, sku: e.target.value }))}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Nome</Label>
              <Input
                value={productForm.name}
                onChange={(e) => setProductForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <Input
              type="number"
              placeholder="Qtd inicial"
              value={productForm.quantity}
              onChange={(e) =>
                setProductForm((f) => ({ ...f, quantity: e.target.value }))
              }
            />
            <Input
              type="number"
              placeholder="Estoque mínimo"
              value={productForm.min_quantity}
              onChange={(e) =>
                setProductForm((f) => ({ ...f, min_quantity: e.target.value }))
              }
            />
            <Input
              type="number"
              placeholder="Custo"
              value={productForm.unit_cost}
              onChange={(e) =>
                setProductForm((f) => ({ ...f, unit_cost: e.target.value }))
              }
            />
            <Input
              type="number"
              placeholder="Preço"
              value={productForm.unit_price}
              onChange={(e) =>
                setProductForm((f) => ({ ...f, unit_price: e.target.value }))
              }
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setProductOpen(false)}>
              Cancelar
            </Button>
            <Button
              disabled={!productForm.sku || !productForm.name || createProductMutation.isPending}
              onClick={() => createProductMutation.mutate()}
            >
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={movOpen} onOpenChange={setMovOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Movimentação</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Select
              value={movForm.product_id}
              onValueChange={(v) => setMovForm((f) => ({ ...f, product_id: v ?? "" }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Produto" />
              </SelectTrigger>
              <SelectContent>
                {products.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={movForm.type}
              onValueChange={(v) =>
                setMovForm((f) => ({
                  ...f,
                  type: (v as typeof movForm.type) ?? "entrada",
                }))
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="entrada">Entrada</SelectItem>
                <SelectItem value="saida">Saída</SelectItem>
                <SelectItem value="ajuste">Ajuste (definir qtd)</SelectItem>
              </SelectContent>
            </Select>
            <Input
              type="number"
              placeholder="Quantidade"
              value={movForm.quantity}
              onChange={(e) => setMovForm((f) => ({ ...f, quantity: e.target.value }))}
            />
            <Input
              placeholder="Motivo"
              value={movForm.reason}
              onChange={(e) => setMovForm((f) => ({ ...f, reason: e.target.value }))}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMovOpen(false)}>
              Cancelar
            </Button>
            <Button
              disabled={
                !movForm.product_id || !movForm.reason || movMutation.isPending
              }
              onClick={() => movMutation.mutate()}
            >
              Registrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Excluir produto"
        description={
          deleteTarget
            ? `Remover “${deleteTarget.name}” (${deleteTarget.sku}) do estoque? Movimentações vinculadas também serão removidas.`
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

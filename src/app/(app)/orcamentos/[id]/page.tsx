"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, FileDown, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PermissionGate } from "@/components/shared/permission-gate";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  addQuoteItem,
  deleteQuoteItem,
  getOrganization,
  getProducts,
  getQuote,
  updateQuote,
  updateQuoteStatus,
} from "@/lib/data";
import { generateQuotePdf } from "@/lib/pdf/quote";
import { QUOTE_ITEM_TYPE_LABELS, QUOTE_STATUS_LABELS } from "@/lib/constants";
import type { QuoteItemType, QuoteStatus } from "@/types";
import { formatCurrency, formatDate } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { useAuthStore } from "@/stores";
import { Badge } from "@/components/ui/badge";
import { useMemo } from "react";

export default function OrcamentoDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const canEdit = user ? hasPermission(user.role, "orcamentos:edit") : false;

  const [itemOpen, setItemOpen] = useState(false);
  const [itemType, setItemType] = useState<QuoteItemType>("produto");
  const [description, setDescription] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unitPrice, setUnitPrice] = useState("0");
  const [productId, setProductId] = useState("");
  const [discount, setDiscount] = useState("");
  const [pdfLoading, setPdfLoading] = useState(false);

  const quoteQ = useQuery({
    queryKey: ["quote", id],
    queryFn: () => getQuote(id),
  });
  const productsQ = useQuery({
    queryKey: ["products"],
    queryFn: getProducts,
    enabled: canEdit,
  });

  const quote = quoteQ.data;
  const items = quote?.items ?? [];

  const { productsTotal, laborTotal } = useMemo(() => {
    let productsSum = 0;
    let laborSum = 0;
    for (const item of items) {
      const line = Number(item.quantity) * Number(item.unit_price);
      if (item.item_type === "mao_de_obra") laborSum += line;
      else productsSum += line;
    }
    return { productsTotal: productsSum, laborTotal: laborSum };
  }, [items]);

  const statusMutation = useMutation({
    mutationFn: (status: QuoteStatus) => updateQuoteStatus(id, status),
    onSuccess: (_, status) => {
      toast.success(`Status: ${QUOTE_STATUS_LABELS[status]}`);
      void queryClient.invalidateQueries({ queryKey: ["quote", id] });
      void queryClient.invalidateQueries({ queryKey: ["quotes"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const discountMutation = useMutation({
    mutationFn: (discount_amount: number) => updateQuote(id, { discount_amount }),
    onSuccess: () => {
      toast.success("Desconto atualizado");
      void queryClient.invalidateQueries({ queryKey: ["quote", id] });
      void queryClient.invalidateQueries({ queryKey: ["quotes"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const addItemMutation = useMutation({
    mutationFn: () =>
      addQuoteItem({
        quote_id: id,
        item_type: itemType,
        product_id: itemType === "produto" ? productId || null : null,
        description,
        quantity: Number(quantity),
        unit_price: Number(unitPrice),
      }),
    onSuccess: () => {
      toast.success("Item adicionado");
      setItemOpen(false);
      setItemType("produto");
      setDescription("");
      setQuantity("1");
      setUnitPrice("0");
      setProductId("");
      void queryClient.invalidateQueries({ queryKey: ["quote", id] });
      void queryClient.invalidateQueries({ queryKey: ["quotes"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const removeItemMutation = useMutation({
    mutationFn: (itemId: string) => deleteQuoteItem(itemId),
    onSuccess: () => {
      toast.success("Item removido");
      void queryClient.invalidateQueries({ queryKey: ["quote", id] });
      void queryClient.invalidateQueries({ queryKey: ["quotes"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (quoteQ.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  if (quoteQ.isError || !quote) {
    return (
      <EmptyState
        title="Orçamento não encontrado"
        actionLabel="Voltar"
        onAction={() => {
          window.location.href = "/orcamentos";
        }}
      />
    );
  }

  const products = productsQ.data ?? [];

  return (
    <div>
      <Button variant="ghost" size="sm" asChild className="mb-3 -ml-2">
        <Link href="/orcamentos">
          <ArrowLeft className="size-4" />
          Orçamentos
        </Link>
      </Button>

      <PageHeader
        title={quote.title}
        description={`${quote.number} · ${quote.client?.name}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={pdfLoading}
              onClick={() => {
                void (async () => {
                  if (!user?.organization_id) {
                    toast.error("Organização não encontrada");
                    return;
                  }
                  setPdfLoading(true);
                  try {
                    const org = await getOrganization(user.organization_id);
                    await generateQuotePdf({
                      quote,
                      items,
                      organization: {
                        name: org.name,
                        document: org.document,
                        phone: org.phone,
                        email: org.email,
                        logo_url: org.logo_url,
                      },
                    });
                    toast.success("PDF baixado");
                  } catch (err) {
                    toast.error(
                      err instanceof Error ? err.message : "Falha ao gerar PDF",
                    );
                  } finally {
                    setPdfLoading(false);
                  }
                })();
              }}
            >
              <FileDown className="size-4" />
              {pdfLoading ? "Gerando…" : "PDF"}
            </Button>
            <StatusBadge status={quote.status} kind="orcamento" />
          </div>
        }
      />

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <Card className="border-border/80 shadow-sm lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Itens</CardTitle>
            <PermissionGate permission="orcamentos:edit">
              <Button size="sm" variant="outline" onClick={() => setItemOpen(true)}>
                <Plus className="size-4" />
                Item
              </Button>
            </PermissionGate>
          </CardHeader>
          <CardContent>
            {items.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum item ainda.</p>
            ) : (
              <div className="overflow-hidden rounded-xl border border-border/70">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tipo</TableHead>
                      <TableHead>Descrição</TableHead>
                      <TableHead className="text-right">Qtd</TableHead>
                      <TableHead className="text-right">Unitário</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      {canEdit && <TableHead className="w-10" />}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={
                              item.item_type === "mao_de_obra"
                                ? "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                                : "border-sky-500/30 bg-sky-500/10 text-sky-800 dark:text-sky-300"
                            }
                          >
                            {QUOTE_ITEM_TYPE_LABELS[item.item_type ?? "produto"]}
                          </Badge>
                        </TableCell>
                        <TableCell>{item.description}</TableCell>
                        <TableCell className="text-right">{item.quantity}</TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(Number(item.unit_price))}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatCurrency(
                            Number(item.quantity) * Number(item.unit_price),
                          )}
                        </TableCell>
                        {canEdit && (
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => removeItemMutation.mutate(item.id)}
                              aria-label="Remover"
                            >
                              <Trash2 className="size-4 text-destructive" />
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className="border-border/80 shadow-sm">
            <CardHeader>
              <CardTitle className="text-base">Resumo</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Cliente</p>
                <p className="font-medium">{quote.client?.name}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Validade</p>
                <p className="font-medium">
                  {quote.valid_until ? formatDate(quote.valid_until) : "—"}
                </p>
              </div>
              {quote.notes && (
                <div>
                  <p className="text-xs text-muted-foreground">Observações</p>
                  <p className="text-muted-foreground">{quote.notes}</p>
                </div>
              )}
              <div className="border-t border-border/70 pt-3 space-y-1">
                <div className="flex justify-between text-muted-foreground">
                  <span>Produtos</span>
                  <span>{formatCurrency(productsTotal)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Mão de obra</span>
                  <span>{formatCurrency(laborTotal)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span>{formatCurrency(Number(quote.subtotal))}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Desconto</span>
                  <span>- {formatCurrency(Number(quote.discount_amount))}</span>
                </div>
                <div className="flex justify-between text-base font-semibold">
                  <span>Total</span>
                  <span>{formatCurrency(Number(quote.total))}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {canEdit && (
            <Card className="border-border/80 shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">Gestão</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select
                    value={quote.status}
                    onValueChange={(v) => {
                      if (!v) return;
                      statusMutation.mutate(v as QuoteStatus);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(QUOTE_STATUS_LABELS) as QuoteStatus[]).map(
                        (s) => (
                          <SelectItem key={s} value={s}>
                            {QUOTE_STATUS_LABELS[s]}
                          </SelectItem>
                        ),
                      )}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Desconto (R$)</Label>
                  <div className="flex gap-2">
                    <Input
                      type="number"
                      step="0.01"
                      defaultValue={String(quote.discount_amount)}
                      onChange={(e) => setDiscount(e.target.value)}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        const value = Number(discount || quote.discount_amount);
                        if (Number.isNaN(value) || value < 0) {
                          toast.error("Desconto inválido");
                          return;
                        }
                        discountMutation.mutate(value);
                      }}
                    >
                      Salvar
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <Dialog
        open={itemOpen}
        onOpenChange={(open) => {
          setItemOpen(open);
          if (!open) {
            setItemType("produto");
            setDescription("");
            setQuantity("1");
            setUnitPrice("0");
            setProductId("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adicionar item</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label>Tipo</Label>
              <Select
                value={itemType}
                onValueChange={(v) => {
                  const next = (v as QuoteItemType) ?? "produto";
                  setItemType(next);
                  setProductId("");
                  if (next === "mao_de_obra" && !description) {
                    setDescription("Mão de obra");
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(QUOTE_ITEM_TYPE_LABELS) as QuoteItemType[]).map(
                    (t) => (
                      <SelectItem key={t} value={t}>
                        {QUOTE_ITEM_TYPE_LABELS[t]}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
            </div>
            {itemType === "produto" && (
              <div className="space-y-2">
                <Label>Produto do estoque</Label>
                <Select
                  value={productId}
                  onValueChange={(v) => {
                    const next = v ?? "";
                    setProductId(next);
                    const product = products.find((p) => p.id === next);
                    if (product) {
                      setDescription(product.name);
                      setUnitPrice(String(product.unit_price));
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Opcional" />
                  </SelectTrigger>
                  <SelectContent>
                    {products
                      .filter((p) => p.is_active)
                      .map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-2">
              <Label>Descrição</Label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={
                  itemType === "mao_de_obra"
                    ? "Ex: Instalação e configuração"
                    : "Descrição do item"
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>{itemType === "mao_de_obra" ? "Horas / qtd" : "Qtd"}</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>
                  {itemType === "mao_de_obra" ? "Valor / hora" : "Unitário"}
                </Label>
                <Input
                  type="number"
                  step="0.01"
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(e.target.value)}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setItemOpen(false)}>
              Cancelar
            </Button>
            <Button
              disabled={!description.trim() || addItemMutation.isPending}
              onClick={() => addItemMutation.mutate()}
            >
              Adicionar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

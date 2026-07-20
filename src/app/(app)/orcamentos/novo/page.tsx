"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createQuote,
  getClients,
  getNextQuoteNumber,
  getProducts,
} from "@/lib/data";
import { QUOTE_ITEM_TYPE_LABELS } from "@/lib/constants";
import { formatCurrency } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { useAuthStore } from "@/stores";
import type { QuoteItemType } from "@/types";

const itemSchema = z.object({
  item_type: z.enum(["produto", "mao_de_obra"]),
  product_id: z.string().optional(),
  description: z.string().min(1, "Informe a descrição"),
  quantity: z.number().positive("Qtd inválida"),
  unit_price: z.number().min(0, "Preço inválido"),
});

const schema = z.object({
  title: z.string().min(3, "Mínimo de 3 caracteres"),
  client_id: z.string().min(1, "Selecione o cliente"),
  valid_until: z.string().optional(),
  notes: z.string().optional(),
  discount_amount: z.number().min(0),
  items: z.array(itemSchema).min(1, "Adicione ao menos um item"),
});

type FormData = z.infer<typeof schema>;

export default function NovoOrcamentoPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const canCreate = user ? hasPermission(user.role, "orcamentos:create") : false;

  useEffect(() => {
    if (user && !canCreate) {
      router.replace("/orcamentos");
    }
  }, [user, canCreate, router]);

  const { data: clients = [] } = useQuery({
    queryKey: ["clients"],
    queryFn: getClients,
    enabled: canCreate,
  });
  const { data: products = [] } = useQuery({
    queryKey: ["products"],
    queryFn: getProducts,
    enabled: canCreate,
  });

  const {
    register,
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      discount_amount: 0,
      items: [
        {
          item_type: "produto",
          description: "",
          quantity: 1,
          unit_price: 0,
        },
      ],
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: "items" });
  const items = watch("items");
  const discount = Number(watch("discount_amount") || 0);
  const [productPickers, setProductPickers] = useState<Record<number, string>>({});

  const { productsTotal, laborTotal, subtotal } = useMemo(() => {
    let productsSum = 0;
    let laborSum = 0;
    for (const item of items ?? []) {
      const line = Number(item.quantity || 0) * Number(item.unit_price || 0);
      if (item.item_type === "mao_de_obra") laborSum += line;
      else productsSum += line;
    }
    return {
      productsTotal: productsSum,
      laborTotal: laborSum,
      subtotal: productsSum + laborSum,
    };
  }, [items]);
  const total = Math.max(0, subtotal - discount);

  if (user && !canCreate) {
    return (
      <EmptyState
        title="Sem permissão"
        description="Seu perfil não pode criar orçamentos."
        actionLabel="Voltar"
        onAction={() => router.push("/orcamentos")}
      />
    );
  }

  const applyProduct = (index: number, productId: string) => {
    setProductPickers((prev) => ({ ...prev, [index]: productId }));
    const product = products.find((p) => p.id === productId);
    if (!product) return;
    setValue(`items.${index}.item_type`, "produto");
    setValue(`items.${index}.product_id`, product.id);
    setValue(`items.${index}.description`, product.name);
    setValue(`items.${index}.unit_price`, Number(product.unit_price));
  };

  const onSubmit = async (data: FormData) => {
    if (!user?.organization_id) {
      toast.error("Sessão inválida");
      return;
    }

    try {
      const number = await getNextQuoteNumber(user.organization_id);
      const quote = await createQuote({
        organization_id: user.organization_id,
        number,
        client_id: data.client_id,
        title: data.title,
        valid_until: data.valid_until || null,
        notes: data.notes || null,
        discount_amount: data.discount_amount ?? 0,
        created_by: user.id,
        items: data.items.map((item) => ({
          item_type: item.item_type,
          product_id: item.item_type === "produto" ? item.product_id || null : null,
          description: item.description,
          quantity: item.quantity,
          unit_price: item.unit_price,
        })),
      });

      toast.success("Orçamento criado");
      router.push(`/orcamentos/${quote.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao criar orçamento");
    }
  };

  return (
    <div>
      <PageHeader
        title="Novo orçamento"
        description="Produtos e mão de obra na mesma proposta"
      />

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Card className="max-w-4xl border-border/80 shadow-sm">
          <CardContent className="space-y-4 pt-6">
            <div className="space-y-2">
              <Label>Título</Label>
              <Input
                {...register("title")}
                placeholder="Ex: Instalação CFTV — Residência"
              />
              {errors.title && (
                <p className="text-xs text-destructive">{errors.title.message}</p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Cliente</Label>
                <Select onValueChange={(v) => setValue("client_id", v ?? "")}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {clients.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.client_id && (
                  <p className="text-xs text-destructive">{errors.client_id.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label>Validade</Label>
                <Input type="date" {...register("valid_until")} />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Observações</Label>
              <Textarea
                rows={3}
                {...register("notes")}
                placeholder="Condições de pagamento, prazo de execução…"
              />
            </div>
          </CardContent>
        </Card>

        <Card className="max-w-4xl border-border/80 shadow-sm">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <CardTitle className="text-base">Itens</CardTitle>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  append({
                    item_type: "produto",
                    description: "",
                    quantity: 1,
                    unit_price: 0,
                  })
                }
              >
                <Plus className="size-4" />
                Produto
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  append({
                    item_type: "mao_de_obra",
                    description: "Mão de obra",
                    quantity: 1,
                    unit_price: 0,
                  })
                }
              >
                <Plus className="size-4" />
                Mão de obra
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {fields.map((field, index) => {
              const itemType = (items?.[index]?.item_type ?? "produto") as QuoteItemType;
              const isLabor = itemType === "mao_de_obra";
              return (
                <div
                  key={field.id}
                  className="grid gap-3 rounded-xl border border-border/70 p-3 sm:grid-cols-12"
                >
                  <div className="space-y-2 sm:col-span-4">
                    <Label>Tipo</Label>
                    <Select
                      value={itemType}
                      onValueChange={(v) => {
                        const next = (v as QuoteItemType) ?? "produto";
                        setValue(`items.${index}.item_type`, next);
                        if (next === "mao_de_obra") {
                          setValue(`items.${index}.product_id`, undefined);
                          setProductPickers((prev) => {
                            const copy = { ...prev };
                            delete copy[index];
                            return copy;
                          });
                          if (!watch(`items.${index}.description`)) {
                            setValue(`items.${index}.description`, "Mão de obra");
                          }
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

                  {!isLabor && (
                    <div className="space-y-2 sm:col-span-8">
                      <Label>Produto do estoque (opcional)</Label>
                      <Select
                        value={productPickers[index] || ""}
                        onValueChange={(v) => v && applyProduct(index, v)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Selecionar produto…" />
                        </SelectTrigger>
                        <SelectContent>
                          {products
                            .filter((p) => p.is_active)
                            .map((p) => (
                              <SelectItem key={p.id} value={p.id}>
                                {p.name} · {formatCurrency(Number(p.unit_price))}
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <div className={`space-y-2 ${isLabor ? "sm:col-span-8" : "sm:col-span-6"}`}>
                    <Label>Descrição</Label>
                    <Input
                      {...register(`items.${index}.description`)}
                      placeholder={
                        isLabor
                          ? "Ex: Instalação e configuração"
                          : "Descrição do item"
                      }
                    />
                    {errors.items?.[index]?.description && (
                      <p className="text-xs text-destructive">
                        {errors.items[index]?.description?.message}
                      </p>
                    )}
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label>{isLabor ? "Horas / qtd" : "Qtd"}</Label>
                    <Input
                      type="number"
                      step="0.01"
                      {...register(`items.${index}.quantity`, { valueAsNumber: true })}
                    />
                  </div>
                  <div className="space-y-2 sm:col-span-3">
                    <Label>{isLabor ? "Valor / hora" : "Unitário"}</Label>
                    <Input
                      type="number"
                      step="0.01"
                      {...register(`items.${index}.unit_price`, { valueAsNumber: true })}
                    />
                  </div>
                  <div className="flex items-end sm:col-span-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={fields.length === 1}
                      onClick={() => remove(index)}
                      aria-label="Remover item"
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              );
            })}
            {errors.items && typeof errors.items.message === "string" && (
              <p className="text-xs text-destructive">{errors.items.message}</p>
            )}

            <div className="grid gap-4 border-t border-border/70 pt-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label>Desconto (R$)</Label>
                <Input
                  type="number"
                  step="0.01"
                  {...register("discount_amount", { valueAsNumber: true })}
                />
              </div>
              <div className="rounded-xl bg-muted/40 p-3 sm:col-span-2">
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>Produtos</span>
                  <span>{formatCurrency(productsTotal)}</span>
                </div>
                <div className="mt-1 flex justify-between text-sm text-muted-foreground">
                  <span>Mão de obra</span>
                  <span>{formatCurrency(laborTotal)}</span>
                </div>
                <div className="mt-1 flex justify-between text-sm text-muted-foreground">
                  <span>Subtotal</span>
                  <span>{formatCurrency(subtotal)}</span>
                </div>
                <div className="mt-1 flex justify-between text-sm text-muted-foreground">
                  <span>Desconto</span>
                  <span>- {formatCurrency(discount)}</span>
                </div>
                <div className="mt-2 flex justify-between text-base font-semibold">
                  <span>Total</span>
                  <span>{formatCurrency(total)}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-2">
          <Button type="submit" disabled={isSubmitting}>
            Criar orçamento
          </Button>
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancelar
          </Button>
        </div>
      </form>
    </div>
  );
}

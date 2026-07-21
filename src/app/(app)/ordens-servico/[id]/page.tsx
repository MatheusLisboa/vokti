"use client";

import { use, useRef, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Camera,
  CheckSquare,
  FileDown,
  Package,
  PenLine,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { SignaturePadField } from "@/components/shared/signature-pad";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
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
  addOsMaterial,
  addOsPhoto,
  ensureOsChecklist,
  getOrganization,
  getOsMaterials,
  getOsPhotos,
  getProducts,
  getServiceOrder,
  saveOsSignature,
  toggleChecklistItem,
  updateServiceOrderStatus,
} from "@/lib/data";
import { generateServiceOrderPdf } from "@/lib/pdf/service-order";
import { uploadFile, getSignedUrl } from "@/lib/storage";
import {
  SERVICE_ORDER_PRIORITY_LABELS,
  SERVICE_ORDER_STATUS_LABELS,
} from "@/lib/constants";
import type { ServiceOrderStatus } from "@/types";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { useAuthStore } from "@/stores";
import { PlanFeatureGate } from "@/components/shared/permission-gate";
import { PlanUpgradeCallout } from "@/components/shared/plan-upgrade";
import { planHasFeature } from "@/lib/plans";

export default function OrdemServicoDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const fileRef = useRef<HTMLInputElement>(null);
  const [materialOpen, setMaterialOpen] = useState(false);
  const [materialName, setMaterialName] = useState("");
  const [materialQty, setMaterialQty] = useState("1");
  const [materialCost, setMaterialCost] = useState("0");
  const [productId, setProductId] = useState<string>("");
  const [pdfLoading, setPdfLoading] = useState(false);

  const osQ = useQuery({
    queryKey: ["service-order", id],
    queryFn: () => getServiceOrder(id),
  });

  const role = user?.role ?? "administrador";
  const isOwner = osQ.data?.technician_id === user?.id;
  const blocked = !!osQ.data && role === "tecnico" && !isOwner;
  const checklistQ = useQuery({
    queryKey: ["os-checklist", id],
    queryFn: () => ensureOsChecklist(id),
  });
  const materialsQ = useQuery({
    queryKey: ["os-materials", id],
    queryFn: () => getOsMaterials(id),
  });
  const photosQ = useQuery({
    queryKey: ["os-photos", id],
    queryFn: () => getOsPhotos(id),
  });
  const productsQ = useQuery({ queryKey: ["products"], queryFn: getProducts });

  const statusMutation = useMutation({
    mutationFn: (status: ServiceOrderStatus) => updateServiceOrderStatus(id, status),
    onSuccess: (_, status) => {
      toast.success(`Status: ${SERVICE_ORDER_STATUS_LABELS[status]}`);
      void queryClient.invalidateQueries({ queryKey: ["service-order", id] });
      void queryClient.invalidateQueries({ queryKey: ["service-orders"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const checklistMutation = useMutation({
    mutationFn: ({ itemId, checked }: { itemId: string; checked: boolean }) =>
      toggleChecklistItem(itemId, checked),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: ["os-checklist", id] }),
  });

  const materialMutation = useMutation({
    mutationFn: () =>
      addOsMaterial({
        service_order_id: id,
        product_id: productId || null,
        name: materialName,
        quantity: Number(materialQty),
        unit_cost: Number(materialCost),
      }),
    onSuccess: () => {
      toast.success("Material adicionado");
      setMaterialOpen(false);
      setMaterialName("");
      setMaterialQty("1");
      setMaterialCost("0");
      setProductId("");
      void queryClient.invalidateQueries({ queryKey: ["os-materials", id] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const photoMutation = useMutation({
    mutationFn: async (file: File) => {
      if (!user) throw new Error("Sessão inválida");
      const path = `os/${id}/${Date.now()}-${file.name}`;
      const storagePath = await uploadFile({
        bucket: "os-photos",
        organizationId: user.organization_id,
        path,
        file,
      });
      await addOsPhoto({
        organization_id: user.organization_id,
        service_order_id: id,
        storage_path: storagePath,
        created_by: user.id,
      });
    },
    onSuccess: () => {
      toast.success("Foto enviada");
      void queryClient.invalidateQueries({ queryKey: ["os-photos", id] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const signatureMutation = useMutation({
    mutationFn: async (dataUrl: string) => {
      if (!user) throw new Error("Sessão inválida");
      const blob = await (await fetch(dataUrl)).blob();
      const path = `os/${id}/signature.png`;
      const storagePath = await uploadFile({
        bucket: "signatures",
        organizationId: user.organization_id,
        path,
        file: blob,
        contentType: "image/png",
      });
      await saveOsSignature(id, storagePath);
    },
    onSuccess: () => {
      toast.success("Assinatura salva");
      void queryClient.invalidateQueries({ queryKey: ["service-order", id] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const os = osQ.data;
  const checklist = checklistQ.data ?? [];
  const materials = materialsQ.data ?? [];
  const photos = photosQ.data ?? [];

  if (osQ.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  if (osQ.isError || !os) {
    return (
      <EmptyState
        title="OS não encontrada"
        actionLabel="Voltar"
        onAction={() => {
          window.location.href = "/ordens-servico";
        }}
      />
    );
  }

  if (blocked) {
    return (
      <EmptyState
        title="Acesso restrito"
        description="Técnicos só podem abrir as OS atribuídas a eles."
        actionLabel="Minhas OS"
        onAction={() => {
          window.location.href = "/ordens-servico";
        }}
      />
    );
  }

  return (
    <div>
      <Button variant="ghost" size="sm" asChild className="mb-3 -ml-2">
        <Link href="/ordens-servico">
          <ArrowLeft className="size-4" />
          Ordens de Serviço
        </Link>
      </Button>

      <PageHeader
        title={os.title}
        description={`${os.number} · ${os.client?.name}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <PlanFeatureGate
              feature="os_pdf"
              fallback={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    toast.error("PDF de OS disponível a partir do plano Pro")
                  }
                >
                  <FileDown className="size-4" />
                  PDF
                </Button>
              }
            >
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
                      await generateServiceOrderPdf({
                        order: os,
                        checklist,
                        materials,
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
            </PlanFeatureGate>
            <StatusBadge status={os.status} kind="os" />
          </div>
        }
      />

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <Card className="border-border/80 shadow-sm lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Detalhes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <p className="text-muted-foreground">{os.description ?? "Sem descrição"}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-xs text-muted-foreground">Endereço</p>
                <p className="font-medium">{os.address}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Técnico</p>
                <p className="font-medium">{os.technician?.full_name ?? "Não atribuído"}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Agendada</p>
                <p className="font-medium">
                  {os.scheduled_at ? formatDateTime(os.scheduled_at) : "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Prioridade</p>
                <Badge variant="outline" className="mt-1">
                  {SERVICE_ORDER_PRIORITY_LABELS[os.priority] ?? os.priority}
                </Badge>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Atualizar status</p>
              <Select
                value={os.status}
                onValueChange={(v) => {
                  if (!v) return;
                  statusMutation.mutate(v as ServiceOrderStatus);
                }}
              >
                <SelectTrigger className="w-full max-w-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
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
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CheckSquare className="size-4" />
              Checklist
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {checklist.map((item) => (
              <label key={item.id} className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={item.checked}
                  onCheckedChange={(checked) =>
                    checklistMutation.mutate({
                      itemId: item.id,
                      checked: checked === true,
                    })
                  }
                />
                <span className={item.checked ? "text-muted-foreground line-through" : ""}>
                  {item.label}
                </span>
              </label>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-border/80 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <Camera className="size-4" />
              Fotos
            </CardTitle>
            <PlanFeatureGate feature="os_photos">
              <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()}>
                <Plus className="size-4" />
                Adicionar
              </Button>
            </PlanFeatureGate>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!planHasFeature(user?.organization?.plan, "os_photos")) {
                  toast.error("Fotos de OS disponíveis a partir do plano Pro");
                  e.target.value = "";
                  return;
                }
                if (file) photoMutation.mutate(file);
                e.target.value = "";
              }}
            />
          </CardHeader>
          <CardContent>
            {!planHasFeature(user?.organization?.plan, "os_photos") ? (
              <PlanUpgradeCallout feature="os_photos" />
            ) : photos.length === 0 ? (
              <EmptyState title="Nenhuma foto" className="py-8" />
            ) : (
              <PhotoGrid photos={photos} />
            )}
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <Package className="size-4" />
              Materiais
            </CardTitle>
            <Button size="sm" variant="outline" onClick={() => setMaterialOpen(true)}>
              <Plus className="size-4" />
              Adicionar
            </Button>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {materials.length === 0 ? (
              <p className="text-muted-foreground">Nenhum material.</p>
            ) : (
              materials.map((m) => (
                <div
                  key={m.id}
                  className="flex justify-between rounded-lg bg-muted/40 px-3 py-2"
                >
                  <span>
                    {m.name} × {m.quantity}
                  </span>
                  <span className="text-muted-foreground">
                    {formatCurrency(Number(m.unit_cost) * Number(m.quantity))}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <PenLine className="size-4" />
              Assinatura
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!planHasFeature(user?.organization?.plan, "os_signature") ? (
              <PlanUpgradeCallout feature="os_signature" />
            ) : os.signature_url ? (
              <SignaturePreview path={os.signature_url} />
            ) : (
              <SignaturePadField
                disabled={signatureMutation.isPending}
                onSave={(dataUrl) => signatureMutation.mutate(dataUrl)}
              />
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={materialOpen} onOpenChange={setMaterialOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adicionar material</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Select
              value={productId}
              onValueChange={(v) => {
                const idSel = v ?? "";
                setProductId(idSel);
                const p = productsQ.data?.find((x) => x.id === idSel);
                if (p) {
                  setMaterialName(p.name);
                  setMaterialCost(String(p.unit_cost));
                }
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Produto do estoque (opcional)" />
              </SelectTrigger>
              <SelectContent>
                {(productsQ.data ?? []).map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              placeholder="Nome"
              value={materialName}
              onChange={(e) => setMaterialName(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-2">
              <Input
                type="number"
                placeholder="Qtd"
                value={materialQty}
                onChange={(e) => setMaterialQty(e.target.value)}
              />
              <Input
                type="number"
                placeholder="Custo unit."
                value={materialCost}
                onChange={(e) => setMaterialCost(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMaterialOpen(false)}>
              Cancelar
            </Button>
            <Button
              disabled={!materialName || materialMutation.isPending}
              onClick={() => materialMutation.mutate()}
            >
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PhotoGrid({ photos }: { photos: { id: string; storage_path: string }[] }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {photos.map((p) => (
        <PhotoThumb key={p.id} path={p.storage_path} />
      ))}
    </div>
  );
}

function PhotoThumb({ path }: { path: string }) {
  const { data: url } = useQuery({
    queryKey: ["signed-url", "os-photos", path],
    queryFn: () => getSignedUrl("os-photos", path),
  });
  if (!url) return <Skeleton className="aspect-square rounded-lg" />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" className="aspect-square rounded-lg object-cover" />
  );
}

function SignaturePreview({ path }: { path: string }) {
  const { data: url } = useQuery({
    queryKey: ["signed-url", "signatures", path],
    queryFn: () => getSignedUrl("signatures", path),
  });
  return (
    <div className="flex h-28 items-center justify-center rounded-xl border border-dashed border-border bg-muted/30">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="Assinatura" className="max-h-24" />
      ) : (
        <span className="text-sm text-muted-foreground">Assinatura coletada</span>
      )}
    </div>
  );
}

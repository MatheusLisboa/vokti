"use client";

import { use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Camera,
  FileText,
  HardDrive,
  MapPin,
  Pencil,
  Phone,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { useRef, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PermissionGate } from "@/components/shared/permission-gate";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  addClientFile,
  addClientTimelineEvent,
  deleteClientRecord,
  getClient,
  getClientFiles,
  getClientTimeline,
  getEquipmentsByClient,
  getServiceOrders,
  updateClientRecord,
} from "@/lib/data";
import { uploadFile, getSignedUrl } from "@/lib/storage";
import { formatDate, formatRelative } from "@/lib/format";
import { EQUIPMENT_CATEGORY_LABELS } from "@/lib/constants";
import { StatusBadge } from "@/components/shared/status-badge";
import { useAuthStore } from "@/stores";
import { cn } from "@/lib/utils";
import type { Client } from "@/types";

export default function ClienteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const fileRef = useRef<HTMLInputElement>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [fileType, setFileType] = useState<"photo" | "document">("photo");

  const clientQ = useQuery({ queryKey: ["client", id], queryFn: () => getClient(id) });
  const equipQ = useQuery({
    queryKey: ["equipments", id],
    queryFn: () => getEquipmentsByClient(id),
  });
  const ordersQ = useQuery({ queryKey: ["service-orders"], queryFn: () => getServiceOrders() });
  const timelineQ = useQuery({
    queryKey: ["client-timeline", id],
    queryFn: () => getClientTimeline(id),
  });
  const filesQ = useQuery({
    queryKey: ["client-files", id],
    queryFn: () => getClientFiles(id),
  });

  const client = clientQ.data;
  const equipments = equipQ.data ?? [];
  const orders = (ordersQ.data ?? []).filter((o) => o.client_id === id);
  const timelineDb = timelineQ.data ?? [];
  const files = filesQ.data ?? [];

  const timeline = [
    ...timelineDb.map((t) => ({
      id: t.id as string,
      type: t.type as string,
      title: t.title as string,
      description: (t.description as string) ?? "",
      at: t.created_at as string,
    })),
    ...orders.map((o) => ({
      id: o.id,
      type: "os",
      title: o.title,
      description: o.number,
      at: o.created_at,
    })),
  ].sort((a, b) => +new Date(b.at) - +new Date(a.at));

  const deleteMutation = useMutation({
    mutationFn: () => deleteClientRecord(id),
    onSuccess: () => {
      toast.success("Cliente removido");
      router.push("/clientes");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      if (!user || !client) throw new Error("Sessão inválida");
      const path = `clients/${id}/${Date.now()}-${file.name}`;
      const storagePath = await uploadFile({
        bucket: "client-files",
        organizationId: user.organization_id,
        path,
        file,
      });
      await addClientFile({
        organization_id: user.organization_id,
        client_id: id,
        name: file.name,
        file_type: fileType,
        storage_path: storagePath,
        mime_type: file.type,
        size_bytes: file.size,
        created_by: user.id,
      });
      await addClientTimelineEvent({
        organization_id: user.organization_id,
        client_id: id,
        type: fileType === "photo" ? "foto" : "documento",
        title: fileType === "photo" ? "Foto adicionada" : "Documento anexado",
        description: file.name,
        created_by: user.id,
      });
    },
    onSuccess: () => {
      toast.success("Arquivo enviado");
      void queryClient.invalidateQueries({ queryKey: ["client-files", id] });
      void queryClient.invalidateQueries({ queryKey: ["client-timeline", id] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (clientQ.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 w-full rounded-xl" />
      </div>
    );
  }

  if (!client) {
    return (
      <EmptyState
        title="Cliente não encontrado"
        actionLabel="Voltar"
        onAction={() => {
          window.location.href = "/clientes";
        }}
      />
    );
  }

  return (
    <div>
      <Button variant="ghost" size="sm" asChild className="mb-3 -ml-2">
        <Link href="/clientes">
          <ArrowLeft className="size-4" />
          Clientes
        </Link>
      </Button>

      <PageHeader
        title={client.name}
        description={`${client.document} · ${client.address_city}/${client.address_state}`}
        actions={
          <div className="flex gap-2">
            <PermissionGate permission="clientes:edit">
              <Button variant="outline" onClick={() => setEditOpen(true)}>
                <Pencil className="size-4" />
                Editar
              </Button>
            </PermissionGate>
            <PermissionGate permission="clientes:delete">
              <Button variant="destructive" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="size-4" />
                Excluir
              </Button>
            </PermissionGate>
            <Button variant="outline" asChild>
              <Link href={`/ordens-servico/nova?cliente=${client.id}`}>Nova OS</Link>
            </Button>
          </div>
        }
      />

      <div className="mb-6 flex flex-wrap gap-2">
        <Badge variant="outline" className="capitalize">
          {client.status}
        </Badge>
        <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
          <Phone className="size-3.5" />
          {client.phone}
        </span>
        <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
          <MapPin className="size-3.5" />
          {client.address_street}, {client.address_number}
        </span>
      </div>

      <Tabs defaultValue="timeline">
        <TabsList>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
          <TabsTrigger value="equipamentos">Equipamentos</TabsTrigger>
          <TabsTrigger value="historico">Histórico OS</TabsTrigger>
          <TabsTrigger value="arquivos">Fotos & Documentos</TabsTrigger>
        </TabsList>

        <TabsContent value="timeline" className="mt-4">
          <Card className="border-border/80 shadow-sm">
            <CardContent className="pt-6">
              {timeline.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sem eventos.</p>
              ) : (
                <ol className="relative space-y-6 border-l border-border pl-6">
                  {timeline.map((item) => (
                    <li key={item.id} className="relative">
                      <span
                        className={cn(
                          "absolute -left-[29px] flex size-4 items-center justify-center rounded-full border-2 border-background",
                          item.type === "os" ? "bg-primary" : "bg-muted-foreground",
                        )}
                      />
                      <p className="font-medium">{item.title}</p>
                      <p className="text-sm text-muted-foreground">{item.description}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatRelative(item.at)}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="equipamentos" className="mt-4">
          {equipments.length === 0 ? (
            <EmptyState icon={HardDrive} title="Sem equipamentos instalados" />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {equipments.map((eq) => (
                <Card key={eq.id} className="border-border/80 shadow-sm">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-semibold">{eq.name}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-1 text-sm text-muted-foreground">
                    <p>{EQUIPMENT_CATEGORY_LABELS[eq.category]}</p>
                    <p>
                      {eq.brand} {eq.model}
                    </p>
                    <p>{eq.location}</p>
                    {eq.installed_at && <p>Instalado em {formatDate(eq.installed_at)}</p>}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="historico" className="mt-4 space-y-2">
          {orders.map((os) => (
            <Link
              key={os.id}
              href={`/ordens-servico/${os.id}`}
              className="flex items-center justify-between rounded-xl border border-border/80 bg-card px-4 py-3 shadow-sm transition hover:bg-muted/40"
            >
              <div>
                <p className="font-medium">{os.title}</p>
                <p className="text-xs text-muted-foreground">{os.number}</p>
              </div>
              <StatusBadge status={os.status} kind="os" />
            </Link>
          ))}
        </TabsContent>

        <TabsContent value="arquivos" className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-2">
            <Select
              value={fileType}
              onValueChange={(v) => setFileType((v as "photo" | "document") ?? "photo")}
            >
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="photo">Foto</SelectItem>
                <SelectItem value="document">Documento</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={() => fileRef.current?.click()}>
              <Upload className="size-4" />
              Enviar arquivo
            </Button>
            <input
              ref={fileRef}
              type="file"
              className="hidden"
              accept={fileType === "photo" ? "image/*" : "image/*,application/pdf"}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) uploadMutation.mutate(file);
                e.target.value = "";
              }}
            />
          </div>
          {files.length === 0 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <EmptyState icon={Camera} title="Fotos" className="py-10" />
              <EmptyState icon={FileText} title="Documentos" className="py-10" />
            </div>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {files.map((f) => (
                <ClientFileCard
                  key={f.id as string}
                  name={f.name as string}
                  path={f.storage_path as string}
                  type={f.file_type as string}
                />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <EditClientDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        client={client}
        onSaved={() => {
          void queryClient.invalidateQueries({ queryKey: ["client", id] });
          void queryClient.invalidateQueries({ queryKey: ["clients"] });
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Excluir cliente?"
        description="Esta ação não pode ser desfeita. OS vinculadas podem impedir a exclusão."
        confirmLabel="Excluir"
        destructive
        loading={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate()}
      />
    </div>
  );
}

function ClientFileCard({
  name,
  path,
  type,
}: {
  name: string;
  path: string;
  type: string;
}) {
  const { data: url } = useQuery({
    queryKey: ["signed-url", "client-files", path],
    queryFn: () => getSignedUrl("client-files", path),
  });
  return (
    <a
      href={url ?? "#"}
      target="_blank"
      rel="noreferrer"
      className="flex items-center gap-3 rounded-xl border border-border/80 bg-card px-3 py-2 text-sm hover:bg-muted/40"
    >
      {type === "photo" ? (
        <Camera className="size-4 text-primary" />
      ) : (
        <FileText className="size-4 text-primary" />
      )}
      <span className="truncate font-medium">{name}</span>
    </a>
  );
}

function EditClientDialog({
  open,
  onOpenChange,
  client,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  client: Client;
  onSaved: () => void;
}) {
  const [form, setForm] = useState({
    name: client.name,
    phone: client.phone,
    email: client.email ?? "",
    status: client.status,
    notes: client.notes ?? "",
  });

  const mutation = useMutation({
    mutationFn: () =>
      updateClientRecord(client.id, {
        name: form.name,
        phone: form.phone,
        email: form.email || null,
        status: form.status,
        notes: form.notes || null,
      }),
    onSuccess: () => {
      toast.success("Cliente atualizado");
      onOpenChange(false);
      onSaved();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar cliente</DialogTitle>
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
            <Label>Telefone</Label>
            <Input
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label>E-mail</Label>
            <Input
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
          </div>
          <div className="space-y-2">
            <Label>Status</Label>
            <Select
              value={form.status}
              onValueChange={(v) =>
                setForm((f) => ({
                  ...f,
                  status: (v as Client["status"]) ?? f.status,
                }))
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ativo">Ativo</SelectItem>
                <SelectItem value="inativo">Inativo</SelectItem>
                <SelectItem value="inadimplente">Inadimplente</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={mutation.isPending} onClick={() => mutation.mutate()}>
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

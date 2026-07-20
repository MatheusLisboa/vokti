"use client";

import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Plus, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PlanBadge } from "@/components/platform/plan-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import { getPlan, PLAN_DURATION_DAYS, PLAN_IDS, type PlanId } from "@/lib/plans";
import { daysUntilExpiry } from "@/lib/org-subscription";
import { formatDate } from "@/lib/format";

type Org = {
  id: string;
  name: string;
  slug: string;
  email?: string | null;
  logo_url?: string | null;
  status?: string;
  plan?: string;
  plan_started_at?: string | null;
  plan_expires_at?: string | null;
  users_count?: number;
  clients_count?: number;
  service_orders_count?: number;
  created_at: string;
};

function statusBadgeClass(status?: string) {
  if (status === "suspenso") {
    return "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300";
  }
  if (status === "expirado") {
    return "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300";
  }
  if (status === "trial") {
    return "border-sky-500/40 bg-sky-500/10 text-sky-800 dark:text-sky-300";
  }
  return "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
}

export default function SuperAdminOrgsPage() {
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [logoOrg, setLogoOrg] = useState<Org | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [form, setForm] = useState({
    name: "",
    slug: "",
    email: "",
    document: "",
    phone: "",
    plan: "pro" as PlanId,
    admin_name: "",
    admin_email: "",
    admin_password: "",
  });

  const { data: orgs = [], isLoading } = useQuery({
    queryKey: ["platform-orgs"],
    queryFn: async () => {
      const res = await fetch("/api/platform/organizations");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      return (json.organizations ?? []) as Org[];
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/platform/organizations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      return json;
    },
    onSuccess: () => {
      toast.success("Tenant criado");
      setOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["platform-orgs"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const patchMutation = useMutation({
    mutationFn: async (payload: {
      id: string;
      status?: string;
      plan?: PlanId;
      renew?: boolean;
    }) => {
      const res = await fetch("/api/platform/organizations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      return json;
    },
    onSuccess: (_data, variables) => {
      if (variables.renew) {
        toast.success(`Renovação confirmada · +${PLAN_DURATION_DAYS} dias`);
      } else if (variables.plan) {
        toast.success("Plano atualizado");
      } else {
        toast.success("Status atualizado");
      }
      void queryClient.invalidateQueries({ queryKey: ["platform-orgs"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const logoMutation = useMutation({
    mutationFn: async ({ id, file: logoFile }: { id: string; file: File }) => {
      const body = new FormData();
      body.append("file", logoFile);
      const res = await fetch(`/api/platform/organizations/${id}/logo`, {
        method: "POST",
        body,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      return json as { logo_url: string };
    },
    onSuccess: () => {
      toast.success("Logo atualizada — aparece na sidebar do tenant");
      setLogoOrg(null);
      setFile(null);
      setPreview(null);
      void queryClient.invalidateQueries({ queryKey: ["platform-orgs"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const removeLogoMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/platform/organizations/${id}/logo`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      return json;
    },
    onSuccess: () => {
      toast.success("Logo removida");
      setLogoOrg(null);
      void queryClient.invalidateQueries({ queryKey: ["platform-orgs"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const onPickFile = (f: File | null) => {
    if (!f) {
      setFile(null);
      setPreview(null);
      return;
    }
    if (f.size > 2 * 1024 * 1024) {
      toast.error("Arquivo maior que 2MB");
      return;
    }
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-foreground">Organizações</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Ciclo de {PLAN_DURATION_DAYS} dias · confirme renovação quando expirar
          </p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus className="size-4" />
          Novo tenant
        </Button>
      </div>

      {isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : (
        <Card className="overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="text-muted-foreground">Organização</TableHead>
                <TableHead className="text-muted-foreground">Plano</TableHead>
                <TableHead className="text-muted-foreground">Uso</TableHead>
                <TableHead className="text-muted-foreground">Status</TableHead>
                <TableHead className="text-muted-foreground">Validade</TableHead>
                <TableHead className="text-muted-foreground">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orgs.map((org) => {
                const plan = getPlan(org.plan);
                const daysLeft = daysUntilExpiry(org.plan_expires_at);
                return (
                  <TableRow key={org.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted/30 p-1">
                          {org.logo_url ? (
                            <img
                              src={org.logo_url}
                              alt=""
                              className="max-h-full max-w-full object-contain"
                            />
                          ) : (
                            <span className="text-[10px] font-medium text-muted-foreground">
                              Logo
                            </span>
                          )}
                        </div>
                        <div>
                          <p className="font-medium text-foreground">{org.name}</p>
                          <p className="text-xs text-muted-foreground">{org.slug}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-2">
                        <PlanBadge plan={org.plan} />
                        <Select
                          value={plan.id}
                          onValueChange={(v) => {
                            if (!v || v === plan.id) return;
                            patchMutation.mutate({ id: org.id, plan: v as PlanId });
                          }}
                        >
                          <SelectTrigger className="h-8 w-[140px] border-border text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {PLAN_IDS.map((id) => (
                              <SelectItem key={id} value={id}>
                                {getPlan(id).name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-foreground">
                      <p>
                        {org.users_count ?? 0} usuários
                        {plan.limits.users !== null
                          ? ` / ${plan.limits.users}`
                          : ""}
                      </p>
                      <p className="text-muted-foreground">
                        {org.clients_count ?? 0} clientes
                        {plan.limits.clients !== null
                          ? ` / ${plan.limits.clients}`
                          : ""}
                      </p>
                      <p className="text-muted-foreground">
                        {org.service_orders_count ?? 0} OS
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={statusBadgeClass(org.status)}
                      >
                        {org.status ?? "ativo"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs">
                      {org.plan_expires_at ? (
                        <div>
                          <p className="font-medium text-foreground">
                            {formatDate(org.plan_expires_at)}
                          </p>
                          <p
                            className={
                              daysLeft !== null && daysLeft <= 0
                                ? "text-amber-700 dark:text-amber-300"
                                : daysLeft !== null && daysLeft <= 5
                                  ? "text-amber-700 dark:text-amber-300"
                                  : "text-muted-foreground"
                            }
                          >
                            {daysLeft === null
                              ? "—"
                              : daysLeft <= 0
                                ? "Vencido"
                                : `${daysLeft} dia${daysLeft === 1 ? "" : "s"}`}
                          </p>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setLogoOrg(org);
                            setFile(null);
                            setPreview(org.logo_url ?? null);
                          }}
                        >
                          <ImagePlus className="size-3.5" />
                          Logo
                        </Button>
                        <Button
                          size="sm"
                          variant="default"
                          disabled={patchMutation.isPending}
                          onClick={() =>
                            patchMutation.mutate({ id: org.id, renew: true })
                          }
                        >
                          <RefreshCw className="size-3.5" />
                          {org.status === "expirado"
                            ? "Confirmar renovação"
                            : "Renovar +30d"}
                        </Button>
                        {org.status !== "expirado" && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={patchMutation.isPending}
                            onClick={() =>
                              patchMutation.mutate({
                                id: org.id,
                                status:
                                  org.status === "suspenso" ? "ativo" : "suspenso",
                              })
                            }
                          >
                            {org.status === "suspenso" ? "Reativar" : "Suspender"}
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Novo tenant</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label>Nome da empresa</Label>
              <Input
                value={form.name}
                onChange={(e) => {
                  const name = e.target.value;
                  setForm((f) => ({
                    ...f,
                    name,
                    slug:
                      f.slug ||
                      name
                        .toLowerCase()
                        .normalize("NFD")
                        .replace(/[\u0300-\u036f]/g, "")
                        .replace(/[^a-z0-9]+/g, "-")
                        .replace(/^-|-$/g, ""),
                  }));
                }}
              />
            </div>
            <div className="space-y-2">
              <Label>Slug</Label>
              <Input
                value={form.slug}
                onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Input
                placeholder="CNPJ"
                value={form.document}
                onChange={(e) => setForm((f) => ({ ...f, document: e.target.value }))}
              />
              <Input
                placeholder="Telefone"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              />
            </div>
            <Input
              placeholder="E-mail da empresa"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
            <div className="space-y-2">
              <Label>Plano</Label>
              <Select
                value={form.plan}
                onValueChange={(v) =>
                  setForm((f) => ({ ...f, plan: (v as PlanId) ?? "pro" }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PLAN_IDS.map((id) => {
                    const plan = getPlan(id);
                    return (
                      <SelectItem key={id} value={id}>
                        {plan.name} · {plan.priceLabel}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">{getPlan(form.plan).tagline}</p>
            </div>
            <div className="space-y-2 rounded-xl border border-border p-3">
              <p className="text-sm font-medium">Admin do tenant</p>
              <Input
                placeholder="Nome"
                value={form.admin_name}
                onChange={(e) => setForm((f) => ({ ...f, admin_name: e.target.value }))}
              />
              <Input
                placeholder="E-mail"
                type="email"
                value={form.admin_email}
                onChange={(e) => setForm((f) => ({ ...f, admin_email: e.target.value }))}
              />
              <Input
                placeholder="Senha inicial"
                type="password"
                value={form.admin_password}
                onChange={(e) =>
                  setForm((f) => ({ ...f, admin_password: e.target.value }))
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button
              disabled={
                !form.name ||
                !form.slug ||
                !form.admin_email ||
                !form.admin_name ||
                !form.admin_password ||
                createMutation.isPending
              }
              onClick={() => createMutation.mutate()}
            >
              Criar tenant
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!logoOrg}
        onOpenChange={(o) => {
          if (!o) {
            setLogoOrg(null);
            setFile(null);
            setPreview(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Logo — {logoOrg?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              PNG, JPG, WEBP ou SVG até 2MB. A imagem é ajustada automaticamente na
              sidebar (expandida e recolhida).
            </p>

            <div className="rounded-xl border border-border bg-muted/30 p-4">
              <p className="mb-3 text-xs font-medium text-muted-foreground">
                Pré-visualização na sidebar
              </p>
              <div className="flex flex-wrap items-end gap-6">
                <div className="w-56 rounded-lg bg-sidebar p-3">
                  <div className="flex h-9 items-center">
                    {preview ? (
                      <img
                        src={preview}
                        alt="Preview expandido"
                        className="max-h-9 max-w-full object-contain object-left"
                      />
                    ) : (
                      <span className="text-xs text-muted-foreground">Sem logo</span>
                    )}
                  </div>
                  <p className="mt-2 text-[10px] text-muted-foreground">Expandida</p>
                </div>
                <div className="w-16 rounded-lg bg-sidebar p-2">
                  <div className="mx-auto flex size-8 items-center justify-center overflow-hidden rounded-md bg-white/10 p-1">
                    {preview ? (
                      <img
                        src={preview}
                        alt="Preview recolhida"
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : null}
                  </div>
                  <p className="mt-2 text-center text-[10px] text-muted-foreground">Ícone</p>
                </div>
              </div>
            </div>

            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
              onChange={(e) => onPickFile(e.target.files?.[0] ?? null)}
            />

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => fileRef.current?.click()}
              >
                <ImagePlus className="size-4" />
                Escolher arquivo
              </Button>
              {logoOrg?.logo_url && (
                <Button
                  type="button"
                  variant="outline"
                  className="text-destructive"
                  disabled={removeLogoMutation.isPending}
                  onClick={() => logoOrg && removeLogoMutation.mutate(logoOrg.id)}
                >
                  <Trash2 className="size-4" />
                  Remover logo
                </Button>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setLogoOrg(null);
                setFile(null);
                setPreview(null);
              }}
            >
              Cancelar
            </Button>
            <Button
              disabled={!file || !logoOrg || logoMutation.isPending}
              onClick={() =>
                logoOrg && file && logoMutation.mutate({ id: logoOrg.id, file })
              }
            >
              Salvar logo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

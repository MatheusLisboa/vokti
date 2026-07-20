"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { getOrganization, updateOrganization } from "@/lib/data";
import { useAuthStore } from "@/stores";
import { PermissionGate } from "@/components/shared/permission-gate";

export default function ConfiguracoesPage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const orgId = user?.organization_id;

  const { data: org, isLoading } = useQuery({
    queryKey: ["organization", orgId],
    queryFn: () => getOrganization(orgId!),
    enabled: !!orgId,
  });

  const [form, setForm] = useState({
    name: "",
    document: "",
    phone: "",
    email: "",
  });

  useEffect(() => {
    if (org) {
      setForm({
        name: org.name ?? "",
        document: org.document ?? "",
        phone: org.phone ?? "",
        email: org.email ?? "",
      });
    }
  }, [org]);

  const saveMutation = useMutation({
    mutationFn: () => updateOrganization(orgId!, form),
    onSuccess: () => {
      toast.success("Configurações salvas");
      void queryClient.invalidateQueries({ queryKey: ["organization", orgId] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div>
      <PageHeader
        title="Configurações"
        description="Empresa, notificações e preferências do sistema"
      />
      <div className="grid max-w-3xl gap-4">
        <Card className="border-border/80 shadow-sm">
          <CardHeader>
            <CardTitle className="text-base">Empresa</CardTitle>
            <CardDescription>Dados da organização</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            {isLoading ? (
              <Skeleton className="col-span-2 h-32" />
            ) : (
              <>
                <div className="space-y-2 sm:col-span-2">
                  <Label>Razão social</Label>
                  <Input
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    disabled={user?.role !== "administrador"}
                  />
                </div>
                <div className="space-y-2">
                  <Label>CNPJ</Label>
                  <Input
                    value={form.document}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, document: e.target.value }))
                    }
                    disabled={user?.role !== "administrador"}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Telefone</Label>
                  <Input
                    value={form.phone}
                    onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                    disabled={user?.role !== "administrador"}
                  />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label>E-mail</Label>
                  <Input
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    disabled={user?.role !== "administrador"}
                  />
                </div>
                <PermissionGate permission="configuracoes:manage">
                  <Button
                    className="w-fit sm:col-span-2"
                    disabled={saveMutation.isPending}
                    onClick={() => saveMutation.mutate()}
                  >
                    Salvar alterações
                  </Button>
                </PermissionGate>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-sm">
          <CardHeader>
            <CardTitle className="text-base">Notificações</CardTitle>
            <CardDescription>Preferências locais para {user?.full_name}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Novas OS</p>
                <p className="text-xs text-muted-foreground">Alerta ao abrir ordem</p>
              </div>
              <Switch defaultChecked />
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Inadimplência</p>
                <p className="text-xs text-muted-foreground">Mensalidades atrasadas</p>
              </div>
              <Switch defaultChecked />
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Estoque mínimo</p>
                <p className="text-xs text-muted-foreground">Produtos no mínimo</p>
              </div>
              <Switch defaultChecked />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

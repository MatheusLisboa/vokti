"use client";

import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createServiceOrder, getClients, getNextOsNumber, getProfiles } from "@/lib/data";
import { EQUIPMENT_CATEGORY_LABELS } from "@/lib/constants";
import { hasPermission } from "@/lib/permissions";
import { useAuthStore } from "@/stores";
import { EmptyState } from "@/components/shared/empty-state";
import { useEffect } from "react";

const schema = z.object({
  title: z.string().min(3),
  client_id: z.string().min(1, "Selecione o cliente"),
  technician_id: z.string().optional(),
  category: z.string().min(1),
  priority: z.enum(["baixa", "media", "alta", "urgente"]),
  description: z.string().optional(),
  scheduled_at: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

export default function NovaOSPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const canCreate = user ? hasPermission(user.role, "os:create") : false;

  useEffect(() => {
    if (user && !canCreate) {
      router.replace("/ordens-servico");
    }
  }, [user, canCreate, router]);

  const { data: clients = [] } = useQuery({
    queryKey: ["clients"],
    queryFn: getClients,
    enabled: canCreate,
  });
  const { data: profiles = [] } = useQuery({
    queryKey: ["profiles"],
    queryFn: getProfiles,
    enabled: canCreate,
  });

  if (user && !canCreate) {
    return (
      <EmptyState
        title="Sem permissão"
        description="Seu perfil não pode criar ordens de serviço."
        actionLabel="Voltar"
        onAction={() => router.push("/ordens-servico")}
      />
    );
  }

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { priority: "media", category: "cftv" },
  });

  const onSubmit = async (data: FormData) => {
    if (!user?.organization_id) {
      toast.error("Sessão inválida");
      return;
    }

    try {
      const number = await getNextOsNumber(user.organization_id);
      const client = clients.find((c) => c.id === data.client_id);
      const address = client
        ? `${client.address_street}, ${client.address_number} — ${client.address_city}/${client.address_state}`
        : null;

      const os = await createServiceOrder({
        organization_id: user.organization_id,
        number,
        client_id: data.client_id,
        technician_id: data.technician_id || null,
        title: data.title,
        description: data.description,
        category: data.category,
        priority: data.priority,
        scheduled_at: data.scheduled_at
          ? new Date(data.scheduled_at).toISOString()
          : null,
        address,
        created_by: user.id,
      });

      toast.success("Ordem de serviço criada");
      router.push(`/ordens-servico/${os.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao criar OS");
    }
  };

  return (
    <div>
      <PageHeader title="Nova OS" description="Abra uma ordem de serviço para a equipe de campo" />
      <Card className="max-w-2xl border-border/80 shadow-sm">
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label>Título</Label>
              <Input {...register("title")} placeholder="Ex: Manutenção preventiva CFTV" />
              {errors.title && <p className="text-xs text-destructive">{errors.title.message}</p>}
            </div>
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
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Categoria</Label>
                <Select
                  value={watch("category")}
                  onValueChange={(v) => setValue("category", v ?? "cftv")}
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
              <div className="space-y-2">
                <Label>Prioridade</Label>
                <Select
                  value={watch("priority")}
                  onValueChange={(v) =>
                    setValue("priority", (v as FormData["priority"]) ?? "media")
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="baixa">Baixa</SelectItem>
                    <SelectItem value="media">Média</SelectItem>
                    <SelectItem value="alta">Alta</SelectItem>
                    <SelectItem value="urgente">Urgente</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Técnico</Label>
              <Select onValueChange={(v) => setValue("technician_id", v ?? undefined)}>
                <SelectTrigger>
                  <SelectValue placeholder="Opcional" />
                </SelectTrigger>
                <SelectContent>
                  {profiles
                    .filter((p) => p.role === "tecnico")
                    .map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.full_name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Agendar para</Label>
              <Input type="datetime-local" {...register("scheduled_at")} />
            </div>
            <div className="space-y-2">
              <Label>Descrição</Label>
              <Textarea rows={4} {...register("description")} />
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={isSubmitting}>
                Criar OS
              </Button>
              <Button type="button" variant="outline" onClick={() => router.back()}>
                Cancelar
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

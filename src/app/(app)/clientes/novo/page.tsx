"use client";

import { useRouter } from "next/navigation";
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
import { createClientRecord, addClientTimelineEvent, logActivity } from "@/lib/data";
import { useAuthStore } from "@/stores";

const schema = z.object({
  name: z.string().min(3, "Informe o nome"),
  document: z.string().min(11, "Informe CPF/CNPJ"),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().min(8, "Informe o telefone"),
  address_street: z.string().min(2),
  address_number: z.string().min(1),
  address_neighborhood: z.string().min(2),
  address_city: z.string().min(2),
  address_state: z.string().length(2),
  address_zip: z.string().min(8),
  notes: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

export default function NovoClientePage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    if (!user?.organization_id) {
      toast.error("Sessão inválida");
      return;
    }

    try {
      const client = await createClientRecord({
        organization_id: user.organization_id,
        name: data.name,
        document: data.document,
        email: data.email || null,
        phone: data.phone,
        secondary_phone: null,
        address_street: data.address_street,
        address_number: data.address_number,
        address_complement: null,
        address_neighborhood: data.address_neighborhood,
        address_city: data.address_city,
        address_state: data.address_state.toUpperCase(),
        address_zip: data.address_zip,
        notes: data.notes || null,
        status: "ativo",
      });
      await addClientTimelineEvent({
        organization_id: user.organization_id,
        client_id: client.id,
        type: "nota",
        title: "Cliente cadastrado",
        description: "Registro inicial no sistema",
        created_by: user.id,
      });
      await logActivity({
        organization_id: user.organization_id,
        actor_id: user.id,
        actor_name: user.full_name,
        action: "cadastrou",
        entity: client.name,
        entity_id: client.id,
      });
      toast.success("Cliente cadastrado com sucesso");
      router.push(`/clientes/${client.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar");
    }
  };

  return (
    <div>
      <PageHeader
        title="Novo cliente"
        description="Cadastro completo para operação e faturamento"
      />
      <Card className="max-w-3xl border-border/80 shadow-sm">
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="name">Nome / Razão social</Label>
              <Input id="name" {...register("name")} />
              {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="document">CPF / CNPJ</Label>
              <Input id="document" {...register("document")} />
              {errors.document && (
                <p className="text-xs text-destructive">{errors.document.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Telefone</Label>
              <Input id="phone" {...register("phone")} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="email">E-mail</Label>
              <Input id="email" type="email" {...register("email")} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="address_street">Rua</Label>
              <Input id="address_street" {...register("address_street")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="address_number">Número</Label>
              <Input id="address_number" {...register("address_number")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="address_neighborhood">Bairro</Label>
              <Input id="address_neighborhood" {...register("address_neighborhood")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="address_city">Cidade</Label>
              <Input id="address_city" {...register("address_city")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="address_state">UF</Label>
              <Input id="address_state" maxLength={2} {...register("address_state")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="address_zip">CEP</Label>
              <Input id="address_zip" {...register("address_zip")} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="notes">Observações</Label>
              <Textarea id="notes" rows={3} {...register("notes")} />
            </div>
            <div className="flex gap-2 sm:col-span-2">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Salvando…" : "Salvar cliente"}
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

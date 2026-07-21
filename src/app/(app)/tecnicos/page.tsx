"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { MapPin, Radio } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { getServiceOrders, getTechnicians } from "@/lib/data";
import { EQUIPMENT_CATEGORY_LABELS } from "@/lib/constants";
import type { EquipmentCategory } from "@/types";
import { cn } from "@/lib/utils";

export default function TecnicosPage() {
  const tecQ = useQuery({ queryKey: ["technicians"], queryFn: getTechnicians });
  const osQ = useQuery({ queryKey: ["service-orders"], queryFn: () => getServiceOrders() });

  if (tecQ.isError) {
    return (
      <EmptyState
        title="Erro ao carregar técnicos"
        description={tecQ.error instanceof Error ? tecQ.error.message : undefined}
        actionLabel="Tentar novamente"
        onAction={() => void tecQ.refetch()}
      />
    );
  }

  const technicians = tecQ.data ?? [];
  const orders = osQ.data ?? [];

  return (
    <div>
      <PageHeader title="Técnicos" description="Painel individual, status online, agenda e localização" />
      {tecQ.isLoading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      ) : technicians.length === 0 ? (
        <EmptyState
          title="Nenhum técnico cadastrado"
          description="Crie um usuário com o papel Técnico em Usuários para que ele apareça aqui automaticamente."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {technicians.map((tec) => {
            const agenda = orders.filter(
              (o) =>
                o.technician_id === tec.profile_id &&
                o.status !== "concluida" &&
                o.status !== "cancelada",
            );
            return (
              <Card key={tec.id} className="border-border/80 shadow-sm">
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-base">{tec.profile?.full_name}</CardTitle>
                    <p className="text-xs text-muted-foreground">{tec.profile?.phone}</p>
                  </div>
                  <Badge
                    variant="outline"
                    className={cn(
                      "gap-1",
                      tec.is_online
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : "text-muted-foreground",
                    )}
                  >
                    <Radio className="size-3" />
                    {tec.is_online ? "Online" : "Offline"}
                  </Badge>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-wrap gap-1.5">
                    {tec.specialty.map((s) => (
                      <Badge key={s} variant="secondary" className="text-xs">
                        {EQUIPMENT_CATEGORY_LABELS[s as EquipmentCategory] ?? s}
                      </Badge>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 rounded-xl bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
                    <MapPin className="size-4 text-primary" />
                    {tec.current_lat && tec.current_lng
                      ? `${tec.current_lat.toFixed(4)}, ${tec.current_lng.toFixed(4)} · ${tec.vehicle_plate}`
                      : "Localização indisponível"}
                  </div>
                  <div>
                    <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Agenda ativa
                    </p>
                    <ul className="space-y-2">
                      {agenda.length === 0 ? (
                        <li className="text-sm text-muted-foreground">Sem OS em aberto</li>
                      ) : (
                        agenda.map((os) => (
                          <li key={os.id}>
                            <Link
                              href={`/ordens-servico/${os.id}`}
                              className="block rounded-lg border border-border/60 px-3 py-2 text-sm hover:bg-muted/40"
                            >
                              <span className="font-medium">{os.title}</span>
                              <span className="mt-0.5 block text-xs text-muted-foreground">{os.number}</span>
                            </Link>
                          </li>
                        ))
                      )}
                    </ul>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

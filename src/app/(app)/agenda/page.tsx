"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { CalendarDays, ChevronLeft, ChevronRight, List } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getServiceOrders } from "@/lib/data";
import { canViewAllOrders } from "@/lib/permissions";
import {
  formatDate,
  formatDateTime,
  getCurrentWeekRange,
  isWithinRange,
} from "@/lib/format";
import { useAuthStore } from "@/stores";
import { cn } from "@/lib/utils";
import type { ServiceOrder } from "@/types";

const WEEKDAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

export default function AgendaPage() {
  const user = useAuthStore((s) => s.user);
  const role = user?.role ?? "administrador";
  const viewAll = canViewAllOrders(role);
  const isTecnico = role === "tecnico";
  const week = getCurrentWeekRange();
  const [monthCursor, setMonthCursor] = useState(() => startOfMonth(new Date()));
  const [selectedDay, setSelectedDay] = useState<Date>(() => new Date());
  const [view, setView] = useState<"calendario" | "lista">("calendario");

  const { data: orders = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ["service-orders", viewAll ? "all" : user?.id, "agenda"],
    queryFn: () =>
      getServiceOrders(viewAll ? undefined : { technicianId: user!.id }),
    enabled: !!user,
  });

  const scheduled = useMemo(() => {
    return orders
      .filter((o) => o.scheduled_at)
      .sort((a, b) => +new Date(a.scheduled_at!) - +new Date(b.scheduled_at!));
  }, [orders]);

  const weekCount = useMemo(
    () =>
      scheduled.filter((o) => isWithinRange(o.scheduled_at!, week.start, week.end))
        .length,
    [scheduled, week.start, week.end],
  );

  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(monthCursor);
    const monthEnd = endOfMonth(monthCursor);
    const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
    return eachDayOfInterval({ start: gridStart, end: gridEnd });
  }, [monthCursor]);

  const ordersByDay = useMemo(() => {
    const map = new Map<string, ServiceOrder[]>();
    for (const os of scheduled) {
      const key = format(parseISO(os.scheduled_at!), "yyyy-MM-dd");
      const list = map.get(key) ?? [];
      list.push(os);
      map.set(key, list);
    }
    return map;
  }, [scheduled]);

  const selectedKey = format(selectedDay, "yyyy-MM-dd");
  const dayOrders = ordersByDay.get(selectedKey) ?? [];

  if (isError) {
    return (
      <EmptyState
        title="Erro ao carregar agenda"
        description={error instanceof Error ? error.message : undefined}
        actionLabel="Tentar novamente"
        onAction={() => void refetch()}
      />
    );
  }

  return (
    <div>
      <PageHeader
        title={isTecnico ? "Minha agenda" : "Agenda"}
        description={
          isTecnico
            ? `Suas visitas agendadas · ${weekCount} nesta semana (${formatDate(week.start)} — ${formatDate(week.end)})`
            : "Calendário de visitas e atendimentos técnicos"
        }
      />

      <Tabs
        value={view}
        onValueChange={(v) => setView((v as "calendario" | "lista") ?? "calendario")}
        className="mb-4"
      >
        <TabsList>
          <TabsTrigger value="calendario" className="gap-1.5">
            <CalendarDays className="size-3.5" />
            Calendário
          </TabsTrigger>
          <TabsTrigger value="lista" className="gap-1.5">
            <List className="size-3.5" />
            Lista
          </TabsTrigger>
        </TabsList>

        <TabsContent value="calendario" className="mt-4 space-y-4">
          {isLoading ? (
            <Skeleton className="h-[420px] w-full rounded-2xl" />
          ) : (
            <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
              <Card className="border-border/80 shadow-sm">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                  <CardTitle className="text-base font-semibold capitalize">
                    {format(monthCursor, "MMMM yyyy", { locale: ptBR })}
                  </CardTitle>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="icon-sm"
                      onClick={() => setMonthCursor((m) => subMonths(m, 1))}
                      aria-label="Mês anterior"
                    >
                      <ChevronLeft className="size-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const now = new Date();
                        setMonthCursor(startOfMonth(now));
                        setSelectedDay(now);
                      }}
                    >
                      Hoje
                    </Button>
                    <Button
                      variant="outline"
                      size="icon-sm"
                      onClick={() => setMonthCursor((m) => addMonths(m, 1))}
                      aria-label="Próximo mês"
                    >
                      <ChevronRight className="size-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="mb-2 grid grid-cols-7 gap-1">
                    {WEEKDAYS.map((d) => (
                      <div
                        key={d}
                        className="py-1 text-center text-[11px] font-medium text-muted-foreground"
                      >
                        {d}
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-1">
                    {calendarDays.map((day) => {
                      const key = format(day, "yyyy-MM-dd");
                      const dayList = ordersByDay.get(key) ?? [];
                      const inMonth = isSameMonth(day, monthCursor);
                      const selected = isSameDay(day, selectedDay);
                      const today = isToday(day);

                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setSelectedDay(day)}
                          className={cn(
                            "flex min-h-[72px] flex-col rounded-xl border p-1.5 text-left transition-colors sm:min-h-[88px]",
                            inMonth
                              ? "border-border/60 bg-card hover:bg-muted/50"
                              : "border-transparent bg-muted/20 text-muted-foreground/50",
                            selected && "border-primary ring-2 ring-primary/30",
                            today && !selected && "border-primary/40",
                          )}
                        >
                          <span
                            className={cn(
                              "mb-1 flex size-6 items-center justify-center rounded-full text-xs font-medium",
                              today && "bg-primary text-primary-foreground",
                            )}
                          >
                            {format(day, "d")}
                          </span>
                          <div className="flex flex-1 flex-col gap-0.5 overflow-hidden">
                            {dayList.slice(0, 2).map((os) => (
                              <span
                                key={os.id}
                                className="truncate rounded bg-primary/10 px-1 py-0.5 text-[10px] font-medium text-primary"
                              >
                                {format(parseISO(os.scheduled_at!), "HH:mm")}{" "}
                                {os.title}
                              </span>
                            ))}
                            {dayList.length > 2 && (
                              <span className="text-[10px] text-muted-foreground">
                                +{dayList.length - 2}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              <Card className="border-border/80 shadow-sm">
                <CardHeader>
                  <CardTitle className="text-base font-semibold capitalize">
                    {format(selectedDay, "EEEE, d 'de' MMMM", { locale: ptBR })}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {dayOrders.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Nenhum atendimento neste dia.
                    </p>
                  ) : (
                    dayOrders.map((os) => (
                      <Link
                        key={os.id}
                        href={`/ordens-servico/${os.id}`}
                        className="block rounded-xl border border-border/60 bg-muted/20 px-3 py-2.5 transition-colors hover:bg-muted/40"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{os.title}</p>
                            <p className="text-xs text-muted-foreground">
                              {os.number} · {formatDateTime(os.scheduled_at!)}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                              {os.client?.name}
                              {viewAll
                                ? ` · ${os.technician?.full_name ?? "Sem técnico"}`
                                : ""}
                            </p>
                          </div>
                          <StatusBadge status={os.status} kind="os" />
                        </div>
                      </Link>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>

        <TabsContent value="lista" className="mt-4">
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-28 w-full rounded-xl" />
              ))}
            </div>
          ) : scheduled.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="Nada agendado"
              description={
                isTecnico
                  ? "Você não tem OS com data agendada. Assim que uma OS for atribuída e agendada para você, ela aparece aqui."
                  : "OS com data aparecerão aqui."
              }
            />
          ) : (
            <div className="grid gap-3">
              {scheduled.map((os) => (
                <Card key={os.id} className="border-border/80 shadow-sm">
                  <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
                    <div className="flex items-start gap-3">
                      <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <CalendarDays className="size-4" />
                      </div>
                      <div>
                        <CardTitle className="text-sm font-semibold">
                          <Link
                            href={`/ordens-servico/${os.id}`}
                            className="hover:text-primary hover:underline"
                          >
                            {os.title}
                          </Link>
                        </CardTitle>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {os.number} · {os.client?.name}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={os.status} kind="os" />
                  </CardHeader>
                  <CardContent className="text-sm text-muted-foreground">
                    <p>{formatDateTime(os.scheduled_at!)}</p>
                    <p>{os.address}</p>
                    {viewAll && (
                      <p className="mt-1">
                        Técnico: {os.technician?.full_name ?? "A definir"}
                      </p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

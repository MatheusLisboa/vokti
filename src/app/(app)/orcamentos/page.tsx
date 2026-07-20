"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { SearchInput } from "@/components/shared/search-input";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PermissionGate } from "@/components/shared/permission-gate";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getQuotes } from "@/lib/data";
import { QUOTE_STATUS_LABELS } from "@/lib/constants";
import type { QuoteStatus } from "@/types";
import { formatCurrency, formatDate } from "@/lib/format";

export default function OrcamentosPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>("todos");

  const { data: quotes = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ["quotes"],
    queryFn: getQuotes,
  });

  const filtered = useMemo(() => {
    return quotes.filter((quote) => {
      const q = search.toLowerCase();
      const matches =
        !q ||
        quote.number.toLowerCase().includes(q) ||
        quote.title.toLowerCase().includes(q) ||
        (quote.client?.name.toLowerCase().includes(q) ?? false);
      return matches && (status === "todos" || quote.status === status);
    });
  }, [quotes, search, status]);

  if (isError) {
    return (
      <EmptyState
        title="Erro ao carregar orçamentos"
        description={error instanceof Error ? error.message : undefined}
        actionLabel="Tentar novamente"
        onAction={() => void refetch()}
      />
    );
  }

  return (
    <div>
      <PageHeader
        title="Orçamentos"
        description="Monte propostas comerciais e exporte PDF para o cliente"
        actions={
          <PermissionGate permission="orcamentos:create">
            <Button asChild>
              <Link href="/orcamentos/novo">
                <Plus className="size-4" />
                Novo orçamento
              </Link>
            </Button>
          </PermissionGate>
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Buscar número, título, cliente…"
          className="sm:max-w-sm"
        />
        <Select value={status} onValueChange={(v) => setStatus(v ?? "todos")}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos</SelectItem>
            {(Object.keys(QUOTE_STATUS_LABELS) as QuoteStatus[]).map((s) => (
              <SelectItem key={s} value={s}>
                {QUOTE_STATUS_LABELS[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full rounded-xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Nenhum orçamento encontrado"
          description="Crie um orçamento com itens e gere o PDF para enviar ao cliente."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Número</TableHead>
                <TableHead>Título</TableHead>
                <TableHead className="hidden md:table-cell">Cliente</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden lg:table-cell">Validade</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((quote) => (
                <TableRow key={quote.id}>
                  <TableCell>
                    <Link
                      href={`/orcamentos/${quote.id}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {quote.number}
                    </Link>
                  </TableCell>
                  <TableCell className="max-w-[220px] truncate">{quote.title}</TableCell>
                  <TableCell className="hidden md:table-cell text-muted-foreground">
                    {quote.client?.name}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={quote.status} kind="orcamento" />
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-muted-foreground">
                    {quote.valid_until ? formatDate(quote.valid_until) : "—"}
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    {formatCurrency(Number(quote.total))}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

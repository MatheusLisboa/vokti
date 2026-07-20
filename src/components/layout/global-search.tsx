"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ClipboardList, Package, Users } from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { globalSearch } from "@/lib/data";
import { canViewAllOrders, hasPermission } from "@/lib/permissions";
import { useAuthStore } from "@/stores";

export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const router = useRouter();
  const role = useAuthStore((s) => s.user?.role);
  const userId = useAuthStore((s) => s.user?.id);

  const canClients = role ? hasPermission(role, "clientes:view") : false;
  const canOs = role ? hasPermission(role, "os:view") : false;
  const canStock = role ? hasPermission(role, "estoque:view") : false;
  const viewAllOs = role ? canViewAllOrders(role) : false;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("hashtag:open-search", onOpen);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("hashtag:open-search", onOpen);
    };
  }, []);

  const { data } = useQuery({
    queryKey: ["global-search", query, role, userId],
    queryFn: () =>
      globalSearch(
        query,
        viewAllOs || !userId ? undefined : { technicianId: userId },
      ),
    enabled: open && query.trim().length >= 2,
  });

  const go = (href: string) => {
    setOpen(false);
    setQuery("");
    router.push(href);
  };

  const orders = data?.orders ?? [];

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput
        placeholder={
          canClients
            ? "Buscar clientes, OS, produtos…"
            : canOs
              ? "Buscar suas ordens de serviço…"
              : "Buscar…"
        }
        value={query}
        onValueChange={setQuery}
      />
      <CommandList>
        <CommandEmpty>
          {query.length < 2 ? "Digite ao menos 2 caracteres" : "Nenhum resultado"}
        </CommandEmpty>
        {canClients && (data?.clients.length ?? 0) > 0 && (
          <CommandGroup heading="Clientes">
            {data!.clients.map((c) => (
              <CommandItem key={c.id} onSelect={() => go(`/clientes/${c.id}`)}>
                <Users className="size-4" />
                {c.name}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {canOs && orders.length > 0 && (
          <CommandGroup heading={viewAllOs ? "Ordens de Serviço" : "OS"}>
            {orders.map((o) => (
              <CommandItem
                key={o.id}
                onSelect={() => go(`/ordens-servico/${o.id}`)}
              >
                <ClipboardList className="size-4" />
                {o.number} — {o.title}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {canStock && (data?.products.length ?? 0) > 0 && (
          <CommandGroup heading="Produtos">
            {data!.products.map((p) => (
              <CommandItem key={p.id} onSelect={() => go("/estoque")}>
                <Package className="size-4" />
                {p.sku} — {p.name}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </CommandDialog>
  );
}

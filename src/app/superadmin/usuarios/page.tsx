"use client";

import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ROLE_LABELS } from "@/lib/permissions";
import type { UserRole } from "@/types";

export default function SuperAdminUsersPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["platform-users"],
    queryFn: async () => {
      const res = await fetch("/api/platform/users");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      return json as {
        profiles: Array<{
          id: string;
          full_name: string;
          email: string;
          role: UserRole;
          is_active: boolean;
          organization_id: string;
        }>;
        platform_admins: Array<{ user_id: string; full_name?: string | null }>;
      };
    },
  });

  const profiles = data?.profiles ?? [];
  const platformAdmins = data?.platform_admins ?? [];
  const platformIds = new Set(platformAdmins.map((p) => p.user_id));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-foreground">Usuários</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Todos os usuários dos tenants + Super Admins
        </p>
      </div>

      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
        Super Admins: {platformAdmins.length}
        {platformAdmins.length > 0 && (
          <span className="text-amber-800/70 dark:text-amber-200/70">
            {" "}
            · IDs: {platformAdmins.map((p) => p.user_id.slice(0, 8)).join(", ")}…
          </span>
        )}
      </div>

      {isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : (
        <Card className="overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="text-muted-foreground">Usuário</TableHead>
                <TableHead className="text-muted-foreground">Perfil</TableHead>
                <TableHead className="text-muted-foreground">Org</TableHead>
                <TableHead className="text-muted-foreground">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {profiles.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>
                    <p className="font-medium text-foreground">{u.full_name}</p>
                    <p className="text-xs text-muted-foreground">{u.email}</p>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      <Badge variant="secondary">{ROLE_LABELS[u.role]}</Badge>
                      {platformIds.has(u.id) && (
                        <Badge className="border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200">
                          Super Admin
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {u.organization_id.slice(0, 8)}…
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={
                        u.is_active
                          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                          : "border-border text-muted-foreground"
                      }
                    >
                      {u.is_active ? "Ativo" : "Inativo"}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { PermissionGate } from "@/components/shared/permission-gate";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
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
import { getProfiles } from "@/lib/data";
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from "@/lib/permissions";
import { formatLimit, getPlan, planHasModule } from "@/lib/plans";
import { getInitials } from "@/lib/format";
import { useAuthStore } from "@/stores";
import type { Profile, UserRole } from "@/types";
import { PlanLimitBanner } from "@/components/shared/plan-upgrade";

const createSchema = z.object({
  full_name: z.string().min(2),
  email: z.string().email(),
  phone: z.string().optional(),
  password: z.string().min(6),
  role: z.enum([
    "administrador",
    "supervisor",
    "financeiro",
    "atendente",
    "tecnico",
  ]),
});

type CreateForm = z.infer<typeof createSchema>;

export default function UsuariosPage() {
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((s) => s.user);
  const [createOpen, setCreateOpen] = useState(false);
  const [editUser, setEditUser] = useState<Profile | null>(null);
  const [deleteUser, setDeleteUser] = useState<Profile | null>(null);

  const { data: profiles = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ["profiles"],
    queryFn: getProfiles,
  });

  const plan = getPlan(currentUser?.organization?.plan);
  const activeSeats = profiles.filter((p) => p.is_active).length;
  const atUserLimit =
    plan.limits.users !== null && activeSeats >= plan.limits.users;

  const createForm = useForm<CreateForm>({
    resolver: zodResolver(createSchema),
    defaultValues: { role: "atendente", password: "" },
  });

  const createMutation = useMutation({
    mutationFn: async (payload: CreateForm) => {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Erro ao criar");
      return json;
    },
    onSuccess: () => {
      toast.success("Usuário criado");
      setCreateOpen(false);
      createForm.reset({ role: "atendente", password: "" });
      void queryClient.invalidateQueries({ queryKey: ["profiles"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateMutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const res = await fetch("/api/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Erro ao atualizar");
      return json;
    },
    onSuccess: () => {
      toast.success("Usuário atualizado");
      setEditUser(null);
      void queryClient.invalidateQueries({ queryKey: ["profiles"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch("/api/users", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Erro ao excluir");
      return json;
    },
    onSuccess: () => {
      toast.success("Usuário excluído");
      setDeleteUser(null);
      void queryClient.invalidateQueries({ queryKey: ["profiles"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (isError) {
    return (
      <EmptyState
        title="Erro ao carregar usuários"
        description={error instanceof Error ? error.message : undefined}
        actionLabel="Tentar novamente"
        onAction={() => void refetch()}
      />
    );
  }

  return (
    <div>
      <PageHeader
        title="Usuários"
        description={`Assentos: ${activeSeats}${plan.limits.users !== null ? ` / ${plan.limits.users}` : " · ilimitado"} · plano ${plan.name}`}
        actions={
          <PermissionGate permission="usuarios:manage">
            <Button
              onClick={() => setCreateOpen(true)}
              disabled={atUserLimit}
              title={atUserLimit ? "Limite de usuários do plano atingido" : undefined}
            >
              <UserPlus className="size-4" />
              Novo usuário
            </Button>
          </PermissionGate>
        }
      />

      <PlanLimitBanner
        className="mb-4"
        used={activeSeats}
        limit={plan.limits.users}
        label="usuários ativos"
      />
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Usuário</TableHead>
                <TableHead>Perfil</TableHead>
                <TableHead className="hidden md:table-cell">Telefone</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-[88px]" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {profiles.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar className="size-8">
                        <AvatarFallback className="bg-primary/10 text-xs text-primary">
                          {getInitials(u.full_name)}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium">{u.full_name}</p>
                        <p className="text-xs text-muted-foreground">{u.email}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div>
                      <Badge variant="secondary">{ROLE_LABELS[u.role]}</Badge>
                      <p className="mt-1 hidden text-[11px] text-muted-foreground lg:block">
                        {ROLE_DESCRIPTIONS[u.role]}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-muted-foreground">
                    {u.phone}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={
                        u.is_active
                          ? "text-emerald-700 dark:text-emerald-300"
                          : "text-muted-foreground"
                      }
                    >
                      {u.is_active ? "Ativo" : "Inativo"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <PermissionGate permission="usuarios:manage">
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setEditUser(u)}
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        {u.id !== currentUser?.id && (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="text-destructive hover:text-destructive"
                            onClick={() => setDeleteUser(u)}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        )}
                      </div>
                    </PermissionGate>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Novo usuário</DialogTitle>
          </DialogHeader>
          <form
            className="space-y-3"
            onSubmit={createForm.handleSubmit((data) => createMutation.mutate(data))}
          >
            <div className="space-y-2">
              <Label>Nome</Label>
              <Input {...createForm.register("full_name")} />
            </div>
            <div className="space-y-2">
              <Label>E-mail</Label>
              <Input type="email" {...createForm.register("email")} />
            </div>
            <div className="space-y-2">
              <Label>Telefone</Label>
              <Input {...createForm.register("phone")} />
            </div>
            <div className="space-y-2">
              <Label>Senha inicial</Label>
              <Input type="password" {...createForm.register("password")} />
            </div>
            <div className="space-y-2">
              <Label>Perfil</Label>
              <Select
                value={createForm.watch("role")}
                onValueChange={(v) =>
                  createForm.setValue("role", (v as UserRole) ?? "atendente")
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(ROLE_LABELS) as UserRole[])
                    .filter(
                      (r) =>
                        r !== "financeiro" ||
                        planHasModule(currentUser?.organization?.plan, "financeiro"),
                    )
                    .map((r) => (
                    <SelectItem key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {ROLE_DESCRIPTIONS[createForm.watch("role")]}
              </p>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                <Plus className="size-4" />
                Criar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editUser} onOpenChange={(o) => !o && setEditUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar usuário</DialogTitle>
          </DialogHeader>
          {editUser && (
            <EditUserForm
              user={editUser}
              loading={updateMutation.isPending}
              onSave={(payload) => updateMutation.mutate({ id: editUser.id, ...payload })}
              onClose={() => setEditUser(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteUser} onOpenChange={(o) => !o && setDeleteUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir usuário</DialogTitle>
          </DialogHeader>
          {deleteUser && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Remover <span className="font-medium text-foreground">{deleteUser.full_name}</span>{" "}
                ({deleteUser.email}) do tenant? Esta ação não pode ser desfeita.
              </p>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDeleteUser(null)}>
                  Cancelar
                </Button>
                <Button
                  variant="destructive"
                  disabled={deleteMutation.isPending}
                  onClick={() => deleteMutation.mutate(deleteUser.id)}
                >
                  <Trash2 className="size-4" />
                  Excluir
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function EditUserForm({
  user,
  loading,
  onSave,
  onClose,
}: {
  user: Profile;
  loading: boolean;
  onSave: (payload: Record<string, unknown>) => void;
  onClose: () => void;
}) {
  const orgPlan = useAuthStore((s) => s.user?.organization?.plan);
  const [fullName, setFullName] = useState(user.full_name);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [role, setRole] = useState<UserRole>(user.role);
  const [isActive, setIsActive] = useState(user.is_active);
  const [password, setPassword] = useState("");

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <Label>Nome</Label>
        <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label>Telefone</Label>
        <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label>Perfil</Label>
        <Select value={role} onValueChange={(v) => setRole((v as UserRole) ?? role)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(ROLE_LABELS) as UserRole[])
              .filter(
                (r) =>
                  r !== "financeiro" || planHasModule(orgPlan, "financeiro"),
              )
              .map((r) => (
              <SelectItem key={r} value={r}>
                {ROLE_LABELS[r]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">{ROLE_DESCRIPTIONS[role]}</p>
      </div>
      <div className="space-y-2">
        <Label>Nova senha (opcional)</Label>
        <Input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Deixe em branco para manter"
        />
      </div>
      <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
        <Label>Usuário ativo</Label>
        <Switch checked={isActive} onCheckedChange={setIsActive} />
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button
          disabled={loading}
          onClick={() =>
            onSave({
              full_name: fullName,
              phone: phone || null,
              role,
              is_active: isActive,
              ...(password ? { password } : {}),
            })
          }
        >
          Salvar
        </Button>
      </DialogFooter>
    </div>
  );
}

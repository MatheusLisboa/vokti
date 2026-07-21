"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  getHomePathForRole,
  getRequiredPermissionForPath,
  hasPermission,
} from "@/lib/permissions";
import {
  getPlan,
  getRequiredPlanModuleForPath,
  planHasModule,
} from "@/lib/plans";
import { useAuthStore } from "@/stores";

/** Redireciona se o perfil ou o plano não permitir a rota atual. */
export function RoutePermissionGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const role = useAuthStore((s) => s.user?.role);
  const planId = useAuthStore((s) => s.user?.organization?.plan);

  useEffect(() => {
    if (!role) return;

    const required = getRequiredPermissionForPath(pathname);
    if (required && !hasPermission(role, required)) {
      router.replace(getHomePathForRole(role, planId));
      return;
    }

    const planModule = getRequiredPlanModuleForPath(pathname);
    if (planModule && !planHasModule(planId, planModule)) {
      const needed = getPlan(
        planModule === "financeiro" || planModule === "contratos" ? "pro" : "starter",
      );
      toast.error(`Módulo disponível a partir do plano ${needed.name}`);
      router.replace(getHomePathForRole(role, planId));
    }
  }, [pathname, role, planId, router]);

  if (!role) return children;

  const required = getRequiredPermissionForPath(pathname);
  if (required && !hasPermission(role, required)) {
    return null;
  }

  const planModule = getRequiredPlanModuleForPath(pathname);
  if (planModule && !planHasModule(planId, planModule)) {
    return null;
  }

  return <>{children}</>;
}

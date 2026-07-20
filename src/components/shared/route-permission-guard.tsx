"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  getHomePathForRole,
  getRequiredPermissionForPath,
  hasPermission,
} from "@/lib/permissions";
import { useAuthStore } from "@/stores";

/** Redireciona se o perfil não tiver permissão para a rota atual. */
export function RoutePermissionGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const role = useAuthStore((s) => s.user?.role);

  useEffect(() => {
    if (!role) return;
    const required = getRequiredPermissionForPath(pathname);
    if (!required) return;
    if (!hasPermission(role, required)) {
      router.replace(getHomePathForRole(role));
    }
  }, [pathname, role, router]);

  if (!role) return children;

  const required = getRequiredPermissionForPath(pathname);
  if (required && !hasPermission(role, required)) {
    return null;
  }

  return <>{children}</>;
}

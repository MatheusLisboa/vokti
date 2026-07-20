"use client";

import { hasPermission, type Permission } from "@/lib/permissions";
import { useAuthStore } from "@/stores";

export function usePermission(permission: Permission): boolean {
  const role = useAuthStore((s) => s.user?.role);
  if (!role) return false;
  return hasPermission(role, permission);
}

export function PermissionGate({
  permission,
  children,
  fallback = null,
}: {
  permission: Permission;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  const allowed = usePermission(permission);
  if (!allowed) return <>{fallback}</>;
  return <>{children}</>;
}

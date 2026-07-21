"use client";

import { hasPermission, type Permission } from "@/lib/permissions";
import {
  planHasFeature,
  planHasModule,
  type PlanFeature,
  type PlanModule,
} from "@/lib/plans";
import { useAuthStore } from "@/stores";

export function usePermission(permission: Permission): boolean {
  const role = useAuthStore((s) => s.user?.role);
  if (!role) return false;
  return hasPermission(role, permission);
}

export function usePlanModule(module: PlanModule): boolean {
  const plan = useAuthStore((s) => s.user?.organization?.plan);
  return planHasModule(plan, module);
}

export function usePlanFeature(feature: PlanFeature): boolean {
  const plan = useAuthStore((s) => s.user?.organization?.plan);
  return planHasFeature(plan, feature);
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

export function PlanModuleGate({
  module,
  children,
  fallback = null,
}: {
  module: PlanModule;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  const allowed = usePlanModule(module);
  if (!allowed) return <>{fallback}</>;
  return <>{children}</>;
}

export function PlanFeatureGate({
  feature,
  children,
  fallback = null,
}: {
  feature: PlanFeature;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  const allowed = usePlanFeature(feature);
  if (!allowed) return <>{fallback}</>;
  return <>{children}</>;
}

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore, useUIStore } from "@/stores";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { AppHeader } from "@/components/layout/app-header";
import { RoutePermissionGuard } from "@/components/shared/route-permission-guard";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/lib/supabase/client";

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isPlatformAdmin = useAuthStore((s) => s.isPlatformAdmin);
  const user = useAuthStore((s) => s.user);
  const initializing = useAuthStore((s) => s.initializing);
  const initialize = useAuthStore((s) => s.initialize);
  const setUser = useAuthStore((s) => s.setUser);
  const collapsed = useUIStore((s) => s.sidebarCollapsed);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void initialize().finally(() => setReady(true));

    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === "SIGNED_OUT" || !session) {
        setUser(null);
        return;
      }
      if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
        await initialize();
      }
    });

    return () => subscription.unsubscribe();
  }, [initialize, setUser]);

  useEffect(() => {
    if (!ready || initializing) return;
    if (!isAuthenticated) {
      router.replace("/login");
      return;
    }
    if (isPlatformAdmin && user && !user.organization_id) {
      router.replace("/superadmin");
    }
  }, [ready, initializing, isAuthenticated, isPlatformAdmin, user, router]);

  if (!ready || initializing || !isAuthenticated || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex w-full max-w-md flex-col gap-3 p-6">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-4 w-64" />
          <Skeleton className="mt-4 h-32 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (isPlatformAdmin && !user.organization_id) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Skeleton className="h-32 w-64 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <AppSidebar />
      <div
        className={cn(
          "flex min-h-screen flex-col transition-[padding] duration-300",
          collapsed ? "pl-[68px]" : "pl-64",
        )}
      >
        <AppHeader />
        <main className="flex-1 p-4 sm:p-6">
          <RoutePermissionGuard>{children}</RoutePermissionGuard>
        </main>
      </div>
    </div>
  );
}

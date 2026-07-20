"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Building2,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Moon,
  Shield,
  Sun,
  Users,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthStore } from "@/stores";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/superadmin", label: "Overview", icon: LayoutDashboard },
  { href: "/superadmin/organizacoes", label: "Organizações", icon: Building2 },
  { href: "/superadmin/planos", label: "Planos", icon: CreditCard },
  { href: "/superadmin/usuarios", label: "Usuários", icon: Users },
];

export function SuperAdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const initialize = useAuthStore((s) => s.initialize);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isPlatformAdmin = useAuthStore((s) => s.isPlatformAdmin);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const initializing = useAuthStore((s) => s.initializing);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void initialize().finally(() => setReady(true));
  }, [initialize]);

  useEffect(() => {
    if (!ready || initializing) return;
    if (!isAuthenticated) {
      router.replace("/login");
      return;
    }
    if (!isPlatformAdmin) {
      router.replace("/dashboard");
    }
  }, [ready, initializing, isAuthenticated, isPlatformAdmin, router]);

  if (!ready || initializing || !isAuthenticated || !isPlatformAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="w-full max-w-sm space-y-3 p-6">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-32 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <aside className="fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
        <div className="flex h-14 items-center border-b border-sidebar-border px-4">
          <Logo inverted product />
        </div>
        <div className="px-3 py-3">
          <div className="flex items-center gap-2 rounded-lg bg-amber-500/15 px-2.5 py-2 text-xs font-medium text-amber-300">
            <Shield className="size-3.5 shrink-0" />
            Super Admin SaaS
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-0.5 px-2">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/superadmin"
                ? pathname === "/superadmin"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors",
                  active
                    ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground",
                )}
              >
                <Icon className="size-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-sidebar-border p-3">
          <p className="truncate px-1 text-xs text-sidebar-foreground/60">{user?.email}</p>
          <Button
            variant="ghost"
            size="sm"
            className="mt-2 w-full justify-start text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground"
            onClick={() => {
              void logout();
              window.location.assign("/login");
            }}
          >
            <LogOut className="size-4" />
            Sair
          </Button>
        </div>
      </aside>
      <main className="pl-60">
        <div className="flex items-center justify-between border-b border-border bg-card/80 px-6 py-3 backdrop-blur">
          <h1 className="text-sm font-medium text-muted-foreground">
            Console da plataforma
          </h1>
          <Button
            variant="ghost"
            size="icon-sm"
            className="relative"
            aria-label="Alternar tema"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          >
            <Sun className="size-4 scale-100 rotate-0 transition-all dark:scale-0 dark:-rotate-90" />
            <Moon className="absolute size-4 scale-0 rotate-90 transition-all dark:scale-100 dark:rotate-0" />
          </Button>
        </div>
        <div className="p-6">{children}</div>
      </main>
    </div>
  );
}

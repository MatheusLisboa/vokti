"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Calculator,
  Calendar,
  ChevronLeft,
  ClipboardList,
  Cpu,
  FileText,
  HardHat,
  LayoutDashboard,
  Package,
  Settings,
  Shield,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { OrgBrand } from "@/components/brand/org-brand";
import { NAV_ITEMS } from "@/lib/constants";
import { getHomePathForRole, hasPermission, type Permission } from "@/lib/permissions";
import { planHasModule, type PlanModule } from "@/lib/plans";
import { useAuthStore, useUIStore } from "@/stores";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ScrollArea } from "@/components/ui/scroll-area";

const ICONS: Record<string, LucideIcon> = {
  LayoutDashboard,
  Users,
  Cpu,
  ClipboardList,
  Calendar,
  HardHat,
  Calculator,
  Wallet,
  FileText,
  Package,
  Shield,
  Settings,
};

export function AppSidebar() {
  const pathname = usePathname();
  const collapsed = useUIStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useUIStore((s) => s.toggleSidebar);
  const user = useAuthStore((s) => s.user);
  const role = user?.role ?? "administrador";
  const home = getHomePathForRole(role);
  const org = user?.organization;

  const items = NAV_ITEMS.filter((item) => {
    if (!hasPermission(role, item.permission as Permission)) return false;
    if (item.planModule && !planHasModule(org?.plan, item.planModule as PlanModule)) {
      return false;
    }
    return true;
  });

  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-40 flex flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-300",
        collapsed ? "w-[68px]" : "w-64",
      )}
    >
      <div className="flex h-14 items-center justify-between gap-1 border-b border-sidebar-border px-3">
        <Link href={home} className="flex min-w-0 flex-1 items-center overflow-hidden">
          <OrgBrand
            name={org?.name}
            logoUrl={org?.logo_url}
            collapsed={collapsed}
            inverted
          />
        </Link>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={toggleSidebar}
          className="shrink-0 text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
        >
          <ChevronLeft
            className={cn("size-4 transition-transform", collapsed && "rotate-180")}
          />
        </Button>
      </div>

      <ScrollArea className="flex-1 px-2 py-3">
        <nav className="flex flex-col gap-0.5">
          {items.map((item) => {
            const Icon = ICONS[item.icon] ?? LayoutDashboard;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);

            const link = (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground",
                  collapsed && "justify-center px-0",
                )}
              >
                <Icon className="size-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.title}</span>}
              </Link>
            );

            if (collapsed) {
              return (
                <Tooltip key={item.href}>
                  <TooltipTrigger asChild>{link}</TooltipTrigger>
                  <TooltipContent side="right">{item.title}</TooltipContent>
                </Tooltip>
              );
            }

            return link;
          })}
        </nav>
      </ScrollArea>

      {!collapsed && (
        <div className="border-t border-sidebar-border p-3">
          <div className="rounded-xl bg-sidebar-accent/80 px-3 py-2.5">
            <p className="truncate text-xs font-medium text-sidebar-foreground">
              {org?.name ?? "VoktiERP"}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-sidebar-foreground/60">
              {org?.plan
                ? `Plano ${org.plan}`
                : org?.slug
                  ? `@${org.slug}`
                  : "Multi-tenant"}
            </p>
          </div>
        </div>
      )}
    </aside>
  );
}

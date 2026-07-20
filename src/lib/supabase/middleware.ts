import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { getHomePathForRole } from "@/lib/permissions";
import {
  orgAllowsTenantAccess,
  resolveOrgAccessStatus,
} from "@/lib/org-subscription";
import type { UserRole } from "@/types";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    return supabaseResponse;
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  const isAuthRoute =
    pathname.startsWith("/login") || pathname.startsWith("/esqueci-senha");
  const isSuperAdminRoute = pathname.startsWith("/superadmin");
  const isPublic =
    isAuthRoute ||
    pathname.startsWith("/offline") ||
    pathname.startsWith("/assinatura") ||
    pathname.startsWith("/manifest") ||
    pathname.startsWith("/icons") ||
    pathname === "/sw.js" ||
    pathname === "/favicon.png" ||
    pathname === "/favicon.ico" ||
    pathname === "/icon.svg" ||
    pathname.startsWith("/api/");

  let isPlatformAdmin = false;
  let hasTenantProfile = false;
  let tenantRole: UserRole | null = null;
  let orgBlocked: "expirado" | "suspenso" | null = null;

  if (user && serviceKey) {
    const admin = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const [{ data: pa }, { data: profile }] = await Promise.all([
      admin.from("platform_admins").select("user_id").eq("user_id", user.id).maybeSingle(),
      admin
        .from("profiles")
        .select("id, role, organization_id")
        .eq("id", user.id)
        .maybeSingle(),
    ]);
    isPlatformAdmin = !!pa;
    hasTenantProfile = !!profile;
    tenantRole = (profile?.role as UserRole | undefined) ?? null;

    if (profile?.organization_id && !isPlatformAdmin) {
      const { data: org } = await admin
        .from("organizations")
        .select("id, status, plan_expires_at")
        .eq("id", profile.organization_id)
        .maybeSingle();

      if (org) {
        const status = resolveOrgAccessStatus(org);
        if (
          status === "expirado" &&
          org.status !== "expirado" &&
          org.status !== "suspenso"
        ) {
          await admin
            .from("organizations")
            .update({ status: "expirado" })
            .eq("id", org.id);
        }
        if (!orgAllowsTenantAccess({ ...org, status })) {
          orgBlocked = status === "suspenso" ? "suspenso" : "expirado";
        }
      }
    }
  } else if (user) {
    const { data: pa } = await supabase
      .from("platform_admins")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();
    isPlatformAdmin = !!pa;
    const { data: profile } = await supabase
      .from("profiles")
      .select("id, role")
      .eq("id", user.id)
      .maybeSingle();
    hasTenantProfile = !!profile;
    tenantRole = (profile?.role as UserRole | undefined) ?? null;
  }

  const homePath =
    isPlatformAdmin && !hasTenantProfile
      ? "/superadmin"
      : tenantRole
        ? getHomePathForRole(tenantRole)
        : "/dashboard";

  if (!user && !isPublic && pathname !== "/") {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    redirectUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(redirectUrl);
  }

  if (user && orgBlocked && !isPublic && !isAuthRoute) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/assinatura";
    redirectUrl.searchParams.set("motivo", orgBlocked);
    return NextResponse.redirect(redirectUrl);
  }

  if (user && isAuthRoute) {
    if (orgBlocked) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/assinatura";
      redirectUrl.searchParams.set("motivo", orgBlocked);
      return NextResponse.redirect(redirectUrl);
    }
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = isPlatformAdmin ? "/superadmin" : homePath;
    return NextResponse.redirect(redirectUrl);
  }

  if (user && isSuperAdminRoute && !isPlatformAdmin) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = homePath;
    return NextResponse.redirect(redirectUrl);
  }

  if (
    user &&
    isPlatformAdmin &&
    !hasTenantProfile &&
    !isSuperAdminRoute &&
    !isPublic &&
    pathname !== "/"
  ) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/superadmin";
    return NextResponse.redirect(redirectUrl);
  }

  return supabaseResponse;
}

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Profile } from "@/types";
import { createClient } from "@/lib/supabase/client";
import { getHomePathForRole } from "@/lib/permissions";

export type AuthUser = Profile & {
  is_platform_admin: boolean;
  organization?: {
    id: string;
    name: string;
    slug: string;
    logo_url: string | null;
    plan?: string | null;
    status?: string | null;
    plan_expires_at?: string | null;
  } | null;
};

interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isPlatformAdmin: boolean;
  rememberMe: boolean;
  initializing: boolean;
  login: (
    email: string,
    password: string,
    remember: boolean,
  ) => Promise<{ ok: boolean; error?: string; redirectTo?: string }>;
  logout: () => Promise<void>;
  setUser: (user: AuthUser | null) => void;
  initialize: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

async function fetchAuthUser(
  accessToken?: string,
): Promise<{ user: AuthUser | null; error?: string; code?: string }> {
  const headers: HeadersInit = {};
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }
  const res = await fetch("/api/auth/me", {
    credentials: "include",
    headers,
  });
  const json = (await res.json().catch(() => ({}))) as {
    user?: AuthUser;
    error?: string;
    code?: string;
  };
  if (!res.ok) {
    return {
      user: null,
      error: json.error ?? (res.status === 401 ? "Não autenticado" : "Falha ao carregar perfil"),
      code: json.code,
    };
  }
  return { user: (json.user as AuthUser) ?? null };
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      isPlatformAdmin: false,
      rememberMe: true,
      initializing: true,

      initialize: async () => {
        try {
          const { user: authUser } = await fetchAuthUser();
          set({
            user: authUser,
            isAuthenticated: !!authUser,
            isPlatformAdmin: !!authUser?.is_platform_admin,
            initializing: false,
          });
        } catch {
          set({
            user: null,
            isAuthenticated: false,
            isPlatformAdmin: false,
            initializing: false,
          });
        }
      },

      refreshProfile: async () => {
        const { user: authUser } = await fetchAuthUser();
        if (authUser) {
          set({
            user: authUser,
            isAuthenticated: true,
            isPlatformAdmin: authUser.is_platform_admin,
          });
        }
      },

      login: async (email, password, remember) => {
        try {
          const supabase = createClient();
          const { data, error } = await supabase.auth.signInWithPassword({
            email: email.toLowerCase().trim(),
            password,
          });

          if (error || !data.user || !data.session?.access_token) {
            return {
              ok: false,
              error: error?.message ?? "E-mail ou senha inválidos",
            };
          }

          // Usa o access_token logo após o login — cookies SSR podem ainda não estar prontos
          const {
            user: authUser,
            error: profileError,
            code: profileCode,
          } = await fetchAuthUser(data.session.access_token);

          if (!authUser) {
            if (profileCode === "ORG_EXPIRED" || profileCode === "ORG_SUSPENDED") {
              set({
                user: null,
                isAuthenticated: false,
                isPlatformAdmin: false,
                initializing: false,
              });
              return {
                ok: true,
                redirectTo: `/assinatura?motivo=${
                  profileCode === "ORG_SUSPENDED" ? "suspenso" : "expirado"
                }`,
              };
            }
            await supabase.auth.signOut({ scope: "local" });
            return {
              ok: false,
              error:
                profileError ??
                "Conta autenticada, mas sem perfil de tenant e sem Super Admin.",
            };
          }

          set({
            user: authUser,
            isAuthenticated: true,
            isPlatformAdmin: authUser.is_platform_admin,
            rememberMe: remember,
            initializing: false,
          });

          return {
            ok: true,
            redirectTo: authUser.is_platform_admin
              ? "/superadmin"
              : getHomePathForRole(authUser.role, authUser.organization?.plan),
          };
        } catch (err) {
          return {
            ok: false,
            error: err instanceof Error ? err.message : "Falha no login",
          };
        }
      },

      logout: async () => {
        // Limpa UI imediatamente — signOut segue em paralelo
        set({
          user: null,
          isAuthenticated: false,
          isPlatformAdmin: false,
          initializing: false,
        });
        try {
          const supabase = createClient();
          void supabase.auth.signOut({ scope: "local" });
        } catch {
          // ignore
        }
      },

      setUser: (user) =>
        set({
          user,
          isAuthenticated: !!user,
          isPlatformAdmin: !!user?.is_platform_admin,
        }),
    }),
    {
      name: "hashtag-auth",
      partialize: (state) => ({
        rememberMe: state.rememberMe,
      }),
    },
  ),
);

interface UIState {
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  setSidebarCollapsed: (v: boolean) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
    }),
    { name: "hashtag-ui" },
  ),
);

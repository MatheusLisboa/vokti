"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion } from "framer-motion";
import { Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import { toast } from "sonner";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuthStore } from "@/stores";
import Link from "next/link";
import { getHomePathForRole } from "@/lib/permissions";

const loginSchema = z.object({
  email: z.string().email("Informe um e-mail válido"),
  password: z.string().min(4, "Mínimo de 4 caracteres"),
  remember: z.boolean(),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const login = useAuthStore((s) => s.login);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const initialize = useAuthStore((s) => s.initialize);
  const [showPassword, setShowPassword] = useState(false);
  const [ready, setReady] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
      remember: true,
    },
  });

  const remember = watch("remember");

  useEffect(() => {
    void initialize().finally(() => setReady(true));
  }, [initialize]);

  useEffect(() => {
    if (ready && isAuthenticated) {
      const state = useAuthStore.getState();
      if (state.isPlatformAdmin) {
        window.location.replace("/superadmin");
        return;
      }
      if (state.user?.role) {
        window.location.replace(
          getHomePathForRole(state.user.role, state.user.organization?.plan),
        );
        return;
      }
      window.location.replace("/dashboard");
    }
  }, [ready, isAuthenticated]);

  const onSubmit = async (data: LoginForm) => {
    const result = await login(data.email, data.password, data.remember);
    if (!result.ok) {
      toast.error(result.error ?? "Falha no login");
      return;
    }
    toast.success("Bem-vindo ao VoktiERP");
    window.location.assign(result.redirectTo ?? "/dashboard");
  };

  return (
    <div className="relative flex min-h-screen overflow-hidden bg-[#0F172A]">
      {/* Background */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_-20%,rgba(37,99,235,0.45),transparent)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_50%_40%_at_90%_80%,rgba(96,165,250,0.15),transparent)]" />
        <div
          className="absolute inset-0 opacity-[0.035]"
          style={{
            backgroundImage:
              "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />
      </div>

      <div className="relative z-10 flex w-full flex-col items-center justify-center px-4 py-12">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="mb-8 flex flex-col items-center text-center"
        >
          <Logo inverted product size="lg" className="mb-4" />
          <p className="mt-3 max-w-sm text-sm text-slate-400">
            ERP em nuvem para operar sua empresa com clareza — usuários, processos e dados no mesmo lugar.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-[400px] rounded-2xl border border-white/10 bg-white/95 p-6 shadow-2xl shadow-black/40 backdrop-blur-xl dark:bg-slate-950/90 sm:p-8"
        >
          <div className="mb-6">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">
              Entrar na plataforma
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Acesse com suas credenciais corporativas
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">E-mail</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  className="h-10 pl-9"
                  placeholder="voce@empresa.com.br"
                  {...register("email")}
                />
              </div>
              {errors.email && (
                <p className="text-xs text-destructive">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Senha</Label>
                <Link
                  href="/esqueci-senha"
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Esqueci a senha
                </Link>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  className="h-10 pr-10 pl-9"
                  placeholder="••••••••"
                  {...register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="text-xs text-destructive">{errors.password.message}</p>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Checkbox
                id="remember"
                checked={remember}
                onCheckedChange={(v) => setValue("remember", v === true)}
              />
              <Label htmlFor="remember" className="font-normal text-muted-foreground">
                Lembrar acesso neste dispositivo
              </Label>
            </div>

            <motion.div whileTap={{ scale: 0.98 }}>
              <Button type="submit" className="h-10 w-full" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Entrando…
                  </>
                ) : (
                  "Entrar"
                )}
              </Button>
            </motion.div>
          </form>
        </motion.div>

        <p className="mt-8 text-center text-xs text-slate-500">
          © {new Date().getFullYear()} VoktiERP · Todos os direitos reservados
        </p>
      </div>
    </div>
  );
}

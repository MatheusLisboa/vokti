"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/stores";

function AssinaturaContent() {
  const router = useRouter();
  const params = useSearchParams();
  const motivo = params.get("motivo") ?? "expirado";
  const logout = useAuthStore((s) => s.logout);

  useEffect(() => {
    // Garante que não fique sessão “meio autenticada” no shell do app
  }, []);

  const title =
    motivo === "suspenso" ? "Organização suspensa" : "Plano expirado";
  const description =
    motivo === "suspenso"
      ? "O acesso deste tenant foi suspenso. Fale com o suporte da plataforma."
      : "O ciclo de 30 dias terminou. O acesso fica bloqueado até o superadmin confirmar a renovação.";

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#0F172A] px-4">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_50%_-10%,rgba(37,99,235,0.35),transparent)]" />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-white/10 bg-white/95 p-8 text-center shadow-2xl dark:bg-slate-950/90">
        <div className="mb-6 flex justify-center">
          <Logo product />
        </div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{description}</p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button
            variant="outline"
            onClick={() => {
              void logout();
              router.replace("/login");
            }}
          >
            Sair
          </Button>
          <Button onClick={() => router.replace("/login")}>Ir para o login</Button>
        </div>
      </div>
    </div>
  );
}

export default function AssinaturaPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#0F172A] text-white">
          Carregando…
        </div>
      }
    >
      <AssinaturaContent />
    </Suspense>
  );
}

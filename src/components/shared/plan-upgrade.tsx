"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import { getPlan, type PlanFeature, type PlanModule, minPlanForFeature, minPlanForModule } from "@/lib/plans";
import { cn } from "@/lib/utils";

export function PlanUpgradeCallout({
  module,
  feature,
  className,
}: {
  module?: PlanModule;
  feature?: PlanFeature;
  className?: string;
}) {
  const needed = module
    ? getPlan(minPlanForModule(module))
    : feature
      ? getPlan(minPlanForFeature(feature))
      : getPlan("pro");

  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm",
        className,
      )}
    >
      <Lock className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-300" />
      <div>
        <p className="font-medium text-amber-900 dark:text-amber-200">
          Recurso do plano {needed.name}
        </p>
        <p className="mt-0.5 text-amber-800/90 dark:text-amber-200/80">
          Seu plano atual não inclui este acesso. Peça ao superadmin o upgrade para{" "}
          <span className="font-semibold">{needed.name}</span>
          {needed.priceLabel !== "Sob consulta" ? ` (${needed.priceLabel}/mês)` : ""}.
        </p>
      </div>
    </div>
  );
}

export function PlanLimitBanner({
  used,
  limit,
  label,
  className,
}: {
  used: number;
  limit: number | null;
  label: string;
  className?: string;
}) {
  if (limit === null) return null;
  const atLimit = used >= limit;
  if (!atLimit && used / limit < 0.8) return null;

  return (
    <div
      className={cn(
        "rounded-xl border px-4 py-3 text-sm",
        atLimit
          ? "border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200"
          : "border-border bg-muted/40 text-muted-foreground",
        className,
      )}
    >
      {atLimit ? (
        <p>
          Limite de <strong>{label}</strong> do plano atingido ({used}/{limit}). Remova
          registros ou peça upgrade ao superadmin.
        </p>
      ) : (
        <p>
          Uso de {label}: {used}/{limit}.{" "}
          <Link href="/configuracoes" className="underline underline-offset-2">
            Ver plano
          </Link>
        </p>
      )}
    </div>
  );
}

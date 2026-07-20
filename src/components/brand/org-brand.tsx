"use client";

import { useState } from "react";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";

type OrgBrandProps = {
  name?: string | null;
  logoUrl?: string | null;
  collapsed?: boolean;
  inverted?: boolean;
  className?: string;
};

/**
 * Logo do tenant na sidebar — responsivo (expande/colapsa) com fallback Vokti.
 */
export function OrgBrand({
  name,
  logoUrl,
  collapsed = false,
  inverted = true,
  className,
}: OrgBrandProps) {
  const [failed, setFailed] = useState(false);
  const showCustom = !!logoUrl && !failed;

  if (!showCustom) {
    return collapsed ? (
      <Logo variant="mark" showWordmark={false} inverted={inverted} className={className} />
    ) : (
      <Logo inverted={inverted} className={cn("[&_span]:text-sidebar-foreground", className)} />
    );
  }

  if (collapsed) {
    return (
      <span
        className={cn(
          "flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/10 p-1",
          className,
        )}
      >
        <img
          src={logoUrl}
          alt={name ? `Logo ${name}` : "Logo da organização"}
          className="max-h-full max-w-full object-contain"
          onError={() => setFailed(true)}
        />
      </span>
    );
  }

  return (
    <span
      className={cn(
        "flex h-9 w-full max-w-[168px] min-w-0 items-center overflow-hidden",
        className,
      )}
    >
      <img
        src={logoUrl}
        alt={name ? `Logo ${name}` : "Logo da organização"}
        className="max-h-9 w-auto max-w-full object-contain object-left"
        onError={() => setFailed(true)}
      />
    </span>
  );
}

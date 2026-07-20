import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  showWordmark?: boolean;
  /** full = mark + text · mark = só ícone · wordmark = só texto */
  variant?: "full" | "mark" | "wordmark";
  inverted?: boolean;
  /** No login: VoktiERP; em sidebars: Vokti + ERP */
  product?: boolean;
  size?: "sm" | "md" | "lg";
}

const MARK_SIZE = {
  sm: "size-7",
  md: "size-8",
  lg: "size-11",
} as const;

/**
 * Marca Vokti — ícone geométrico limpo (V) + wordmark.
 */
export function Logo({
  className,
  showWordmark = true,
  variant = "full",
  inverted = false,
  product = false,
  size = "md",
}: LogoProps) {
  const showMark = variant === "full" || variant === "mark";
  const showText = (variant === "full" || variant === "wordmark") && showWordmark;

  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      {showMark && (
        <svg
          viewBox="0 0 40 40"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={cn("shrink-0", MARK_SIZE[size])}
          aria-hidden
        >
          <rect
            width="40"
            height="40"
            rx="11"
            className={inverted ? "fill-white" : "fill-[#0F172A] dark:fill-white"}
          />
          {/* V geométrico — dois planos limpos */}
          <path
            d="M12 11.5h5.2L20 22.2 22.8 11.5H28L20.4 29.5h-0.8L12 11.5Z"
            className={inverted ? "fill-[#2563EB]" : "fill-[#3B82F6] dark:fill-[#2563EB]"}
          />
          {/* Acento de módulo (ERP) */}
          <rect
            x="26.5"
            y="25.5"
            width="5"
            height="5"
            rx="1.2"
            className={inverted ? "fill-[#0F172A]" : "fill-[#60A5FA] dark:fill-[#0F172A]"}
          />
        </svg>
      )}
      {showText && (
        <div className="flex flex-col leading-none">
          {product ? (
            <span
              className={cn(
                "font-semibold tracking-tight",
                size === "lg" ? "text-2xl" : size === "sm" ? "text-sm" : "text-[17px]",
                inverted ? "text-white" : "text-foreground",
              )}
            >
              Vokti
              <span className={inverted ? "text-[#93C5FD]" : "text-primary"}>ERP</span>
            </span>
          ) : (
            <>
              <span
                className={cn(
                  "font-semibold tracking-tight",
                  size === "lg" ? "text-xl" : size === "sm" ? "text-sm" : "text-[15px]",
                  inverted ? "text-white" : "text-foreground",
                )}
              >
                Vokti
              </span>
              <span
                className={cn(
                  "text-[10px] font-semibold tracking-[0.14em]",
                  inverted ? "text-white/65" : "text-muted-foreground",
                )}
              >
                ERP
              </span>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function LogoMark({ className }: { className?: string }) {
  return <Logo variant="mark" showWordmark={false} className={className} />;
}

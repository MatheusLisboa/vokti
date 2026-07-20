import { Badge } from "@/components/ui/badge";
import {
  FINANCIAL_STATUS_LABELS,
  QUOTE_STATUS_COLORS,
  QUOTE_STATUS_LABELS,
  SERVICE_ORDER_STATUS_COLORS,
  SERVICE_ORDER_STATUS_LABELS,
} from "@/lib/constants";
import type { FinancialStatus, QuoteStatus, ServiceOrderStatus } from "@/types";
import { cn } from "@/lib/utils";

const toneClasses = {
  default: "bg-primary/10 text-primary border-primary/20",
  secondary: "bg-secondary text-secondary-foreground border-transparent",
  destructive: "bg-destructive/10 text-destructive border-destructive/20",
  outline: "bg-transparent text-foreground border-border",
  success:
    "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20",
  warning:
    "bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/20",
  info: "bg-sky-500/10 text-sky-800 dark:text-sky-300 border-sky-500/20",
} as const;

interface StatusBadgeProps {
  status: ServiceOrderStatus | FinancialStatus | QuoteStatus | string;
  kind?: "os" | "financial" | "orcamento" | "custom";
  label?: string;
  className?: string;
}

export function StatusBadge({ status, kind = "os", label, className }: StatusBadgeProps) {
  let tone: keyof typeof toneClasses = "secondary";
  let text = label ?? status;

  if (kind === "os" && status in SERVICE_ORDER_STATUS_LABELS) {
    const s = status as ServiceOrderStatus;
    tone = SERVICE_ORDER_STATUS_COLORS[s];
    text = SERVICE_ORDER_STATUS_LABELS[s];
  } else if (kind === "financial" && status in FINANCIAL_STATUS_LABELS) {
    const s = status as FinancialStatus;
    text = FINANCIAL_STATUS_LABELS[s];
    tone =
      s === "pago"
        ? "success"
        : s === "atrasado"
          ? "destructive"
          : s === "cancelado"
            ? "outline"
            : "warning";
  } else if (kind === "orcamento" && status in QUOTE_STATUS_LABELS) {
    const s = status as QuoteStatus;
    tone = QUOTE_STATUS_COLORS[s];
    text = QUOTE_STATUS_LABELS[s];
  }

  return (
    <Badge
      variant="outline"
      className={cn("font-medium capitalize", toneClasses[tone], className)}
    >
      {text}
    </Badge>
  );
}

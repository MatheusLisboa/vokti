import { Badge } from "@/components/ui/badge";
import { getPlan, type PlanId } from "@/lib/plans";
import { cn } from "@/lib/utils";

const PLAN_STYLES: Record<PlanId, string> = {
  starter:
    "border-slate-400/50 bg-slate-500/10 text-slate-700 dark:border-slate-500/40 dark:text-slate-200",
  pro: "border-blue-500/40 bg-blue-500/10 text-blue-700 dark:bg-blue-500/15 dark:text-blue-200",
  enterprise:
    "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200",
};

export function PlanBadge({
  plan,
  className,
}: {
  plan?: string | null;
  className?: string;
}) {
  const def = getPlan(plan);
  return (
    <Badge
      variant="outline"
      className={cn("capitalize", PLAN_STYLES[def.id], className)}
    >
      {def.name}
    </Badge>
  );
}

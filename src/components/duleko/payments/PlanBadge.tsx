import { Crown, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { PLAN_NAME } from "@/lib/plans";
import { cn } from "@/lib/utils";
import type { PlanId } from "@/lib/types";

/**
 * A worker's paid plan, as a small pill (9000): Standard in sky, Premium
 * in amber. Nothing for Free, so most cards stay as they were.
 */
export function PlanBadge({ plan, className }: { plan: PlanId | null | undefined; className?: string }) {
  const { t } = useI18n();
  if (!plan || plan === "free") return null;
  const premium = plan === "premium";
  const Icon = premium ? Crown : Sparkles;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-1.5 py-px text-[10px] font-semibold leading-4",
        premium ? "bg-amber-100 text-amber-800" : "bg-sky-100 text-sky-800",
        className,
      )}
    >
      <Icon className="h-2.5 w-2.5" aria-hidden />
      {t(PLAN_NAME[plan])}
    </span>
  );
}

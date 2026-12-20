import { Link } from "@tanstack/react-router";
import { ChevronRight, Phone, TriangleAlert } from "lucide-react";
import { usePlanAccount } from "@/hooks/use-plan-account";
import { useI18n } from "@/lib/i18n";
import { CAN_BUY_PLANS, callsLeft } from "@/lib/plans";
import { cn, formatNumber } from "@/lib/utils";

/** Calls left at which the reminder starts showing. */
const LOW = 2;

/**
 * A one-line reminder on Home and Work when a worker's direct calls for
 * this plan year are nearly or all used, leading to Plans. Says nothing
 * otherwise, nor to someone hiring or on Premium. In the Android app it
 * only states the calls, with no "see plans" (no buying there).
 */
export function PlanNudge({ className }: { className?: string }) {
  const { t, lang } = useI18n();
  const account = usePlanAccount();
  const a = account.data;
  if (!a || !a.offers_work) return null;

  const left = callsLeft(a);
  if (left == null || left > LOW) return null;
  const out = left === 0;

  return (
    <Link
      to="/plans"
      className={cn(
        "flex items-center gap-3 rounded-2xl border px-3.5 py-3 transition-colors",
        out ? "border-red-200 bg-red-50 hover:bg-red-100/70" : "border-amber-200 bg-amber-50 hover:bg-amber-100/70",
        className,
      )}
    >
      <span
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
          out ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800",
        )}
      >
        {out ? <TriangleAlert className="h-4.5 w-4.5" aria-hidden /> : <Phone className="h-4.5 w-4.5" aria-hidden />}
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block text-sm font-semibold", out ? "text-red-900" : "text-amber-900")}>
          {out ? t("planNudgeOut") : left === 1 ? t("planNudgeOne") : t("planNudgeLow", { count: formatNumber(left, lang) })}
        </span>
        {CAN_BUY_PLANS && (
          <span className={cn("block text-xs", out ? "text-red-800/80" : "text-amber-800/80")}>{t("planNudgeHint")}</span>
        )}
      </span>
      <ChevronRight className={cn("h-4 w-4 shrink-0", out ? "text-red-400" : "text-amber-500")} aria-hidden />
    </Link>
  );
}

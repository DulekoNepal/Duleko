import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronRight, Crown, Phone, ShieldCheck, Sparkles, Users, Wallet, type LucideIcon } from "lucide-react";
import { PaymentMethodsManager, paymentMethodsKey } from "@/components/duleko/payments/PaymentMethodsManager";
import { SectionCard } from "@/components/duleko/ProfileParts";
import { ListGroup, ListRow } from "@/components/duleko/SettingsList";
import { usePlanAccount } from "@/hooks/use-plan-account";
import { useSession } from "@/hooks/use-session";
import { useI18n } from "@/lib/i18n";
import { PLAN_NAME, callsLeft } from "@/lib/plans";
import { listPaymentMethods } from "@/lib/queries";
import { cn, formatDate, formatNumber, toDateKey } from "@/lib/utils";
import type { PlanId } from "@/lib/types";

const PLAN_ICON: Record<PlanId, LucideIcon> = { free: Users, standard: Sparkles, premium: Crown };
const PLAN_TONE: Record<PlanId, string> = {
  free: "bg-slate-100 text-slate-600",
  standard: "bg-sky-100 text-sky-800",
  premium: "bg-amber-100 text-amber-800",
};

/**
 * How people pay you, and your Duleko plan (9000 - it replaced the fee).
 * The accounts get the full width, so they sit two to a row on a wide
 * screen; the plan is a summary strip under them.
 */
export function PaymentsTab() {
  const { t } = useI18n();
  const { profile, user } = useSession();
  // The manager fetches the same list; this only reads it for the count.
  const methods = useQuery({
    queryKey: paymentMethodsKey(profile?.id ?? null),
    queryFn: () => listPaymentMethods(profile!.id),
    enabled: Boolean(profile),
  });
  if (!profile || !user) return null;

  return (
    <div className="space-y-3 md:space-y-4">
      <SectionCard compact icon={Wallet} title={t("payDetailsTitle")} badge={methods.data?.length || undefined}>
        <p className="-mt-1 mb-4 max-w-2xl text-xs leading-relaxed text-slate-500">{t("payDetailsHint")}</p>
        <div className="@container">
          <PaymentMethodsManager owner={profile.id} folder={user.id} />
        </div>
        <p className="mt-4 flex gap-2.5 rounded-xl bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-900 ring-1 ring-amber-200/80 dark:ring-amber-200/20">
          <ShieldCheck className="mt-px h-4 w-4 shrink-0" aria-hidden />
          {t("paySafety")}
        </p>
      </SectionCard>

      <PlanSummary isStaff={Boolean(profile.staff_role)} />
    </div>
  );
}

/**
 * Your plan at a glance: which, until when, and this plan year's calls,
 * with the way to the Plans page (and, for staff, to checking payments).
 */
function PlanSummary({ isStaff }: { isStaff: boolean }) {
  const { t, lang } = useI18n();
  const plan = usePlanAccount();
  const a = plan.data;

  // Before 9000 is applied (or offline) it's just the shortcut, as before.
  if (!a) {
    if (plan.isPending) return <div className="skeleton h-24 rounded-2xl" />;
    return (
      <ListGroup title={t("plansGroupTitle")}>
        <ListRow icon={Crown} title={t("planShortcut")} hint={t("plansSubtitle")} to="/plans" />
        {isStaff && <ListRow icon={Wallet} title={t("staffPlansTitle")} hint={t("staffPlansShortcutHint")} to="/staff/plans" />}
      </ListGroup>
    );
  }

  const Icon = PLAN_ICON[a.plan];
  const left = callsLeft(a);
  const share = a.calls_limit ? Math.min(1, a.calls_used / a.calls_limit) : 0;
  const until = a.staff_premium
    ? t("planStaffForever")
    : a.ends_at
      ? t("planUntil", { date: formatDate(toDateKey(new Date(a.ends_at)), lang) })
      : t("planFreeForever");

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-surface shadow-sm" aria-label={t("plansGroupTitle")}>
      <div className="flex flex-col gap-4 p-3.5 sm:p-4 @2xl:flex-row @2xl:items-center @2xl:gap-6">
        <div className="flex min-w-0 items-center gap-3 @2xl:w-72 @2xl:shrink-0">
          <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", PLAN_TONE[a.plan])}>
            <Icon className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{t("plansGroupTitle")}</p>
            <p className="text-base font-bold leading-snug text-slate-900">{t(PLAN_NAME[a.plan])}</p>
            <p className="text-xs leading-snug text-slate-500">{until}</p>
          </div>
          <Link
            to="/plans"
            className="-mr-1 inline-flex h-9 shrink-0 items-center gap-0.5 rounded-xl px-2 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-50 @2xl:hidden"
          >
            {t("planNudgeHint")}
            <ChevronRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>

        {a.offers_work ? (
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3">
              <p className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-slate-600">
                <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
                {a.calls_limit == null
                  ? t("planCallsUsedUnlimited", { used: formatNumber(a.calls_used, lang) })
                  : t("planCallsUsed", { used: formatNumber(a.calls_used, lang), limit: formatNumber(a.calls_limit, lang) })}
              </p>
              {left != null && (
                <p className={cn("shrink-0 text-xs font-semibold", left === 0 ? "text-red-600" : "text-slate-900")}>
                  {left === 1 ? t("planCallsLeftOne") : t("planCallsLeftShort", { count: formatNumber(left, lang) })}
                </p>
              )}
            </div>
            {a.calls_limit != null && (
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                <div
                  className={cn("h-full rounded-full", left === 0 ? "bg-red-500" : share >= 0.8 ? "bg-amber-500" : "bg-brand-600")}
                  style={{ width: `${Math.round(share * 100)}%` }}
                />
              </div>
            )}
          </div>
        ) : (
          <p className="min-w-0 flex-1 text-xs leading-relaxed text-slate-500">{t("plansSubtitle")}</p>
        )}

        <Link
          to="/plans"
          className="hidden h-9 shrink-0 items-center gap-1 rounded-xl border border-slate-300 bg-surface px-3 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 @2xl:inline-flex"
        >
          {t("planNudgeHint")}
          <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>

      {isStaff && (
        <Link
          to="/staff/plans"
          className="flex items-center gap-3 border-t border-slate-100 px-3.5 py-3 transition-colors hover:bg-slate-50 sm:px-4"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
            <Wallet className="h-4 w-4" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-slate-900">{t("staffPlansTitle")}</span>
            <span className="block truncate text-xs text-slate-500">{t("staffPlansShortcutHint")}</span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
        </Link>
      )}
    </section>
  );
}

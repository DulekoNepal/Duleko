import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  Check,
  CircleCheck,
  Crown,
  Hourglass,
  Info,
  Minus,
  Phone,
  Receipt,
  Sparkles,
  TriangleAlert,
  Users,
  type LucideIcon,
} from "lucide-react";
import { AppHeader, PageContainer } from "@/components/duleko/Layout";
import { SectionCard } from "@/components/duleko/ProfileParts";
import { PlanBadge } from "@/components/duleko/payments/PlanBadge";
import { PlanPaymentDialog } from "@/components/duleko/payments/PlanPaymentDialog";
import { paymentMethodsKey } from "@/components/duleko/payments/PaymentMethodsManager";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardSkeleton, ErrorState } from "@/components/ui/states";
import { useGuestMode } from "@/hooks/use-guest-mode";
import { planAccountKey, usePlanAccount } from "@/hooks/use-plan-account";
import { useSession } from "@/hooks/use-session";
import { useToast } from "@/hooks/use-toast";
import { useI18n, type StringKey } from "@/lib/i18n";
import { CAN_BUY_PLANS, PLAN_FEATURES, PLAN_NAME, PLAN_ORDER, callsLeft } from "@/lib/plans";
import {
  listPaymentMethods,
  listPlanPayments,
  listPlanPrices,
  sendPlanPayment,
  withdrawPlanPayment,
  type PlanPaymentInput,
} from "@/lib/queries";
import { errorMessage } from "@/lib/supabase";
import { cn, formatDate, formatMoney, formatNumber, relativeTime, toDateKey } from "@/lib/utils";
import type { FeePaymentStatus, PaidPlanId, PlanAccount, PlanId, PlanPayment, PlanPrice } from "@/lib/types";

const PAYMENT_STATUS: Record<FeePaymentStatus, { label: StringKey; tone: "warning" | "success" | "danger" }> = {
  reported: { label: "planStatusReported", tone: "warning" },
  confirmed: { label: "planStatusConfirmed", tone: "success" },
  rejected: { label: "planStatusRejected", tone: "danger" },
};

const PLAN_ICON: Record<PlanId, LucideIcon> = { free: Users, standard: Sparkles, premium: Crown };

/** A timestamp's day in this device's time zone, for formatDate. */
function dayOf(iso: string): string {
  return toDateKey(new Date(iso));
}

/** A payment answered in the last two weeks still gets its banner. */
const RECENT_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * Worker plans (9000): your plan and calls, the three plans side by
 * side, and - on the website only - paying for one. In the Android app
 * the page shows the same plans with no prices or pay buttons (see
 * CAN_BUY_PLANS). Guests can look at the plans too. Duleko staff are
 * always on Premium (9300), so they see the plans with no buttons.
 */
export function PlansScreen() {
  const { t, lang } = useI18n();
  const { profile, user } = useSession();
  const { requestSignIn } = useGuestMode();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [paying, setPaying] = useState<PaidPlanId | null>(null);
  const [sent, setSent] = useState(false);

  const prices = useQuery({ queryKey: ["plan-prices"], queryFn: listPlanPrices, staleTime: 60 * 60_000 });
  const account = usePlanAccount();
  const payments = useQuery({
    queryKey: ["plan-payments", profile?.id],
    queryFn: () => listPlanPayments(profile!.id),
    // Payments, and their amounts, are a website matter: the Android app shows no prices.
    enabled: Boolean(profile?.id) && CAN_BUY_PLANS,
  });
  const dulekoAccounts = useQuery({
    queryKey: paymentMethodsKey(null),
    queryFn: () => listPaymentMethods(null),
    enabled: Boolean(profile?.id) && CAN_BUY_PLANS,
  });

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: planAccountKey(profile?.id) });
    void queryClient.invalidateQueries({ queryKey: ["plan-payments", profile?.id] });
  }

  const send = useMutation({
    mutationFn: ({ input, proof }: { input: PlanPaymentInput; proof: File | null }) =>
      sendPlanPayment(user!.id, profile!.id, input, proof),
    onSuccess: () => {
      refresh();
      // The dialog stays open to say the team is checking it.
      setSent(true);
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  const withdraw = useMutation({
    mutationFn: (payment: PlanPayment) => withdrawPlanPayment(payment),
    onSuccess: () => {
      refresh();
      toast(t("planWithdrawn"));
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  const a = account.data ?? null;
  // Duleko staff are always on Premium (9300): no buttons to pay or pick.
  const staff = Boolean(a?.staff_premium);
  const waiting = payments.data?.find((p) => p.status === "reported") ?? null;
  const latest = payments.data?.[0] ?? null;
  const answered =
    latest && latest.status !== "reported" && latest.reviewed_at && Date.now() - +new Date(latest.reviewed_at) < RECENT_MS
      ? latest
      : null;
  const priceOf = (plan: PlanId) => prices.data?.find((p) => p.plan === plan);

  function choose(plan: PaidPlanId) {
    if (!profile) {
      requestSignIn();
      return;
    }
    setPaying(plan);
  }

  return (
    <>
      <AppHeader title={t("plansTitle")} subtitle={t("plansSubtitle")} />
      <PageContainer className="space-y-3 md:space-y-4">
        {waiting && <WaitingBanner payment={waiting} onWithdraw={() => withdraw.mutate(waiting)} busy={withdraw.isPending} />}
        {!waiting && answered && <AnsweredBanner payment={answered} account={a} />}

        {profile &&
          (account.isError ? (
            <ErrorState message={t("planLoadFailed")} onRetry={() => account.refetch()} retryLabel={t("retry")} />
          ) : !a ? (
            <CardSkeleton count={1} />
          ) : (
            <YourPlan account={a} />
          ))}

        {prices.isError ? (
          <ErrorState message={errorMessage(prices.error)} onRetry={() => prices.refetch()} retryLabel={t("retry")} />
        ) : !prices.data ? (
          <CardSkeleton count={3} />
        ) : (
          <div className="@container">
            <div className="grid grid-cols-1 gap-3 @2xl:grid-cols-3 @2xl:items-stretch">
              {PLAN_ORDER.map((plan) => {
                const price = priceOf(plan);
                if (!price) return null;
                return (
                  <PlanCard
                    key={plan}
                    price={price}
                    current={a?.plan === plan}
                    action={
                      !CAN_BUY_PLANS || plan === "free" || staff ? null : (
                        <Button
                          className="w-full"
                          variant={plan === "premium" ? "primary" : "outline"}
                          disabled={Boolean(waiting)}
                          onClick={() => choose(plan)}
                        >
                          {!profile
                            ? t("planGuestCta")
                            : a?.plan === plan
                              ? t("planRenew", { plan: t(PLAN_NAME[plan]) })
                              : t("planChoose", { plan: t(PLAN_NAME[plan]) })}
                        </Button>
                      )
                    }
                  />
                );
              })}
            </div>
          </div>
        )}

        <p className="flex gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs leading-relaxed text-slate-600">
          <Info className="mt-px h-4 w-4 shrink-0 text-slate-400" aria-hidden />
          {t("planWhatIsCall")}
        </p>

        {profile && Boolean(payments.data?.length) && (
          <SectionCard compact icon={Receipt} title={t("planPaymentsTitle")} badge={payments.data?.length || undefined}>
            <ul className="divide-y divide-slate-100">
              {payments.data!.map((p) => (
                <li key={p.id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900">
                      {t("planPaymentLine", { plan: t(PLAN_NAME[p.plan]), amount: formatMoney(p.amount, lang) })}
                    </p>
                    <p className="break-words text-xs text-slate-500">
                      {[p.paid_to_label ?? t("planCash"), formatDate(dayOf(p.created_at), lang)].join(" · ")}
                    </p>
                    {p.status === "rejected" && p.rejection_reason && (
                      <p className="mt-1 text-xs text-red-700">{p.rejection_reason}</p>
                    )}
                    {p.proof_url && (
                      <a
                        href={p.proof_url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-block text-xs font-medium text-brand-700 hover:underline"
                      >
                        {t("planScreenshot")}
                      </a>
                    )}
                  </div>
                  <Badge tone={PAYMENT_STATUS[p.status].tone}>{t(PAYMENT_STATUS[p.status].label)}</Badge>
                </li>
              ))}
            </ul>
          </SectionCard>
        )}
      </PageContainer>

      {CAN_BUY_PLANS && profile && (
        <PlanPaymentDialog
          plan={paying}
          price={paying ? priceOf(paying)?.price ?? 0 : 0}
          current={a}
          accounts={dulekoAccounts.data ?? []}
          saving={send.isPending}
          sent={sent}
          onClose={() => {
            setPaying(null);
            setSent(false);
          }}
          onSubmit={(input, proof) => send.mutate({ input, proof })}
        />
      )}
    </>
  );
}

/** Your plan: which one, until when, and this plan year's calls. */
function YourPlan({ account: a }: { account: PlanAccount }) {
  const { t, lang } = useI18n();
  const Icon = PLAN_ICON[a.plan];
  const left = callsLeft(a);
  const out = left === 0;
  const share = a.calls_limit ? Math.min(1, a.calls_used / a.calls_limit) : 0;

  return (
    <section className="rounded-2xl border border-slate-200 bg-surface p-4 shadow-sm sm:p-5">
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
            a.plan === "premium" ? "bg-amber-100 text-amber-800" : a.plan === "standard" ? "bg-sky-100 text-sky-800" : "bg-slate-100 text-slate-600",
          )}
        >
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-slate-500">{t("planYoursTitle")}</p>
          <p className="flex flex-wrap items-center gap-2 text-lg font-bold text-slate-900">
            {t(PLAN_NAME[a.plan])}
            <PlanBadge plan={a.plan} />
          </p>
          <p className="text-xs text-slate-500">
            {a.staff_premium
              ? t("planStaffForever")
              : a.ends_at
                ? t("planUntil", { date: formatDate(dayOf(a.ends_at), lang) })
                : t("planFreeForever")}
          </p>
          {a.next && (
            <p className="mt-0.5 text-xs font-medium text-sky-800">
              {t("planNextPaid", { plan: t(PLAN_NAME[a.next.plan]), date: formatDate(dayOf(a.next.starts_at), lang) })}
            </p>
          )}
          {a.last_ended && (
            <p className="mt-0.5 text-xs text-slate-500">
              {t("planLastEnded", { plan: t(PLAN_NAME[a.last_ended.plan]), date: formatDate(dayOf(a.last_ended.ended_at), lang) })}
            </p>
          )}
        </div>
      </div>

      {!a.offers_work ? (
        <p className="mt-4 rounded-xl bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-600">
          {t("planHiringNote")}{" "}
          <Link to="/profile" search={{ tab: "settings" }} className="font-semibold text-brand-700 hover:underline">
            {t("settings")}
          </Link>
        </p>
      ) : (
        <div className="mt-4">
          <div className="flex items-baseline justify-between gap-3">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <Phone className="h-3.5 w-3.5 text-slate-400" aria-hidden />
              {a.calls_limit == null
                ? t("planCallsUsedUnlimited", { used: formatNumber(a.calls_used, lang) })
                : t("planCallsUsed", { used: formatNumber(a.calls_used, lang), limit: formatNumber(a.calls_limit, lang) })}
            </p>
          </div>
          {a.calls_limit != null && (
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden>
              <div
                className={cn("h-full rounded-full", out ? "bg-red-500" : share >= 0.8 ? "bg-amber-500" : "bg-brand-600")}
                style={{ width: `${Math.round(share * 100)}%` }}
              />
            </div>
          )}
          <p className="mt-1.5 text-[11px] text-slate-500">
            {[
              // Staff have no plan year: like Free, a rolling 12 months.
              a.plan === "free" || a.staff_premium
                ? t("planCallsSinceFree")
                : t("planCallsSince", { date: formatDate(dayOf(a.window_start), lang) }),
              a.calls_bonus > 0 ? t("planCallsBonus", { count: formatNumber(a.calls_bonus, lang) }) : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {out && (
            <p className="mt-3 flex gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-900">
              <TriangleAlert className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
              {t("planCallsOut")}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

/** One plan in the comparison: price (website only), calls and what it comes with. */
function PlanCard({ price, current, action }: { price: PlanPrice; current: boolean; action: React.ReactNode }) {
  const { t, lang } = useI18n();
  const Icon = PLAN_ICON[price.plan];
  const premium = price.plan === "premium";
  return (
    <section
      className={cn(
        "flex flex-col rounded-2xl border bg-surface p-4 shadow-sm",
        premium ? "border-amber-300 ring-1 ring-amber-200" : current ? "border-brand-300" : "border-slate-200",
      )}
    >
      <div className="flex items-center gap-2.5">
        <span
          className={cn(
            "flex h-9 w-9 items-center justify-center rounded-xl",
            premium ? "bg-amber-100 text-amber-800" : price.plan === "standard" ? "bg-sky-100 text-sky-800" : "bg-slate-100 text-slate-600",
          )}
        >
          <Icon className="h-4.5 w-4.5" aria-hidden />
        </span>
        <p className="flex-1 text-base font-bold text-slate-900">{t(PLAN_NAME[price.plan])}</p>
        {current && <Badge tone="brand">{t("planCurrent")}</Badge>}
      </div>
      {CAN_BUY_PLANS && (
        <p className="mt-3 text-2xl font-bold tabular-nums text-slate-900">
          {price.price > 0 ? t("planPriceYear", { price: formatMoney(price.price, lang) }) : t("planPriceFree")}
        </p>
      )}
      <ul className="mt-3 flex-1 space-y-2 text-sm">
        <li className="flex items-start gap-2 font-semibold text-slate-900">
          <Phone className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" aria-hidden />
          {price.calls_per_year == null
            ? t("planCallsUnlimited")
            : t("planCallsYear", { count: formatNumber(price.calls_per_year, lang) })}
        </li>
        {PLAN_FEATURES.map((f) => {
          const has = f.plans.includes(price.plan);
          return (
            <li key={f.key} className={cn("flex items-start gap-2", has ? "text-slate-700" : "text-slate-400")}>
              {has ? (
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-green-600" aria-hidden />
              ) : (
                <Minus className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              )}
              {t(f.key)}
            </li>
          );
        })}
      </ul>
      {action && <div className="mt-4">{action}</div>}
    </section>
  );
}

function WaitingBanner({ payment, onWithdraw, busy }: { payment: PlanPayment; onWithdraw: () => void; busy: boolean }) {
  const { t, lang } = useI18n();
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-sky-200 bg-sky-50 px-3.5 py-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-800">
        <Hourglass className="h-4.5 w-4.5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-sky-900">{t("planWaitingTitle")}</p>
        <p className="text-xs leading-relaxed text-sky-900/80">
          {t("planWaitingText", {
            amount: formatMoney(payment.amount, lang),
            plan: t(PLAN_NAME[payment.plan]),
            when: relativeTime(payment.created_at, lang),
          })}
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={onWithdraw}
          className="mt-1 text-xs font-medium text-sky-800 hover:text-red-600"
        >
          {t("planWithdraw")}
        </button>
      </div>
    </div>
  );
}

function AnsweredBanner({ payment, account }: { payment: PlanPayment; account: PlanAccount | null }) {
  const { t, lang } = useI18n();
  const confirmed = payment.status === "confirmed";
  const until = account?.next?.plan === payment.plan ? account.next.ends_at : account?.plan === payment.plan ? account.ends_at : null;
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-2xl border px-3.5 py-3",
        confirmed ? "border-green-200 bg-green-50" : "border-red-200 bg-red-50",
      )}
    >
      <span
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
          confirmed ? "bg-green-100 text-green-800" : "bg-red-100 text-red-700",
        )}
      >
        {confirmed ? <CircleCheck className="h-4.5 w-4.5" aria-hidden /> : <TriangleAlert className="h-4.5 w-4.5" aria-hidden />}
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn("text-sm font-semibold", confirmed ? "text-green-900" : "text-red-900")}>
          {t(confirmed ? "planConfirmedTitle" : "planRejectedTitle")}
        </p>
        <p className={cn("text-xs leading-relaxed", confirmed ? "text-green-900/80" : "text-red-900/80")}>
          {confirmed
            ? t("planConfirmedText", {
                amount: formatMoney(payment.amount, lang),
                plan: t(PLAN_NAME[payment.plan]),
                date: until ? formatDate(dayOf(until), lang) : "",
              })
            : [t("planRejectedText", { amount: formatMoney(payment.amount, lang) }), payment.rejection_reason]
                .filter(Boolean)
                .join(" ")}
        </p>
      </div>
    </div>
  );
}

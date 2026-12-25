import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Activity,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  Clock,
  Crown,
  Flag,
  Handshake,
  IdCard,
  KeyRound,
  Landmark,
  ListTodo,
  Megaphone,
  Pin,
  ShieldCheck,
  TrendingUp,
  UserPen,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { ListCard, ListRow } from "@/components/duleko/SettingsList";
import { Segmented } from "@/components/ui/segmented";
import { useSession } from "@/hooks/use-session";
import { ACTIVITY_ROWS } from "@/lib/activity";
import { useI18n, type StringKey } from "@/lib/i18n";
import {
  countKycQueue,
  countNewInvestorInterests,
  countPinResetsWaiting,
  getActivityStats,
  getStaffPlanOverview,
  listOpenReports,
} from "@/lib/queries";
import { countProfileChangesWaiting } from "@/lib/profile-changes";
import { cn, formatMoney, formatNumber } from "@/lib/utils";
import type { StaffRole } from "@/lib/types";

const ROLE_LABEL: Record<StaffRole, StringKey> = {
  moderator: "moderatorRoleLabel",
  admin: "adminRoleLabel",
  technical_admin: "technicalAdminRoleLabel",
};

/** The numbers worth a glance every day; the rest live on Activity. */
const GLANCE_KEYS = ["active", "verified", "completed", "calls", "deals_npr"] as const;

type StaffRoute =
  | "/staff/verify"
  | "/staff/changes"
  | "/moderation"
  | "/staff/plans"
  | "/staff/deals"
  | "/staff/pins"
  | "/staff/investors";

/** One kind of work that waits on staff, and the screen that clears it. */
interface QueueItem {
  key: string;
  icon: LucideIcon;
  label: string;
  hint: string;
  /** undefined while it loads. */
  count: number | undefined;
  to: StaffRoute;
}

/**
 * Profile > Staff: one place to start a shift. A hello and how much is
 * waiting; then only the work that's waiting, busiest first, with the rest
 * folded into one "all clear" line; how Duleko is doing; and every staff
 * tool in three groups. The queries share their keys with those screens,
 * so whatever was loaded here is already there when they open, and the
 * other way round.
 */
export function StaffTab() {
  const { t } = useI18n();
  const { profile } = useSession();
  const isStaff = Boolean(profile?.staff_role);

  const kyc = useQuery({ queryKey: ["kyc-queue-count"], queryFn: countKycQueue, enabled: isStaff });
  const reports = useQuery({ queryKey: ["open-reports"], queryFn: listOpenReports, enabled: isStaff });
  const stats = useQuery({ queryKey: ["activity-stats"], queryFn: getActivityStats, enabled: isStaff });
  // Worker plans (9000): payments waiting, and who is on a paid plan.
  const plans = useQuery({ queryKey: ["staff-plan-overview"], queryFn: getStaffPlanOverview, enabled: isStaff });
  const investors = useQuery({ queryKey: ["investor-interests-new"], queryFn: countNewInvestorInterests, enabled: isStaff });
  const pinResets = useQuery({ queryKey: ["pin-resets-waiting"], queryFn: countPinResetsWaiting, enabled: isStaff });
  // Name and age changes to check (9400).
  const changes = useQuery({ queryKey: ["profile-changes-waiting"], queryFn: countProfileChangesWaiting, enabled: isStaff });

  if (!profile?.staff_role) return null;

  // A count that failed to load reads as nothing waiting, so one broken
  // query can't keep the whole list on its skeleton.
  const count = (q: { data?: number; isError: boolean }) => (q.isError ? 0 : q.data);
  const planPayments = plans.isError ? 0 : plans.data ? plans.data.waiting + plans.data.old_fee_payments : undefined;
  const disputed = stats.isError ? 0 : stats.data?.disputed_deals;

  const queue: QueueItem[] = [
    { key: "kyc", icon: IdCard, label: t("staffQueueKyc"), hint: t("staffQueueKycHint"), count: count(kyc), to: "/staff/verify" },
    {
      key: "changes",
      icon: UserPen,
      label: t("staffQueueChanges"),
      hint: t("staffQueueChangesHint"),
      count: count(changes),
      to: "/staff/changes",
    },
    {
      key: "reports",
      icon: Flag,
      label: t("staffQueueReports"),
      hint: t("staffQueueReportsHint"),
      count: reports.isError ? 0 : reports.data?.length,
      to: "/moderation",
    },
    {
      key: "payments",
      icon: Wallet,
      label: t("staffQueuePlanPayments"),
      hint: t("staffQueuePlanPaymentsHint"),
      // Plan payments, plus any fee payment sent before the fee ended.
      count: planPayments,
      to: "/staff/plans",
    },
    {
      key: "deals",
      icon: Handshake,
      label: t("staffQueueDeals"),
      hint: t("staffQueueDealsHint"),
      // Only disputes nobody has settled yet (8400) - this can reach "All clear".
      count: disputed,
      to: "/staff/deals",
    },
    { key: "pins", icon: KeyRound, label: t("pinResetsTitle"), hint: t("staffQueuePinsHint"), count: count(pinResets), to: "/staff/pins" },
    {
      key: "investors",
      icon: TrendingUp,
      label: t("investorsTitle"),
      hint: t("staffQueueInvestorsHint"),
      count: count(investors),
      to: "/staff/investors",
    },
  ];
  const counts = Object.fromEntries(queue.map((q) => [q.key, q.count ?? 0])) as Record<string, number>;

  return (
    <div className="space-y-3 md:space-y-4">
      <StaffHello role={profile.staff_role} name={profile.full_name} queue={queue} />
      <NeedsAttention queue={queue} waitingDeals={stats.data?.waiting_deals ?? 0} />
      <NumbersCard stats={stats.data} paidPlans={plans.data ? plans.data.standard + plans.data.premium : undefined} />

      {/* Every staff tool, in three groups side by side once there's room. */}
      <div className="grid grid-cols-1 gap-3 md:gap-4 @3xl:grid-cols-3 @3xl:items-start">
        <ListCard icon={Users} title={t("staffGroupMembers")}>
          <ToolRow icon={ShieldCheck} title={t("moderation")} hint={t("staffToolModerationHint")} to="/moderation" count={counts.reports} />
          <ToolRow icon={IdCard} title={t("kycQueueTitle")} hint={t("kycQueueSubtitle")} to="/staff/verify" count={counts.kyc} />
          <ToolRow icon={UserPen} title={t("changesTitle")} hint={t("staffToolChangesHint")} to="/staff/changes" count={counts.changes} />
          <ToolRow icon={KeyRound} title={t("pinResetsTitle")} hint={t("staffToolPinResetsHint")} to="/staff/pins" count={counts.pins} />
        </ListCard>
        <ListCard icon={Landmark} title={t("staffGroupMoney")}>
          <ToolRow icon={Wallet} title={t("staffPlansTitle")} hint={t("staffPlansShortcutHint")} to="/staff/plans" count={counts.payments} />
          <ToolRow icon={Handshake} title={t("dealsTitle")} hint={t("staffToolDealsHint")} to="/staff/deals" count={counts.deals} />
          <ToolRow icon={TrendingUp} title={t("investorsTitle")} hint={t("staffToolInvestorsHint")} to="/staff/investors" count={counts.investors} />
        </ListCard>
        <ListCard icon={Megaphone} title={t("staffGroupDuleko")}>
          <ToolRow icon={Activity} title={t("activityShortcut")} hint={t("staffToolActivityHint")} to="/staff/activity" />
          <ToolRow icon={Pin} title={t("noticeBoard")} hint={t("staffToolNoticesHint")} to="/notices" />
        </ListCard>
      </div>
    </div>
  );
}

/** Namaste, who you are here, and how much is waiting - at a glance. */
function StaffHello({ role, name, queue }: { role: StaffRole; name: string; queue: QueueItem[] }) {
  const { t, lang } = useI18n();
  const loaded = queue.every((q) => q.count !== undefined);
  const waiting = queue.reduce((sum, q) => sum + (q.count ?? 0), 0);
  const first = name.trim().split(/\s+/)[0] || name;

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-surface shadow-sm">
      <div className="flex items-center gap-3 p-3.5 sm:gap-4 sm:p-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
          <ShieldCheck className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{t("staffDashboard")}</p>
          <p className="truncate text-base font-bold leading-snug text-slate-900 sm:text-lg">{t("staffHello", { name: first })}</p>
          <p className="text-xs leading-snug text-slate-500">{t("staffSignedInAs", { role: t(ROLE_LABEL[role]) })}</p>
        </div>
        <div className="shrink-0 text-right" aria-live="polite">
          {!loaded ? (
            <span className="skeleton block h-8 w-14 rounded-lg" aria-hidden />
          ) : waiting > 0 ? (
            <>
              <p className="text-2xl font-bold tabular-nums leading-none text-slate-900 sm:text-3xl">{formatNumber(waiting, lang)}</p>
              <p className="mt-1 max-w-[6.5rem] text-[11px] font-medium leading-tight text-slate-500">{t("staffWaitingLabel")}</p>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <CheckCircle2 className="h-4 w-4 text-green-600" aria-hidden />
              {t("staffAllClear")}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}

/**
 * Only the work that's waiting, busiest first, each opening the screen
 * that clears it. Whatever has nothing waiting folds into one line of
 * small links underneath; with nothing waiting at all, the card says so.
 */
function NeedsAttention({ queue, waitingDeals }: { queue: QueueItem[]; waitingDeals: number }) {
  const { t, lang } = useI18n();
  const loading = queue.filter((q) => q.count === undefined);
  const busy = queue.filter((q) => (q.count ?? 0) > 0).sort((a, b) => b.count! - a.count!);
  const clear = queue.filter((q) => q.count === 0);
  const disputed = queue.find((q) => q.key === "deals")?.count ?? 0;

  return (
    <ListCard icon={ListTodo} title={t("staffNeedsAttention")}>
      <div className="p-3.5 pt-2.5">
        {busy.length === 0 && loading.length === 0 ? (
          <div className="flex items-center gap-3 rounded-xl bg-slate-50 px-3.5 py-3 ring-1 ring-inset ring-slate-200/70">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-green-600" aria-hidden />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900">{t("staffAllClear")}</p>
              <p className="text-xs text-slate-600">{t("staffAllClearHint")}</p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 @xl:grid-cols-2 @3xl:grid-cols-3">
            {busy.map(({ key, icon: Icon, label, hint, count, to }) => (
              <Link
                key={key}
                to={to}
                className="group flex min-w-0 items-center gap-3 rounded-xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-200/70 transition-colors hover:bg-slate-100 hover:ring-slate-300"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface text-slate-500 ring-1 ring-slate-200">
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-slate-900">{label}</span>
                  <span className="block text-[11px] leading-snug text-slate-500 sm:text-xs">{hint}</span>
                  {/* Deals still waiting on the worker aren't staff's to do - just worth knowing. */}
                  {key === "deals" && waitingDeals > 0 && (
                    <span className="mt-0.5 block text-[11px] font-medium leading-snug text-slate-600">
                      {t("staffQueueDealsWaiting", { count: formatNumber(waitingDeals, lang) })}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-xl font-bold tabular-nums leading-none text-slate-900">{formatNumber(count!, lang)}</span>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
            ))}
            {loading.map((q) => (
              <span key={q.key} className="skeleton h-[60px] rounded-xl" aria-hidden />
            ))}
          </div>
        )}

        {clear.length > 0 && busy.length + loading.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="mr-0.5 text-[11px] font-semibold text-slate-500">{t("staffAllClear")}:</span>
            {clear.map(({ key, label, to }) => (
              <Link
                key={key}
                to={to}
                className="inline-flex h-7 items-center gap-1 rounded-full border border-slate-200 bg-surface px-2.5 text-[11px] font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-green-600" aria-hidden />
                {label}
              </Link>
            ))}
          </div>
        )}

        {/* No disputes, but deals still waiting on a worker: worth knowing, not staff's to do. */}
        {disputed === 0 && waitingDeals > 0 && (
          <Link
            to="/staff/deals"
            className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:underline"
          >
            <Clock className="h-3.5 w-3.5" aria-hidden />
            {waitingDeals === 1
              ? t("staffDealsWaitingOne")
              : t("staffDealsWaitingOnly", { count: formatNumber(waitingDeals, lang) })}
          </Link>
        )}
      </div>
    </ListCard>
  );
}

/**
 * How Duleko is doing, last 30 days or all time: one card of numbers split
 * by hairlines, each opening the people and records behind it.
 */
function NumbersCard({
  stats,
  paidPlans,
}: {
  stats: Awaited<ReturnType<typeof getActivityStats>> | undefined;
  paidPlans: number | undefined;
}) {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [range, setRange] = useState<"last_30_days" | "all_time">("last_30_days");
  const numbers = stats?.[range];

  const cells: { key: string; icon: LucideIcon; label: string; value: string; open: () => void }[] = [
    ...GLANCE_KEYS.map((key) => {
      const row = ACTIVITY_ROWS.find((r) => r.key === key)!;
      const value = numbers?.[key];
      return {
        key,
        icon: row.icon,
        label: t(row.label),
        value: value == null ? "…" : row.money ? formatMoney(value, lang) : formatNumber(value, lang),
        open: () =>
          navigate({
            to: "/staff/activity/$kind",
            params: { kind: key },
            search: range === "last_30_days" ? { range } : {},
          }),
      };
    }),
    {
      key: "plans",
      icon: Crown,
      label: t("staffPaidPlans"),
      value: paidPlans == null ? "…" : formatNumber(paidPlans, lang),
      open: () => navigate({ to: "/staff/plans" }),
    },
  ];

  return (
    <ListCard
      icon={BarChart3}
      title={t("siteStatsEyebrow")}
      action={
        <Segmented
          label={t("activityTitle")}
          options={[
            { value: "last_30_days", label: t("activityLast30") },
            { value: "all_time", label: t("activityAllTime") },
          ]}
          value={range}
          onChange={(next) => setRange(next)}
        />
      }
    >
      <div className="mt-2 grid grid-cols-2 gap-px border-y border-slate-100 bg-slate-100 @xl:grid-cols-3 @3xl:grid-cols-6">
        {cells.map(({ key, icon: Icon, label, value, open }) => (
          <button
            key={key}
            type="button"
            onClick={open}
            className="group flex min-w-0 flex-col justify-between gap-2 bg-surface p-3 text-left transition-colors hover:bg-slate-50 sm:p-3.5"
          >
            <span className="flex min-w-0 items-start gap-1.5">
              <Icon className="mt-px h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
              <span className="min-w-0 text-[11px] font-medium leading-snug text-slate-500 sm:text-xs">{label}</span>
            </span>
            <span className="truncate text-lg font-bold tabular-nums leading-none text-slate-900 sm:text-xl">{value}</span>
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
        <p className="min-w-0 text-[11px] text-slate-500">{t("staffAtAGlanceHint")}</p>
        <Link to="/staff/activity" className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold text-brand-700 hover:text-brand-800">
          {t("seeAll")}
          <ChevronRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>
    </ListCard>
  );
}

/** A staff tool: what it is, what it's for, and how many wait there. */
function ToolRow({
  count,
  ...row
}: {
  icon: LucideIcon;
  title: string;
  hint: string;
  to: StaffRoute | "/staff/activity" | "/notices";
  count?: number;
}) {
  return <ListRow {...row} boxed trailing={count ? <CountChevron count={count} /> : undefined} />;
}

/** How many wait, in a small grey pill, where a tool row's chevron would be. */
function CountChevron({ count }: { count: number }) {
  const { lang } = useI18n();
  return (
    <span className="flex items-center gap-1">
      <span className="rounded-full bg-slate-100 px-1.5 text-[11px] font-semibold tabular-nums leading-[18px] text-slate-700">
        {formatNumber(count, lang)}
      </span>
      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-300" aria-hidden />
    </span>
  );
}

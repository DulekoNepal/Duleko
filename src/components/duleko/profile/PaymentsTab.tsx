import { Crown, ShieldCheck, Wallet } from "lucide-react";
import { PaymentMethodsManager } from "@/components/duleko/payments/PaymentMethodsManager";
import { SectionCard } from "@/components/duleko/ProfileParts";
import { ListGroup, ListRow } from "@/components/duleko/SettingsList";
import { usePlanAccount } from "@/hooks/use-plan-account";
import { useSession } from "@/hooks/use-session";
import { useI18n } from "@/lib/i18n";
import { PLAN_NAME, callsLeft } from "@/lib/plans";
import { formatNumber } from "@/lib/utils";

/**
 * How people pay you, and your Duleko plan (9000 - it replaced the fee).
 */
export function PaymentsTab() {
  const { t, lang } = useI18n();
  const { profile, user } = useSession();
  const plan = usePlanAccount();
  if (!profile || !user) return null;

  /** The plan row's hint: which plan, and calls left, once it's known. */
  function planHint(): string {
    const a = plan.data;
    if (!a) return t("plansSubtitle");
    const left = callsLeft(a);
    return t("planShortcutHint", {
      plan: t(PLAN_NAME[a.plan]),
      calls:
        left == null
          ? t("planCallsUnlimitedShort")
          : left === 1
            ? t("planCallsLeftOne")
            : t("planCallsLeftShort", { count: formatNumber(left, lang) }),
    });
  }

  return (
    <div className="space-y-3 md:space-y-4">
      <div className="grid grid-cols-1 gap-3 md:gap-4 @3xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] @3xl:items-start">
        <SectionCard compact icon={Wallet} title={t("payDetailsTitle")}>
          <p className="mb-3 text-xs leading-relaxed text-slate-500">{t("payDetailsHint")}</p>
          <div className="@container">
            <PaymentMethodsManager owner={profile.id} folder={user.id} />
          </div>
        </SectionCard>

        <div className="min-w-0 space-y-3 md:space-y-4">
          <ListGroup title={t("plansGroupTitle")}>
            <ListRow icon={Crown} title={t("planShortcut")} hint={planHint()} to="/plans" />
            {profile.staff_role && (
              <ListRow icon={Wallet} title={t("staffPlansTitle")} hint={t("staffPlansShortcutHint")} to="/staff/plans" />
            )}
          </ListGroup>

          <p className="flex gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-900">
            <ShieldCheck className="mt-px h-4 w-4 shrink-0" aria-hidden />
            {t("paySafety")}
          </p>
        </div>
      </div>
    </div>
  );
}

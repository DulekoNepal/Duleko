import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Check, Copy, ExternalLink, Mail, Phone, X } from "lucide-react";
import { BankLogo } from "./BankLogo";
import { PlanBadge } from "./PlanBadge";
import { VerifiedBadge } from "@/components/duleko/VerifiedBadge";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { CardSkeleton, ErrorState } from "@/components/ui/states";
import { useToast } from "@/hooks/use-toast";
import { methodTitle } from "@/lib/banks";
import { useI18n, type StringKey } from "@/lib/i18n";
import { PLAN_NAME } from "@/lib/plans";
import { getStaffPlanPayment } from "@/lib/queries";
import { copyLink } from "@/lib/share";
import { errorMessage } from "@/lib/supabase";
import { cn, formatClockTime, formatDate, formatMoney, formatNumber, locationShort, toDateKey } from "@/lib/utils";
import type { FeePaymentStatus, PlanPayment, StaffPlanPaymentDetails } from "@/lib/types";

const STATUS: Record<FeePaymentStatus, { key: StringKey; tone: "warning" | "success" | "danger" }> = {
  reported: { key: "staffPayStatusReported", tone: "warning" },
  confirmed: { key: "staffPayStatusConfirmed", tone: "success" },
  rejected: { key: "staffPayStatusRejected", tone: "danger" },
};

const plusYear = (iso: string) => {
  const d = new Date(iso);
  d.setFullYear(d.getFullYear() + 1);
  return d;
};

/**
 * Staff: everything about one plan payment (9200) - the payment itself,
 * the Duleko account it went into, the screenshot full size, who sent it
 * (with their phone and email), what confirming would do to their plan,
 * who checked it, and all their plan payments. Admins confirm or turn it
 * down from here too.
 */
export function StaffPaymentDetails({
  paymentId,
  canReview,
  confirming,
  onClose,
  onConfirm,
  onReject,
  onOpen,
}: {
  /** null = closed. */
  paymentId: string | null;
  canReview: boolean;
  confirming: boolean;
  onClose: () => void;
  onConfirm: (payment: PlanPayment) => void;
  onReject: (payment: PlanPayment) => void;
  /** Open another of this member's payments. */
  onOpen: (id: string) => void;
}) {
  const { t } = useI18n();
  const details = useQuery({
    queryKey: ["staff-plan-payment", paymentId],
    queryFn: () => getStaffPlanPayment(paymentId!),
    enabled: Boolean(paymentId),
  });
  const d = details.data;
  const waiting = d?.payment.status === "reported";

  return (
    <Dialog
      open={Boolean(paymentId)}
      onClose={onClose}
      title={t("staffPayDetails")}
      className="sm:max-w-3xl"
      footer={
        canReview && waiting && d ? (
          <>
            <Button variant="outline" onClick={() => onReject(d.payment)}>
              <X className="h-4 w-4" aria-hidden />
              {t("staffReject")}
            </Button>
            <Button loading={confirming} onClick={() => onConfirm(d.payment)}>
              <Check className="h-4 w-4" aria-hidden />
              {t("staffConfirm")}
            </Button>
          </>
        ) : (
          <Button variant="outline" onClick={onClose}>
            {t("close")}
          </Button>
        )
      }
    >
      {details.isError ? (
        <ErrorState message={errorMessage(details.error)} onRetry={() => details.refetch()} retryLabel={t("retry")} />
      ) : !d || d.payment.id !== paymentId ? (
        <CardSkeleton count={3} />
      ) : (
        <Body d={d} onOpen={onOpen} />
      )}
    </Dialog>
  );
}

function Body({ d, onOpen }: { d: StaffPlanPaymentDetails; onOpen: (id: string) => void }) {
  const { t, lang } = useI18n();
  const { toast } = useToast();
  const p = d.payment;
  const m = d.member;
  const status = STATUS[p.status];
  const when = (iso: string) => ({ date: formatDate(toDateKey(new Date(iso)), lang), time: formatClockTime(iso, lang) });
  const day = (iso: string | Date) => formatDate(toDateKey(typeof iso === "string" ? new Date(iso) : iso), lang);
  const sent = when(p.created_at);
  const planName = t(PLAN_NAME[p.plan]);
  const place = locationShort(m, lang);
  const accountNumber = d.paid_to ? (d.paid_to.kind === "bank" ? d.paid_to.account_number : d.paid_to.wallet_id) : null;

  async function copy(value: string) {
    const result = await copyLink(value);
    toast(result === "copied" || result === "shared" ? t("payCopied") : t("staffPayCopyFailed"), result === "failed" ? "error" : undefined);
  }

  // What confirming would do, worked out the way start_worker_plan does it.
  let ifConfirmed: string | null = null;
  let switchNote: string | null = null;
  if (p.status === "reported") {
    const sameEnd = d.plan.plan === p.plan ? (d.plan.next?.ends_at ?? d.plan.ends_at) : null;
    ifConfirmed = sameEnd
      ? t("staffPayIfRenew", { plan: planName, date: day(plusYear(sameEnd)) })
      : t("staffPayIfNew", { plan: planName, date: day(plusYear(new Date().toISOString())) });
    if (!sameEnd && d.plan.plan !== "free") switchNote = t("staffPayIfSwitch", { plan: t(PLAN_NAME[d.plan.plan]) });
  }

  const copyButton = (value: string) => (
    <button
      type="button"
      onClick={() => void copy(value)}
      className="ml-1 inline-flex rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
      aria-label={t("payCopy")}
    >
      <Copy className="h-3.5 w-3.5" aria-hidden />
    </button>
  );

  return (
    <div className="space-y-4">
      {/* The headline: how much, for what, when, and where it stands. */}
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl bg-slate-50 px-3.5 py-3">
        <div className="min-w-0">
          <p className="text-2xl font-bold tabular-nums text-slate-900">{formatMoney(p.amount, lang)}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm text-slate-700">
            {t("staffPlanFor", { plan: planName })}
            <PlanBadge plan={p.plan} />
          </p>
          <p className="mt-0.5 text-xs text-slate-500">{t("staffPaySent", sent)}</p>
        </div>
        <Badge tone={status.tone} className="text-xs">
          {t(status.key)}
        </Badge>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* ---- Left: the payment and its screenshot ---- */}
        <div className="min-w-0 space-y-4">
          <Section title={t("staffPayPayment")}>
            <Rows>
              <Row label={t("staffPayPlan")}>{planName}</Row>
              <Row label={t("planAmount")}>{formatMoney(p.amount, lang)}</Row>
              <Row label={t("staffPayMethod")}>
                {p.method === "cash" ? (
                  t("planCash")
                ) : (
                  <span className="inline-flex items-center gap-1.5">
                    <BankLogo kind={p.method} bankCode={d.paid_to?.bank_code ?? null} size={18} />
                    {d.paid_to ? methodTitle(d.paid_to, lang) : p.method}
                  </span>
                )}
              </Row>
              <Row label={t("staffPayInto")}>
                {d.paid_to ? (
                  <span>
                    {d.paid_to.account_name}
                    {accountNumber && (
                      <span className="block font-mono text-xs tabular-nums text-slate-600">
                        {accountNumber}
                        {copyButton(accountNumber)}
                      </span>
                    )}
                  </span>
                ) : p.paid_to_label ? (
                  t("staffPayAccountGone", { label: p.paid_to_label })
                ) : (
                  <Muted>{t("staffPayNone")}</Muted>
                )}
              </Row>
              <Row label={t("planReference")}>
                {p.transaction_id ? (
                  <span className="font-mono tabular-nums">
                    {p.transaction_id}
                    {copyButton(p.transaction_id)}
                  </span>
                ) : (
                  <Muted>{t("staffPayNone")}</Muted>
                )}
              </Row>
              <Row label={t("staffPlanNote")}>
                {p.note ? <span className="whitespace-pre-line">{p.note}</span> : <Muted>{t("staffPayNone")}</Muted>}
              </Row>
              <Row label={t("staffPaySentAt")}>
                {`${sent.date}, ${sent.time}`}
              </Row>
              <Row label={t("staffPayId")}>
                <span className="break-all font-mono text-[11px] text-slate-600">
                  {p.id}
                  {copyButton(p.id)}
                </span>
              </Row>
            </Rows>

            {/* Who checked it, and why not, once it's answered. */}
            {p.reviewed_at && (
              <div
                className={cn(
                  "mt-3 rounded-xl border px-3 py-2.5 text-xs",
                  p.status === "confirmed" ? "border-green-200 bg-green-50 text-green-900" : "border-red-200 bg-red-50 text-red-900",
                )}
              >
                <p className="font-medium">
                  {t("staffPayChecked", { name: p.reviewed_by_name ?? t("staffSubsSomeone"), ...when(p.reviewed_at) })}
                </p>
                {p.rejection_reason && (
                  <p className="mt-1">
                    {t("staffPayReason")}: {p.rejection_reason}
                  </p>
                )}
                {d.started && (
                  <p className="mt-1">
                    {t("staffPayStarted", {
                      plan: t(PLAN_NAME[d.started.plan]),
                      start: day(d.started.starts_at),
                      end: day(d.started.ended_early_at ?? d.started.ends_at),
                    })}
                  </p>
                )}
              </div>
            )}
          </Section>

          <Section title={t("planScreenshot")}>
            {p.proof_url ? (
              <div>
                <a href={p.proof_url} target="_blank" rel="noreferrer" className="block">
                  <img
                    src={p.proof_url}
                    alt={t("planScreenshot")}
                    className="max-h-[28rem] w-full rounded-xl bg-slate-50 object-contain ring-1 ring-slate-200"
                  />
                </a>
                <a
                  href={p.proof_url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:text-brand-800"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  {t("staffPayFullSize")}
                </a>
              </div>
            ) : (
              <p className="rounded-xl bg-slate-50 px-3 py-3 text-xs text-slate-500">{t("staffPayNoScreenshot")}</p>
            )}
          </Section>
        </div>

        {/* ---- Right: who sent it, their plan, their payments ---- */}
        <div className="min-w-0 space-y-4">
          <Section title={t("staffPayMember")}>
            <div className="mb-2.5 flex items-center gap-3">
              <Avatar name={m.full_name} src={m.avatar_url} size={44} profileId={m.id} />
              <div className="min-w-0">
                <Link
                  to="/worker/$workerId"
                  params={{ workerId: m.id }}
                  className="flex items-center gap-1 text-sm font-semibold text-slate-900 hover:text-brand-700"
                >
                  <span className="truncate">{m.full_name}</span>
                  <VerifiedBadge verified={m.is_verified} size={14} className="shrink-0" />
                </Link>
                <p className="text-xs text-slate-500">
                  {[m.is_verified ? t("staffPayIdChecked") : t("staffPayIdNotChecked"), m.offers_work ? t("staffPayWorking") : t("staffPayHiring")].join(" · ")}
                </p>
              </div>
            </div>
            <Rows>
              <Row label={t("staffPayMemberNo")}>
                <span className="font-mono tabular-nums">{m.member_no}</span>
              </Row>
              <Row label={t("staffPayPhone")}>
                {m.phone ? (
                  <a href={`tel:${m.phone}`} className="inline-flex items-center gap-1 font-medium text-brand-700 hover:text-brand-800">
                    <Phone className="h-3.5 w-3.5" aria-hidden />
                    {m.phone}
                  </a>
                ) : (
                  <Muted>{t("staffPayNone")}</Muted>
                )}
              </Row>
              <Row label={t("staffPayEmail")}>
                {m.email ? (
                  <a href={`mailto:${m.email}`} className="inline-flex items-center gap-1 break-all font-medium text-brand-700 hover:text-brand-800">
                    <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    {m.email}
                  </a>
                ) : (
                  <Muted>{t("staffPayNone")}</Muted>
                )}
              </Row>
              <Row label={t("staffPayPlace")}>{place || <Muted>{t("staffPayNone")}</Muted>}</Row>
              <Row label={t("staffPayJoined")}>{day(m.created_at)}</Row>
            </Rows>
          </Section>

          <Section title={t("staffPayTheirPlan")}>
            <p className="flex flex-wrap items-center gap-1.5 text-sm text-slate-800">
              {t("staffPlanNow", { plan: t(PLAN_NAME[d.plan.plan]) })}
              {d.plan.ends_at && <span className="text-slate-500">· {t("planUntil", { date: day(d.plan.next?.ends_at ?? d.plan.ends_at) })}</span>}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {d.plan.calls_limit == null
                ? t("planCallsUsedUnlimited", { used: formatNumber(d.plan.calls_used, lang) })
                : t("planCallsUsed", { used: formatNumber(d.plan.calls_used, lang), limit: formatNumber(d.plan.calls_limit, lang) })}
            </p>
            {ifConfirmed && (
              <p className="mt-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900">
                {ifConfirmed}
                {switchNote && <span className="mt-0.5 block text-amber-800">{switchNote}</span>}
              </p>
            )}
          </Section>

          <Section title={t("staffPayHistory")} badge={d.history.length}>
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {d.history.map((h) => {
                const s = STATUS[h.status];
                const current = h.id === p.id;
                return (
                  <li key={h.id}>
                    <button
                      type="button"
                      disabled={current}
                      onClick={() => onOpen(h.id)}
                      className={cn(
                        "flex w-full items-center gap-2 px-3 py-2 text-left text-xs",
                        current ? "bg-brand-50/60" : "hover:bg-slate-50",
                      )}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium text-slate-900">
                          {t(PLAN_NAME[h.plan])} · {formatMoney(h.amount, lang)}
                          {current && <span className="ml-1.5 font-normal text-brand-700">({t("staffPayThisOne")})</span>}
                        </span>
                        <span className="block text-slate-500">{day(h.created_at)}</span>
                      </span>
                      <Badge tone={s.tone}>{t(s.key)}</Badge>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Section>
        </div>
      </div>
    </div>
  );
}

function Section({ title, badge, children }: { title: string; badge?: number; children: React.ReactNode }) {
  const { lang } = useI18n();
  return (
    <section>
      <h3 className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
        {title}
        {badge ? <span className="rounded-full bg-slate-100 px-1.5 text-[10px] text-slate-600">{formatNumber(badge, lang)}</span> : null}
      </h3>
      {children}
    </section>
  );
}

function Rows({ children }: { children: React.ReactNode }) {
  return <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200">{children}</dl>;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-2 px-3 py-2 text-sm">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="min-w-0 break-words text-slate-900">{children}</dd>
    </div>
  );
}

function Muted({ children }: { children: React.ReactNode }) {
  return <span className="text-slate-400">{children}</span>;
}

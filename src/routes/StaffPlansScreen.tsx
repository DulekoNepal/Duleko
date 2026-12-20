import { useEffect, useState } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  Check,
  CircleCheck,
  ClipboardList,
  Crown,
  FileText,
  History,
  Hourglass,
  Landmark,
  Receipt,
  Search,
  ShieldCheck,
  Sparkles,
  UserCog,
  X,
} from "lucide-react";
import { AppHeader, PageContainer } from "@/components/duleko/Layout";
import { SectionCard, StatTile } from "@/components/duleko/ProfileParts";
import { SignInRequiredScreen } from "@/components/duleko/SignInGate";
import { PaymentMethodsManager } from "@/components/duleko/payments/PaymentMethodsManager";
import { PlanBadge } from "@/components/duleko/payments/PlanBadge";
import { StaffPaymentDetails } from "@/components/duleko/payments/StaffPaymentDetails";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { CardSkeleton, EmptyState, ErrorState } from "@/components/ui/states";
import { useSession } from "@/hooks/use-session";
import { useToast } from "@/hooks/use-toast";
import { useI18n, type StringKey } from "@/lib/i18n";
import { PLAN_NAME, PLAN_ORDER } from "@/lib/plans";
import {
  ANSWERED_PLAN_PAYMENTS_PAGE,
  DULEKO_PAYMENTS_FOLDER,
  getPlanAccount,
  getStaffPlanOverview,
  listAnsweredPlanPayments,
  listCommunity,
  listPaymentsToCheck,
  listPlanPaymentsToCheck,
  listStaffSubscriptions,
  reviewFeePayment,
  reviewPlanPayment,
  staffSetPlan,
} from "@/lib/queries";
import { errorMessage } from "@/lib/supabase";
import { cn, formatClockTime, formatDate, formatMoney, formatNumber, relativeTime, toDateKey } from "@/lib/utils";
import type { CommunityPerson, FeePayment, FeePaymentStatus, PlanId, PlanPayment, StaffSubscription } from "@/lib/types";

/** A payment to check: a plan payment, or an old fee payment from before the fee ended. */
type Checkable = { kind: "plan"; payment: PlanPayment } | { kind: "fee"; payment: FeePayment };

/**
 * Staff: worker plans (9000). Plan payments wait here to be checked
 * against Duleko's statements; admins confirm them (the plan starts) or
 * say they never arrived, give anyone a plan directly, and keep Duleko's
 * accounts and QR up to date. Moderators can look but not change. Fee
 * payments sent before the fee ended show up here too until checked.
 * The data is gated by RLS and the RPCs, not by this screen.
 */
export function StaffPlansScreen() {
  const { t, lang } = useI18n();
  const { profile } = useSession();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [rejecting, setRejecting] = useState<Checkable | null>(null);
  const [reason, setReason] = useState("");
  // The payment open in the details sheet (9200).
  const [detailsId, setDetailsId] = useState<string | null>(null);

  const isStaff = Boolean(profile?.staff_role);
  const isAdmin = profile?.staff_role === "admin" || profile?.staff_role === "technical_admin";

  const overview = useQuery({ queryKey: ["staff-plan-overview"], queryFn: getStaffPlanOverview, enabled: isStaff });
  const toCheck = useQuery({ queryKey: ["plan-payments-to-check"], queryFn: listPlanPaymentsToCheck, enabled: isStaff });
  const oldFees = useQuery({
    queryKey: ["fee-payments-to-check"],
    queryFn: listPaymentsToCheck,
    enabled: isStaff && (overview.data?.old_fee_payments ?? 0) > 0,
  });

  const answered = useInfiniteQuery({
    queryKey: ["plan-payments-answered"],
    queryFn: ({ pageParam }) => listAnsweredPlanPayments(pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => (last.length < ANSWERED_PLAN_PAYMENTS_PAGE ? undefined : pages.length),
    enabled: isStaff,
  });
  const subscriptions = useQuery({ queryKey: ["staff-subscriptions"], queryFn: listStaffSubscriptions, enabled: isStaff });

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: ["staff-plan-overview"] });
    void queryClient.invalidateQueries({ queryKey: ["plan-payments-to-check"] });
    void queryClient.invalidateQueries({ queryKey: ["fee-payments-to-check"] });
    void queryClient.invalidateQueries({ queryKey: ["plan-payments-answered"] });
    void queryClient.invalidateQueries({ queryKey: ["staff-subscriptions"] });
    void queryClient.invalidateQueries({ queryKey: ["staff-plan-payment"] });
  }
  const answeredList = answered.data?.pages.flat() ?? [];

  const review = useMutation({
    mutationFn: ({ item, accept, why }: { item: Checkable; accept: boolean; why?: string }) =>
      item.kind === "plan" ? reviewPlanPayment(item.payment.id, accept, why) : reviewFeePayment(item.payment.id, accept, why),
    onSuccess: (_, { accept }) => {
      refresh();
      setRejecting(null);
      toast(t(accept ? "staffConfirmed" : "staffRejected"));
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  if (!profile) return <SignInRequiredScreen title={t("staffPlansTitle")} />;

  const o = overview.data;
  return (
    <>
      <AppHeader title={t("staffPlansTitle")} subtitle={t("staffPlansSubtitle")} />
      <PageContainer className="space-y-3 md:space-y-4">
        {!isStaff ? (
          <EmptyState icon={<ShieldCheck className="h-8 w-8" />} title={t("staffPlansSubtitle")} />
        ) : (
          <>
            {overview.isError ? (
              <ErrorState message={errorMessage(overview.error)} onRetry={() => overview.refetch()} retryLabel={t("retry")} />
            ) : (
              <div className="@container">
                <div className="grid grid-cols-2 gap-2 @xl:grid-cols-4 @xl:gap-2.5">
                  <StatTile icon={Hourglass} label={t("staffPlanWaiting")} value={formatNumber(o?.waiting ?? 0, lang)} />
                  <StatTile icon={Sparkles} label={t("staffPlanStandardCount")} value={formatNumber(o?.standard ?? 0, lang)} />
                  <StatTile icon={Crown} label={t("staffPlanPremiumCount")} value={formatNumber(o?.premium ?? 0, lang)} />
                  <StatTile icon={CircleCheck} label={t("staffPlanReceived")} value={formatMoney(o?.received ?? 0, lang)} />
                </div>
              </div>
            )}

            {!isAdmin && (
              <p className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
                <ShieldCheck className="mt-px h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
                {t("staffAdminsOnly")}
              </p>
            )}

            <div className="@container">
              <div className="grid grid-cols-1 gap-3 md:gap-4 @3xl:grid-cols-2 @3xl:items-start">
                <div className="min-w-0 space-y-3 md:space-y-4">
                  <SectionCard compact icon={Hourglass} title={t("staffPlanToCheck")} badge={toCheck.data?.length || undefined}>
                    <p className="mb-3 text-xs leading-relaxed text-slate-500">{t("staffPlanToCheckHint")}</p>
                    {toCheck.isPending ? (
                      <CardSkeleton count={2} />
                    ) : !toCheck.data?.length ? (
                      <p className="rounded-xl bg-slate-50 px-3 py-4 text-center text-xs text-slate-500">{t("staffPlanToCheckEmpty")}</p>
                    ) : (
                      <ul className="space-y-2.5">
                        {toCheck.data.map((p) => (
                          <PaymentToCheck
                            key={p.id}
                            person={p.member}
                            amount={p.amount}
                            createdAt={p.created_at}
                            label={t("staffPlanFor", { plan: t(PLAN_NAME[p.plan]) })}
                            paidTo={p.paid_to_label}
                            transactionId={p.transaction_id}
                            note={p.note}
                            proofUrl={p.proof_url}
                            canReview={isAdmin}
                            confirming={review.isPending && review.variables?.item.payment.id === p.id && review.variables.accept}
                            onConfirm={() => review.mutate({ item: { kind: "plan", payment: p }, accept: true })}
                            onReject={() => {
                              setReason("");
                              setRejecting({ kind: "plan", payment: p });
                            }}
                            onDetails={() => setDetailsId(p.id)}
                          />
                        ))}
                      </ul>
                    )}
                  </SectionCard>

                  {Boolean(oldFees.data?.length) && (
                    <SectionCard compact icon={Receipt} title={t("staffOldFeesTitle")} badge={oldFees.data?.length || undefined}>
                      <p className="mb-3 text-xs leading-relaxed text-slate-500">{t("staffOldFeesHint")}</p>
                      <ul className="space-y-2.5">
                        {oldFees.data!.map((p) => (
                          <PaymentToCheck
                            key={p.id}
                            person={p.worker}
                            amount={p.amount}
                            createdAt={p.created_at}
                            label={null}
                            paidTo={p.paid_to_label}
                            transactionId={p.transaction_id}
                            note={p.note}
                            proofUrl={p.proof_url}
                            canReview={isAdmin}
                            confirming={review.isPending && review.variables?.item.payment.id === p.id && review.variables.accept}
                            onConfirm={() => review.mutate({ item: { kind: "fee", payment: p }, accept: true })}
                            onReject={() => {
                              setReason("");
                              setRejecting({ kind: "fee", payment: p });
                            }}
                          />
                        ))}
                      </ul>
                    </SectionCard>
                  )}

                  <SubscriptionsCard
                    rows={subscriptions.data}
                    loading={subscriptions.isPending}
                    error={subscriptions.isError ? errorMessage(subscriptions.error) : null}
                    onRetry={() => subscriptions.refetch()}
                    onDetails={setDetailsId}
                  />

                  <SectionCard compact icon={History} title={t("staffPayAnswered")}>
                    <p className="mb-3 text-xs leading-relaxed text-slate-500">{t("staffPayAnsweredHint")}</p>
                    {answered.isPending ? (
                      <CardSkeleton count={2} />
                    ) : answered.isError ? (
                      <ErrorState message={errorMessage(answered.error)} onRetry={() => answered.refetch()} retryLabel={t("retry")} />
                    ) : !answeredList.length ? (
                      <p className="rounded-xl bg-slate-50 px-3 py-4 text-center text-xs text-slate-500">{t("staffPayAnsweredEmpty")}</p>
                    ) : (
                      <>
                        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                          {answeredList.map((p) => (
                            <li key={p.id}>
                              <button
                                type="button"
                                onClick={() => setDetailsId(p.id)}
                                className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-slate-50"
                              >
                                {p.member && <Avatar name={p.member.full_name} src={p.member.avatar_url} size={32} />}
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-sm font-semibold text-slate-900">{p.member?.full_name}</span>
                                  <span className="block truncate text-xs text-slate-500">
                                    {[
                                      t("staffPlanFor", { plan: t(PLAN_NAME[p.plan]) }),
                                      formatMoney(p.amount, lang),
                                      p.reviewed_at && formatDate(toDateKey(new Date(p.reviewed_at)), lang),
                                    ]
                                      .filter(Boolean)
                                      .join(" · ")}
                                  </span>
                                </span>
                                <StatusBadge status={p.status} />
                              </button>
                            </li>
                          ))}
                        </ul>
                        {answered.hasNextPage && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="mt-2.5 w-full"
                            loading={answered.isFetchingNextPage}
                            onClick={() => void answered.fetchNextPage()}
                          >
                            {t("staffPayMore")}
                          </Button>
                        )}
                      </>
                    )}
                  </SectionCard>
                </div>

                <div className="min-w-0 space-y-3 md:space-y-4">
                  {isAdmin && <ChangePlanCard onChanged={refresh} />}

                  <SectionCard compact icon={Landmark} title={t("staffDulekoAccounts")}>
                    <p className="mb-3 text-xs leading-relaxed text-slate-500">{t("staffDulekoAccountsHint")}</p>
                    <div className="@container">
                      <PaymentMethodsManager
                        owner={null}
                        folder={DULEKO_PAYMENTS_FOLDER}
                        canEdit={isAdmin}
                        emptyTitle={t("staffDulekoEmpty")}
                        emptyText={t("staffDulekoEmptyText")}
                      />
                    </div>
                  </SectionCard>
                </div>
              </div>
            </div>
          </>
        )}
      </PageContainer>

      <StaffPaymentDetails
        paymentId={detailsId}
        canReview={isAdmin}
        confirming={review.isPending && Boolean(review.variables?.accept)}
        onClose={() => setDetailsId(null)}
        onOpen={setDetailsId}
        onConfirm={(payment) => review.mutate({ item: { kind: "plan", payment }, accept: true })}
        onReject={(payment) => {
          setReason("");
          setRejecting({ kind: "plan", payment });
        }}
      />

      <Dialog
        open={Boolean(rejecting)}
        onClose={() => setRejecting(null)}
        title={t("staffReject")}
        footer={
          <>
            <Button variant="outline" onClick={() => setRejecting(null)}>
              {t("cancel")}
            </Button>
            <Button
              variant="danger"
              loading={review.isPending}
              onClick={() => rejecting && review.mutate({ item: rejecting, accept: false, why: reason })}
            >
              {t("staffRejectSend")}
            </Button>
          </>
        }
      >
        {rejecting && (
          <p className="mb-3 text-sm text-slate-600">
            {(rejecting.kind === "plan" ? rejecting.payment.member?.full_name : rejecting.payment.worker?.full_name) ?? ""} ·{" "}
            {formatMoney(rejecting.payment.amount, lang)}
          </p>
        )}
        <Field label={t("staffRejectReason")} className="mb-0">
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={300} />
        </Field>
      </Dialog>
    </>
  );
}

/** One payment waiting: who, how much, where it went, the screenshot, and (admins) the verdict buttons. */
function PaymentToCheck({
  person,
  amount,
  createdAt,
  label,
  paidTo,
  transactionId,
  note,
  proofUrl,
  canReview,
  confirming,
  onConfirm,
  onReject,
  onDetails,
}: {
  person: { id: string; full_name: string; avatar_url: string | null; member_no: string } | undefined;
  amount: number;
  createdAt: string;
  label: string | null;
  paidTo: string | null;
  transactionId: string | null;
  note: string | null;
  proofUrl: string | null;
  canReview: boolean;
  confirming: boolean;
  onConfirm: () => void;
  onReject: () => void;
  /** Plan payments: open everything about it. */
  onDetails?: () => void;
}) {
  const { t, lang } = useI18n();
  return (
    <li className="rounded-xl border border-slate-200 bg-surface p-3">
      <div className="flex items-start gap-3">
        {person && <Avatar name={person.full_name} src={person.avatar_url} size={36} profileId={person.id} />}
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            {person ? (
              <Link
                to="/worker/$workerId"
                params={{ workerId: person.id }}
                className="truncate text-sm font-semibold text-slate-900 hover:text-brand-700"
              >
                {person.full_name}
              </Link>
            ) : (
              <span />
            )}
            <span className="shrink-0 text-base font-bold text-slate-900">{formatMoney(amount, lang)}</span>
          </div>
          <p className="text-xs text-slate-500">
            {[label, person?.member_no, relativeTime(createdAt, lang)].filter(Boolean).join(" · ")}
          </p>
          <p className="mt-1.5 break-words text-xs text-slate-700">
            {paidTo ? t("staffPaidTo", { label: paidTo }) : t("planCash")}
          </p>
          {transactionId && <p className="text-xs text-slate-700">{t("feesTxn", { id: transactionId })}</p>}
          {note && <p className="mt-1 whitespace-pre-line text-xs text-slate-500">{note}</p>}
          {proofUrl && (
            <a href={proofUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block">
              <img src={proofUrl} alt={t("planScreenshot")} className="h-20 w-20 rounded-lg object-cover ring-1 ring-slate-200" />
            </a>
          )}
          {(canReview || onDetails) && (
            <div className="mt-2.5 flex flex-wrap gap-2">
              {canReview && (
                <>
                  <Button size="sm" loading={confirming} onClick={onConfirm}>
                    <Check className="h-3.5 w-3.5" aria-hidden />
                    {t("staffConfirm")}
                  </Button>
                  <Button size="sm" variant="outline" onClick={onReject}>
                    <X className="h-3.5 w-3.5" aria-hidden />
                    {t("staffReject")}
                  </Button>
                </>
              )}
              {onDetails && (
                <Button size="sm" variant="ghost" onClick={onDetails}>
                  <FileText className="h-3.5 w-3.5" aria-hidden />
                  {t("staffPayOpen")}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

/** Admins: find a member by name, see their plan, set another (a year from today) or Free. */
function ChangePlanCard({ onChanged }: { onChanged: () => void }) {
  const { t, lang } = useI18n();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [typed, setTyped] = useState("");
  const [person, setPerson] = useState<CommunityPerson | null>(null);
  const [plan, setPlan] = useState<PlanId>("standard");
  const [note, setNote] = useState("");

  // Search once typing pauses.
  useEffect(() => {
    const id = window.setTimeout(() => setQuery(typed.trim()), 300);
    return () => window.clearTimeout(id);
  }, [typed]);

  const found = useQuery({
    queryKey: ["staff-plan-search", query],
    queryFn: () => listCommunity({ query, limit: 8 }),
    enabled: query.length >= 2 && !person,
  });
  const current = useQuery({
    queryKey: ["plan-account", person?.id],
    queryFn: () => getPlanAccount(person!.id),
    enabled: Boolean(person),
  });

  const save = useMutation({
    mutationFn: () => staffSetPlan(person!.id, plan, note),
    onSuccess: (account) => {
      queryClient.setQueryData(["plan-account", person!.id], account);
      onChanged();
      toast(t("staffPlanSaved", { name: person!.full_name, plan: t(PLAN_NAME[account.plan]) }));
      setNote("");
    },
    onError: (error) => toast(errorMessage(error), "error"),
  });

  return (
    <SectionCard compact icon={UserCog} title={t("staffPlanSwitchTitle")}>
      <p className="mb-3 text-xs leading-relaxed text-slate-500">{t("staffPlanSwitchHint")}</p>
      {!person ? (
        <>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <Input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={t("staffPlanSearch")}
              aria-label={t("staffPlanSearch")}
              className="pl-9"
            />
          </div>
          {query.length >= 2 && (
            <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
              {found.isPending ? (
                <li className="px-3 py-3 text-xs text-slate-500">…</li>
              ) : !found.data?.length ? (
                <li className="px-3 py-3 text-xs text-slate-500">{t("staffPlanNoMatch")}</li>
              ) : (
                found.data.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => setPerson(p)}
                      className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-slate-50"
                    >
                      <Avatar name={p.full_name} src={p.avatar_url} size={28} profileId={p.id} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-slate-900">{p.full_name}</span>
                        <span className="block truncate text-xs text-slate-500">
                          {[p.municipality, p.district].filter(Boolean).join(", ")}
                        </span>
                      </span>
                    </button>
                  </li>
                ))
              )}
            </ul>
          )}
        </>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 p-2.5">
            <Avatar name={person.full_name} src={person.avatar_url} size={36} profileId={person.id} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-900">{person.full_name}</p>
              <p className="flex items-center gap-1.5 text-xs text-slate-500">
                {current.data ? (
                  <>
                    {t("staffPlanNow", { plan: t(PLAN_NAME[current.data.plan]) })}
                    {current.data.ends_at && ` · ${t("planUntil", { date: formatDate(toDateKey(new Date(current.data.ends_at)), lang) })}`}
                  </>
                ) : (
                  "…"
                )}
              </p>
            </div>
            <Button size="sm" variant="ghost" onClick={() => setPerson(null)} aria-label={t("cancel")}>
              <X className="h-4 w-4" aria-hidden />
            </Button>
          </div>
          {current.data?.staff_premium ? (
            // Staff are always on Premium (9300); staff_set_plan refuses them.
            <p className="rounded-xl bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-900">
              {t("staffPlanStaffFixed")}
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[13px] font-medium text-slate-700">{t("staffPlanSetTo")}</span>
                <Segmented
                  label={t("staffPlanSetTo")}
                  value={plan}
                  onChange={(next) => setPlan(next)}
                  options={PLAN_ORDER.map((p) => ({ value: p, label: t(PLAN_NAME[p]) }))}
                />
              </div>
              <Field label={`${t("staffPlanNote")} (${t("optional")})`} className="mb-0">
                <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
              </Field>
              {current.data && !current.data.offers_work && (
                <Badge tone="muted">{t("communityHiring")}</Badge>
              )}
              <Button className="w-full" loading={save.isPending} onClick={() => save.mutate()}>
                {t("staffPlanSave")}
              </Button>
            </>
          )}
        </div>
      )}
    </SectionCard>
  );
}

const STATUS_BADGE: Record<FeePaymentStatus, { key: StringKey; tone: "warning" | "success" | "danger" }> = {
  reported: { key: "staffPayStatusReported", tone: "warning" },
  confirmed: { key: "staffPayStatusConfirmed", tone: "success" },
  rejected: { key: "staffPayStatusRejected", tone: "danger" },
};

function StatusBadge({ status }: { status: FeePaymentStatus }) {
  const { t } = useI18n();
  const s = STATUS_BADGE[status];
  return <Badge tone={s.tone}>{t(s.key)}</Badge>;
}

type SubsTab = "standard" | "premium" | "ended";
const SUBS_PAGE = 20;

/**
 * Everyone who took a plan (9200): Standard and Premium now (with how many
 * members are on each), and the ones that ended. Each says when it started,
 * until when, and who approved it - the admin who confirmed the payment,
 * or who set it.
 */
function SubscriptionsCard({
  rows,
  loading,
  error,
  onRetry,
  onDetails,
}: {
  rows: StaffSubscription[] | undefined;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onDetails: (paymentId: string) => void;
}) {
  const { t, lang } = useI18n();
  const [tab, setTab] = useState<SubsTab>("standard");
  const [shown, setShown] = useState(SUBS_PAGE);
  useEffect(() => setShown(SUBS_PAGE), [tab]);

  const now = Date.now();
  const all = rows ?? [];
  const live = all.filter((r) => +new Date(r.ends_at) > now);
  const ended = all.filter((r) => +new Date(r.ends_at) <= now);
  // Members on each plan right now (a renewal waiting to start isn't counted twice).
  const onNow = (plan: SubsTab) =>
    new Set(live.filter((r) => r.plan === plan && +new Date(r.starts_at) <= now).map((r) => r.profile_id)).size;
  const counts = { standard: onNow("standard"), premium: onNow("premium"), ended: ended.length };
  const list = tab === "ended" ? ended : live.filter((r) => r.plan === tab);

  const day = (iso: string) => formatDate(toDateKey(new Date(iso)), lang);

  return (
    <SectionCard compact icon={ClipboardList} title={t("staffSubsTitle")} badge={counts.standard + counts.premium || undefined}>
      <p className="mb-3 text-xs leading-relaxed text-slate-500">{t("staffSubsHint")}</p>
      {error ? (
        <ErrorState message={error} onRetry={onRetry} retryLabel={t("retry")} />
      ) : loading ? (
        <CardSkeleton count={2} />
      ) : (
        <>
          <div role="tablist" className="mb-3 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
            {(["standard", "premium", "ended"] as const).map((k) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
                className={cn(
                  "flex min-h-11 flex-col items-center justify-center rounded-lg px-1 py-1 text-xs font-medium transition-colors",
                  tab === k ? "bg-surface text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900",
                )}
              >
                <span className="text-base font-bold tabular-nums leading-tight">{formatNumber(counts[k], lang)}</span>
                <span className="truncate">{k === "ended" ? t("staffSubsEnded") : t(PLAN_NAME[k])}</span>
              </button>
            ))}
          </div>

          {!list.length ? (
            <p className="rounded-xl bg-slate-50 px-3 py-4 text-center text-xs text-slate-500">{t("staffSubsEmpty")}</p>
          ) : (
            <>
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {list.slice(0, shown).map((r) => {
                  const upcoming = +new Date(r.starts_at) > now;
                  const isEnded = +new Date(r.ends_at) <= now;
                  const approver = r.approved_by_name ?? t("staffSubsSomeone");
                  return (
                    <li key={r.id} className="flex items-start gap-3 px-3 py-2.5">
                      <Avatar name={r.full_name} src={r.avatar_url} size={34} profileId={r.profile_id} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <Link
                            to="/worker/$workerId"
                            params={{ workerId: r.profile_id }}
                            className="truncate text-sm font-semibold text-slate-900 hover:text-brand-700"
                          >
                            {r.full_name}
                          </Link>
                          {tab === "ended" && <PlanBadge plan={r.plan} />}
                        </div>
                        <p className="text-xs text-slate-600">
                          {upcoming
                            ? t("staffSubsStarts", { date: day(r.starts_at) })
                            : t("staffSubsStarted", { date: day(r.starts_at), time: formatClockTime(r.starts_at, lang) })}
                          {" · "}
                          {r.ended_early_at
                            ? t("staffSubsEndedEarly", { date: day(r.ended_early_at) })
                            : isEnded
                              ? t("staffSubsEndedOn", { date: day(r.ends_at) })
                              : t("planUntil", { date: day(r.ends_at) })}
                        </p>
                        <p className="text-xs text-slate-500">
                          {r.source === "payment"
                            ? t("staffSubsApprovedBy", { name: approver, amount: formatMoney(r.amount ?? 0, lang) })
                            : t("staffSubsSetBy", { name: approver })}
                          {r.member_no && ` · ${r.member_no}`}
                        </p>
                        {r.note && <p className="mt-0.5 truncate text-xs italic text-slate-500">“{r.note}”</p>}
                      </div>
                      {r.payment_id && (
                        <Button size="sm" variant="ghost" className="shrink-0" onClick={() => onDetails(r.payment_id!)}>
                          <FileText className="h-3.5 w-3.5" aria-hidden />
                          <span className="sr-only sm:not-sr-only">{t("staffPayOpen")}</span>
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ul>
              {list.length > shown && (
                <Button variant="outline" size="sm" className="mt-2.5 w-full" onClick={() => setShown((n) => n + SUBS_PAGE)}>
                  {t("staffPayMore")}
                </Button>
              )}
            </>
          )}
        </>
      )}
    </SectionCard>
  );
}

import { useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useCanGoBack, useNavigate, useRouter, useSearch } from "@tanstack/react-router";
import { AlertTriangle, ArrowLeft, ArrowRight, Check, Clock, ShieldCheck, UserPen, UserRound, X } from "lucide-react";
import { AppHeader, PageContainer } from "@/components/duleko/Layout";
import { SignInRequiredScreen } from "@/components/duleko/SignInGate";
import { KycPhotos } from "@/components/duleko/kyc/KycStaffParts";
import { REASON_LABEL } from "@/components/duleko/profile/ChangeRequestDialog";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { Pager } from "@/components/ui/pager";
import { CardSkeleton, EmptyState, ErrorState } from "@/components/ui/states";
import { useSession } from "@/hooks/use-session";
import { useToast } from "@/hooks/use-toast";
import { useI18n, type StringKey } from "@/lib/i18n";
import {
  CHANGE_REJECT_REASONS,
  PROFILE_CHANGES_PAGE,
  changeDocument,
  countProfileChangesWaiting,
  decideProfileChange,
  listStaffProfileChanges,
  type ConfirmMethod,
  type ProfileChangeRejectReason,
  type ProfileChangeStatus,
  type ProfileChangeView,
  type StaffProfileChange,
} from "@/lib/profile-changes";
import { errorMessage } from "@/lib/supabase";
import { cn, formatDate, formatNumber, relativeTime } from "@/lib/utils";

const VIEWS: { value: ProfileChangeView; label: StringKey; empty: StringKey }[] = [
  { value: "waiting", label: "changesViewWaiting", empty: "changesEmptyWaiting" },
  { value: "all", label: "changesViewAll", empty: "changesEmptyAll" },
];

const REJECT_LABEL: Record<ProfileChangeRejectReason, StringKey> = {
  unclear: "changesReasonUnclear",
  mismatch: "changesReasonMismatch",
  not_valid: "changesReasonNotValid",
  not_allowed: "changesReasonNotAllowed",
  other: "changesReasonOther",
};

const STATUS: Record<ProfileChangeStatus, { label: StringKey; tone: "warning" | "success" | "danger" | "muted" }> = {
  pending: { label: "changesStatusPending", tone: "warning" },
  approved: { label: "changesStatusApproved", tone: "success" },
  rejected: { label: "changesStatusRejected", tone: "danger" },
  cancelled: { label: "changesStatusCancelled", tone: "muted" },
};

const METHOD_LABEL: Record<ConfirmMethod, StringKey> = {
  pin: "confirmWithPin",
  password: "confirmWithPassword",
  email_code: "confirmWithEmail",
};

/** Card buttons: compact on a phone, the usual small size from 640px. */
const ACTION = "h-8 gap-1.5 rounded-lg px-2.5 text-xs sm:h-9 sm:gap-2 sm:rounded-xl sm:px-3 sm:text-sm";

/**
 * Staff: name and age changes members asked for (9400). Opens on the
 * ones to check, oldest first. Each shows the value now and the one
 * asked for, why, the document sent - beside the ID behind the member's
 * badge, if they have one - and how they confirmed it was them. Approving
 * changes the profile at once; rejecting sends the member the reason.
 */
export function ProfileChangesScreen() {
  const { t, lang } = useI18n();
  const { profile } = useSession();
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as { view?: ProfileChangeView };
  const view: ProfileChangeView = search.view ?? "waiting";
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [view]);

  const isStaff = Boolean(profile?.staff_role);
  const waiting = useQuery({ queryKey: ["profile-changes-waiting"], queryFn: countProfileChangesWaiting, enabled: isStaff });
  const list = useQuery({
    queryKey: ["staff-profile-changes", view, page],
    queryFn: () => listStaffProfileChanges(view, page),
    enabled: isStaff,
    placeholderData: keepPreviousData,
  });

  if (!profile) return <SignInRequiredScreen title={t("changesTitle")} />;

  const current = VIEWS.find((v) => v.value === view)!;

  return (
    <>
      <AppHeader title={t("changesTitle")} subtitle={t("changesSubtitle")} back={<BackButton />} />
      <PageContainer className="space-y-3 md:space-y-4">
        {!isStaff ? (
          <EmptyState icon={<ShieldCheck className="h-8 w-8" />} title={t("activitySubtitle")} />
        ) : (
          <>
            <div role="tablist" aria-label={t("changesTitle")} className="flex gap-2">
              {VIEWS.map((v) => {
                const on = v.value === view;
                const n = v.value === "waiting" ? waiting.data : undefined;
                return (
                  <button
                    key={v.value}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() =>
                      navigate({ to: "/staff/changes", search: v.value === "waiting" ? {} : { view: v.value }, replace: true })
                    }
                    className={cn(
                      "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold transition-colors sm:h-9 sm:px-3.5 sm:text-sm",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600",
                      on
                        ? "border-brand-700 bg-brand-700 text-white"
                        : "border-slate-200 bg-surface text-slate-700 hover:border-brand-300",
                    )}
                  >
                    {t(v.label)}
                    {n != null && n > 0 && (
                      <span
                        className={cn(
                          "min-w-4.5 rounded-full px-1.5 text-center text-[11px] tabular-nums leading-[18px] sm:min-w-5 sm:text-xs sm:leading-5",
                          on ? "bg-white/20 text-white" : "bg-amber-100 text-amber-800",
                        )}
                      >
                        {formatNumber(n, lang)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <p className="text-[11px] leading-relaxed text-slate-500 sm:text-xs">{t("changesHow")}</p>

            {list.isPending ? (
              <CardSkeleton count={3} />
            ) : list.isError ? (
              <ErrorState message={errorMessage(list.error)} onRetry={() => list.refetch()} retryLabel={t("retry")} />
            ) : list.data.rows.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-surface px-4 py-8 text-center sm:rounded-2xl sm:py-10">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-green-50 text-green-600 sm:h-11 sm:w-11">
                  {view === "waiting" ? (
                    <Check className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden />
                  ) : (
                    <UserPen className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden />
                  )}
                </span>
                <p className="text-[13px] font-medium text-slate-700 sm:text-sm">{t(current.empty)}</p>
              </div>
            ) : (
              <>
                <p className="text-[11px] text-slate-500 sm:text-xs">
                  {t("changesCountLine", { count: formatNumber(list.data.total, lang) })}
                </p>
                <ul className={cn("grid gap-2.5 sm:gap-3 xl:grid-cols-2", list.isPlaceholderData && "opacity-60")}>
                  {list.data.rows.map((row) => (
                    <ChangeCard key={row.id} row={row} own={row.profile_id === profile.id} />
                  ))}
                </ul>
                <Pager page={page} pageSize={PROFILE_CHANGES_PAGE} total={list.data.total} onChange={setPage} />
              </>
            )}
          </>
        )}
      </PageContainer>
    </>
  );
}

/** Back to wherever you came from - or Profile's Staff tab, opened from an alert. */
function BackButton() {
  const { t } = useI18n();
  const router = useRouter();
  const canGoBack = useCanGoBack();
  return (
    <button
      type="button"
      onClick={() =>
        canGoBack ? router.history.back() : router.navigate({ to: "/profile", search: { tab: "staff" } })
      }
      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
      aria-label={t("back")}
    >
      <ArrowLeft className="h-5 w-5" />
    </button>
  );
}

function ChangeCard({ row, own }: { row: StaffProfileChange; own: boolean }) {
  const { t, lang } = useI18n();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState<ProfileChangeRejectReason | null>(null);
  const [note, setNote] = useState("");
  const decide = useMutation({
    mutationFn: (approve: boolean) => decideProfileChange(row.id, approve, reason ?? undefined, note),
    onSuccess: (_, approve) => toast(t(approve ? "changesApproved" : "changesRejected")),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["staff-profile-changes"] });
      void queryClient.invalidateQueries({ queryKey: ["profile-changes-waiting"] });
    },
  });

  const status = STATUS[row.status];
  const isAge = row.field === "age";
  const shown = (v: string | null) => (v == null ? t("changeNotSet") : isAge ? formatNumber(v, lang) : v);
  const history = [
    row.decided_at && row.decided_by_name
      ? t("pinResetsDecidedLine", {
          status: t(STATUS[row.status].label),
          name: row.decided_by_name,
          when: relativeTime(row.decided_at, lang),
        })
      : null,
    row.cancelled_at ? `${t("changesStatusCancelled")} ${relativeTime(row.cancelled_at, lang)}` : null,
  ].filter(Boolean);

  return (
    <li
      className={cn(
        "flex flex-col rounded-xl border bg-surface p-3 shadow-sm sm:rounded-2xl sm:p-3.5",
        row.status === "pending" ? "border-amber-200" : "border-slate-200",
      )}
    >
      {/* Who, and what about. */}
      <div className="flex items-start gap-2.5 sm:gap-3">
        <Avatar name={row.profile_name} src={row.avatar_url} size={36} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold leading-snug text-slate-900 sm:text-sm">{row.profile_name}</p>
          <p className="truncate text-[11px] tabular-nums text-slate-500 sm:text-xs">
            {[row.member_no, [row.municipality, row.district].filter(Boolean).join(", ")].filter(Boolean).join(" · ") || "-"}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <Badge tone={status.tone} className="px-1.5 text-[10px] sm:px-2 sm:text-[11px]">
            {t(status.label)}
          </Badge>
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500 sm:text-[11px]">
            <UserPen className="h-3 w-3" aria-hidden />
            {t(isAge ? "changeFieldAge" : "changeFieldName")}
          </span>
        </div>
      </div>

      {/* The value now, and the one asked for. */}
      <div className="mt-2.5 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/60 px-2.5 py-2 sm:rounded-xl">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 sm:text-[11px]">{t("changesNow")}</p>
          <p className="break-words text-[13px] text-slate-700 sm:text-sm">{shown(row.old_value)}</p>
        </div>
        <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 sm:text-[11px]">{t("changesAsked")}</p>
          <p className="break-words text-[13px] font-semibold text-slate-900 sm:text-sm">{shown(row.new_value)}</p>
        </div>
      </div>

      <p className="mt-2 text-[11px] text-slate-600 sm:text-xs">
        <span className="font-semibold text-slate-500">{t("changesReason")}:</span> {t(REASON_LABEL[row.reason])}
      </p>
      {row.note && (
        <p className="mt-1 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] italic leading-relaxed text-slate-700 sm:text-xs">
          “{row.note}”
        </p>
      )}

      {/* The account at a glance. */}
      <dl className="mt-2 grid grid-cols-3 gap-1.5 text-[11px] sm:text-xs">
        <Fact label={t("pinResetsJoined")} value={formatDate(row.joined_at.slice(0, 10), lang)} />
        <Fact
          label={t("changesVerified")}
          value={t(row.is_verified ? "changesVerified" : "changesNotVerified")}
          good={row.is_verified}
        />
        <Fact label={t("changeStepConfirm")} value={t(METHOD_LABEL[row.confirmed_with])} />
      </dl>

      {/* The document sent, beside the ID their badge came from. */}
      <div className={cn("mt-2.5 grid gap-3", row.kyc_documents.length > 0 && "sm:grid-cols-2")}>
        <div className="min-w-0">
          <p className="mb-1 text-[11px] font-semibold text-slate-600 sm:text-xs">
            {t("changesDocument")}
          </p>
          <KycPhotos documents={[changeDocument(row)]} />
        </div>
        {row.kyc_documents.length > 0 && (
          <div className="min-w-0">
            <p className="mb-1 text-[11px] font-semibold text-slate-600 sm:text-xs">{t("changesCheckedId")}</p>
            <KycPhotos documents={row.kyc_documents} />
          </div>
        )}
      </div>

      {/* Worth a second look. */}
      {(row.changes_before > 0 || row.requests_30d > 1) && (
        <ul className="mt-2 space-y-1 text-[11px] sm:text-xs">
          {row.changes_before > 0 && (
            <Flag
              text={
                row.changes_before === 1
                  ? t("changesFlagBeforeOne")
                  : t("changesFlagBefore", { count: formatNumber(row.changes_before, lang) })
              }
            />
          )}
          {row.requests_30d > 1 && <Flag text={t("changesFlagMany", { count: formatNumber(row.requests_30d, lang) })} />}
        </ul>
      )}

      {row.status === "rejected" && (row.reject_reason || row.reject_note) && (
        <p className="mt-2 text-[11px] text-slate-600 sm:text-xs">
          <span className="font-semibold text-red-700">{row.reject_reason ? t(REJECT_LABEL[row.reject_reason]) : ""}</span>
          {row.reject_note && <> · {row.reject_note}</>}
        </p>
      )}

      <p className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 sm:mt-2.5 sm:text-xs">
        <Clock className="h-3 w-3 shrink-0 text-slate-400 sm:h-3.5 sm:w-3.5" aria-hidden />
        {[relativeTime(row.created_at, lang), ...history].join(" · ")}
        <Link
          to="/worker/$workerId"
          params={{ workerId: row.profile_id }}
          className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline"
        >
          · <UserRound className="h-3 w-3" aria-hidden />
          {t("pinResetsMember")}
        </Link>
      </p>

      {decide.isError && <p className="mt-1.5 text-[11px] text-red-600 sm:text-xs">{errorMessage(decide.error)}</p>}

      {row.status === "pending" &&
        (own ? (
          <p className="mt-2.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600 sm:text-xs">{t("errChangeOwn")}</p>
        ) : (
          <div className="mt-auto pt-2.5 sm:pt-3">
            {rejecting ? (
              <div className="space-y-2">
                <p className="text-[11px] font-semibold text-slate-700 sm:text-xs">{t("changesRejectWhy")}</p>
                <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={t("changesRejectWhy")}>
                  {CHANGE_REJECT_REASONS.filter((r) => !(isAge && r === "not_allowed")).map((r) => (
                    <button
                      key={r}
                      type="button"
                      role="radio"
                      aria-checked={reason === r}
                      onClick={() => setReason(r)}
                      className={cn(
                        "inline-flex h-7 items-center rounded-full border px-2.5 text-[11px] font-semibold transition-colors sm:h-8 sm:text-xs",
                        reason === r
                          ? "border-red-600 bg-red-600 text-white"
                          : "border-slate-200 bg-surface text-slate-700 hover:border-red-300",
                      )}
                    >
                      {t(REJECT_LABEL[r])}
                    </button>
                  ))}
                </div>
                <div>
                  <label htmlFor={`reject-note-${row.id}`} className="text-[11px] font-medium text-slate-600 sm:text-xs">
                    {t("changesRejectNote")}
                  </label>
                  <Textarea
                    id={`reject-note-${row.id}`}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={2}
                    maxLength={300}
                    className="mt-1 text-sm"
                  />
                  <p className="mt-0.5 text-[10px] text-slate-500 sm:text-[11px]">{t("changesRejectNoteHint")}</p>
                </div>
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <Button
                    size="sm"
                    variant="danger"
                    className={ACTION}
                    loading={decide.isPending}
                    disabled={!reason || (reason === "other" && !note.trim())}
                    onClick={() => decide.mutate(false)}
                  >
                    <X className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden />
                    {t("changesRejectSend")}
                  </Button>
                  <Button size="sm" variant="ghost" className={ACTION} onClick={() => setRejecting(false)}>
                    {t("cancel")}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <Button size="sm" className={ACTION} loading={decide.isPending} onClick={() => decide.mutate(true)}>
                  <Check className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden />
                  {t("changesApprove")}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className={ACTION}
                  disabled={decide.isPending}
                  onClick={() => setRejecting(true)}
                >
                  <X className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden />
                  {t("changesReject")}
                </Button>
              </div>
            )}
          </div>
        ))}
    </li>
  );
}

function Fact({ label, value, good }: { label: string; value: string; good?: boolean }) {
  return (
    <div className="min-w-0 rounded-lg bg-slate-50 px-2 py-1.5">
      <dt className="truncate text-slate-500">{label}</dt>
      <dd className={cn("truncate font-semibold", good ? "text-green-700" : "text-slate-800")}>{value}</dd>
    </div>
  );
}

function Flag({ text }: { text: string }) {
  return (
    <li className="flex items-start gap-1.5 text-amber-800">
      <AlertTriangle className="mt-px h-3 w-3 shrink-0 text-amber-600 sm:h-3.5 sm:w-3.5" aria-hidden />
      {text}
    </li>
  );
}

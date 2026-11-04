import { useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useCanGoBack, useNavigate, useRouter, useSearch } from "@tanstack/react-router";
import { AlertTriangle, ArrowLeft, Check, Clock, KeyRound, Mail, ShieldCheck, UserRound, X } from "lucide-react";
import { AppHeader, PageContainer } from "@/components/duleko/Layout";
import { SignInRequiredScreen } from "@/components/duleko/SignInGate";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Pager } from "@/components/ui/pager";
import { PhotoLightbox } from "@/components/ui/photo-lightbox";
import { CardSkeleton, EmptyState, ErrorState } from "@/components/ui/states";
import { useSession } from "@/hooks/use-session";
import { useI18n, type StringKey } from "@/lib/i18n";
import {
  PIN_RESETS_PAGE,
  countPinResetsWaiting,
  decidePinReset,
  kycPhotoUrls,
  listStaffPinResets,
  type PinResetRejectReason,
  type PinResetRow,
  type PinResetView,
} from "@/lib/queries";
import { errorMessage } from "@/lib/supabase";
import { cn, formatDate, formatNumber, relativeTime } from "@/lib/utils";

const VIEWS: { value: PinResetView; label: StringKey; empty: StringKey }[] = [
  { value: "waiting", label: "pinResetsViewWaiting", empty: "pinResetsEmptyWaiting" },
  { value: "all", label: "pinResetsViewAll", empty: "pinResetsEmptyAll" },
];

const REASONS: { value: PinResetRejectReason; label: StringKey }[] = [
  { value: "details_wrong", label: "pinResetsReasonDetails" },
  { value: "id_mismatch", label: "pinResetsReasonIdMismatch" },
  { value: "id_missing", label: "pinResetsReasonIdMissing" },
  { value: "suspicious", label: "pinResetsReasonSuspicious" },
  { value: "other", label: "pinResetsReasonOther" },
];

const STATUS: Record<PinResetRow["status"], { label: StringKey; tone: "warning" | "success" | "danger" | "muted" | "brand" }> = {
  pending: { label: "pinResetsStatusPending", tone: "warning" },
  approved: { label: "pinResetsStatusApproved", tone: "brand" },
  rejected: { label: "pinResetsStatusRejected", tone: "danger" },
  cancelled: { label: "pinResetsStatusCancelled", tone: "muted" },
  used: { label: "pinResetsStatusUsed", tone: "success" },
};

/** Card buttons: compact on a phone, the usual small size from 640px. */
const ACTION = "h-8 gap-1.5 rounded-lg px-2.5 text-xs sm:h-9 sm:gap-2 sm:rounded-xl sm:px-3 sm:text-sm";

/**
 * Staff: members who forgot their PIN (8800). Opens on the requests to
 * check, oldest first. Each shows what the member wrote next to what the
 * account really holds, so staff can approve or reject without a call.
 * "All" is the record of every reset, email-code ones too.
 */
export function PinResetsScreen() {
  const { t, lang } = useI18n();
  const { profile } = useSession();
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as { view?: PinResetView };
  const view: PinResetView = search.view ?? "waiting";
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [view]);

  const isStaff = Boolean(profile?.staff_role);
  const waiting = useQuery({ queryKey: ["pin-resets-waiting"], queryFn: countPinResetsWaiting, enabled: isStaff });
  const list = useQuery({
    queryKey: ["staff-pin-resets", view, page],
    queryFn: () => listStaffPinResets(view, page),
    enabled: isStaff,
    placeholderData: keepPreviousData,
  });

  if (!profile) return <SignInRequiredScreen title={t("pinResetsTitle")} />;

  const current = VIEWS.find((v) => v.value === view)!;

  return (
    <>
      <AppHeader title={t("pinResetsTitle")} subtitle={t("pinResetsSubtitle")} back={<BackButton />} />
      <PageContainer className="space-y-3 md:space-y-4">
        {!isStaff ? (
          <EmptyState icon={<ShieldCheck className="h-8 w-8" />} title={t("activitySubtitle")} />
        ) : (
          <>
            <div role="tablist" aria-label={t("pinResetsTitle")} className="flex gap-2">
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
                      navigate({ to: "/staff/pins", search: v.value === "waiting" ? {} : { view: v.value }, replace: true })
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

            <p className="text-[11px] leading-relaxed text-slate-500 sm:text-xs">{t("pinResetsHow")}</p>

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
                    <KeyRound className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden />
                  )}
                </span>
                <p className="text-[13px] font-medium text-slate-700 sm:text-sm">{t(current.empty)}</p>
              </div>
            ) : (
              <>
                <p className="text-[11px] text-slate-500 sm:text-xs">
                  {t("pinResetsCountLine", { count: formatNumber(list.data.total, lang) })}
                </p>
                <ul className={cn("grid gap-2.5 sm:gap-3 xl:grid-cols-2", list.isPlaceholderData && "opacity-60")}>
                  {list.data.rows.map((row) => (
                    <PinResetCard key={row.id} row={row} />
                  ))}
                </ul>
                <Pager page={page} pageSize={PIN_RESETS_PAGE} total={list.data.total} onChange={setPage} />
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

function PinResetCard({ row }: { row: PinResetRow }) {
  const { t, lang } = useI18n();
  const queryClient = useQueryClient();
  const [rejecting, setRejecting] = useState(false);
  const decide = useMutation({
    mutationFn: ({ approve, reason }: { approve: boolean; reason?: PinResetRejectReason }) =>
      decidePinReset(row.id, approve, reason),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["staff-pin-resets"] });
      void queryClient.invalidateQueries({ queryKey: ["pin-resets-waiting"] });
    },
  });

  const status = STATUS[row.status];
  const asked = row.via === "staff";
  const accountArea = [row.municipality, row.district].filter(Boolean).join(", ");
  // "Approved by Sunil · 2 hr ago · PIN changed 1 hr ago": who decided, then what happened after.
  const history = [
    row.decided_at && row.decided_by_name
      ? t("pinResetsDecidedLine", {
          status: t(row.status === "rejected" ? "pinResetsStatusRejected" : "pinResetsStatusApproved"),
          name: row.decided_by_name,
          when: relativeTime(row.decided_at, lang),
        })
      : null,
    row.used_at ? `${t("pinResetsStatusUsed")} ${relativeTime(row.used_at, lang)}` : null,
    row.cancelled_at ? `${t("pinResetsStatusCancelled")} ${relativeTime(row.cancelled_at, lang)}` : null,
  ].filter(Boolean);

  return (
    <li
      className={cn(
        "flex flex-col rounded-xl border bg-surface p-3 shadow-sm sm:rounded-2xl sm:p-3.5",
        row.status === "pending" ? "border-amber-200" : "border-slate-200",
      )}
    >
      {/* Who, and how they asked. */}
      <div className="flex items-start gap-2.5 sm:gap-3">
        <Avatar name={row.profile_name ?? row.phone} src={row.avatar_url} size={36} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold leading-snug text-slate-900 sm:text-sm">
            {row.profile_name ?? "-"}
          </p>
          <p className="truncate text-[11px] tabular-nums text-slate-500 sm:text-xs">
            +977 {row.phone}
            {row.member_no && <> · {row.member_no}</>}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <Badge tone={status.tone} className="px-1.5 text-[10px] sm:px-2 sm:text-[11px]">
            {t(status.label)}
          </Badge>
          <span className="inline-flex items-center gap-1 text-[10px] text-slate-500 sm:text-[11px]">
            {asked ? <UserRound className="h-3 w-3" aria-hidden /> : <Mail className="h-3 w-3" aria-hidden />}
            {t(asked ? "pinResetsViaStaff" : "pinResetsViaEmail")}
          </span>
        </div>
      </div>

      {asked && (
        <>
          {/* What they wrote, next to what the account holds. */}
          <div className="mt-2.5 overflow-hidden rounded-lg border border-slate-200 text-[11px] sm:rounded-xl sm:text-xs">
            <div className="grid grid-cols-[5.5rem_1fr_1fr] bg-slate-50 font-semibold text-slate-500 sm:grid-cols-[6.5rem_1fr_1fr]">
              <span className="px-2 py-1.5" />
              <span className="px-2 py-1.5">{t("pinResetsTheyWrote")}</span>
              <span className="px-2 py-1.5">{t("pinResetsAccountHas")}</span>
            </div>
            <CompareRow label={t("pinResetsName")} wrote={row.full_name} has={row.profile_name} />
            <CompareRow label={t("pinResetsArea")} wrote={row.area} has={accountArea || null} />
            <CompareRow label={t("pinResetsSkill")} wrote={row.skill} has={row.skills} />
            {row.coworker && <CompareRow label={t("pinResetsCoworker")} wrote={row.coworker} has={null} />}
          </div>

          {!row.profile_id && <p className="mt-2 text-[11px] text-slate-500 sm:text-xs">{t("pinResetsNoProfile")}</p>}

          {/* The account at a glance. */}
          <dl className="mt-2 grid grid-cols-3 gap-1.5 text-[11px] sm:text-xs">
            <Fact label={t("pinResetsJoined")} value={row.joined_at ? formatDate(row.joined_at.slice(0, 10), lang) : "-"} />
            <Fact
              label={t("pinResetsLastSeen")}
              value={row.last_seen_at ? relativeTime(row.last_seen_at, lang) : t("pinResetsNone")}
            />
            <Fact label={t("pinResetsJobs")} value={formatNumber(row.jobs_count, lang)} />
          </dl>

          {(row.id_photo_path || row.kyc_paths.length > 0) && <IdPhotos row={row} />}

          {/* Worth a second look. */}
          <ul className="mt-2 space-y-1 text-[11px] sm:text-xs">
            {row.requests_30d > 1 && (
              <Flag warn text={t("pinResetsFlagMany", { count: formatNumber(row.requests_30d, lang) })} />
            )}
            {row.wrong_pins >= 5 && (
              <Flag warn text={t("pinResetsFlagWrongPins", { count: formatNumber(row.wrong_pins, lang) })} />
            )}
            {row.status === "pending" && <Flag text={t(row.busy ? "pinResetsFlagBusy" : "pinResetsFlagEmpty")} />}
          </ul>
        </>
      )}

      <p className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 sm:mt-2.5 sm:text-xs">
        <Clock className="h-3 w-3 shrink-0 text-slate-400 sm:h-3.5 sm:w-3.5" aria-hidden />
        {[relativeTime(row.created_at, lang), ...history].join(" · ")}
        {row.profile_id && (
          <Link
            to="/worker/$workerId"
            params={{ workerId: row.profile_id }}
            className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline"
          >
            · <UserRound className="h-3 w-3" aria-hidden />
            {t("pinResetsMember")}
          </Link>
        )}
      </p>

      {decide.isError && <p className="mt-1.5 text-[11px] text-red-600 sm:text-xs">{errorMessage(decide.error)}</p>}

      {row.status === "pending" && asked && (
        <div className="mt-auto pt-2.5 sm:pt-3">
          {rejecting ? (
            <div>
              <p className="mb-1.5 text-[11px] font-semibold text-slate-700 sm:text-xs">{t("pinResetsRejectWhy")}</p>
              <div className="flex flex-wrap gap-1.5">
                {REASONS.map((r) => (
                  <Button
                    key={r.value}
                    size="sm"
                    variant="outline"
                    className={ACTION}
                    disabled={decide.isPending}
                    onClick={() => decide.mutate({ approve: false, reason: r.value })}
                  >
                    {t(r.label)}
                  </Button>
                ))}
                <Button size="sm" variant="ghost" className={ACTION} onClick={() => setRejecting(false)}>
                  {t("cancel")}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <Button size="sm" className={ACTION} loading={decide.isPending} onClick={() => decide.mutate({ approve: true })}>
                <Check className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden />
                {t("pinResetsApprove")}
              </Button>
              <Button size="sm" variant="outline" className={ACTION} disabled={decide.isPending} onClick={() => setRejecting(true)}>
                <X className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden />
                {t("pinResetsReject")}
              </Button>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

function CompareRow({ label, wrote, has }: { label: string; wrote: string | null; has: string | null }) {
  return (
    <div className="grid grid-cols-[5.5rem_1fr_1fr] border-t border-slate-100 sm:grid-cols-[6.5rem_1fr_1fr]">
      <span className="px-2 py-1.5 font-medium text-slate-500">{label}</span>
      <span className="break-words px-2 py-1.5 text-slate-900">{wrote || "-"}</span>
      <span className="break-words px-2 py-1.5 text-slate-700">{has || "-"}</span>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-lg bg-slate-50 px-2 py-1.5">
      <dt className="truncate text-slate-500">{label}</dt>
      <dd className="truncate font-semibold text-slate-800">{value}</dd>
    </div>
  );
}

function Flag({ text, warn }: { text: string; warn?: boolean }) {
  return (
    <li className={cn("flex items-start gap-1.5", warn ? "text-amber-800" : "text-slate-600")}>
      {warn ? (
        <AlertTriangle className="mt-px h-3 w-3 shrink-0 text-amber-600 sm:h-3.5 sm:w-3.5" aria-hidden />
      ) : (
        <Clock className="mt-px h-3 w-3 shrink-0 text-slate-400 sm:h-3.5 sm:w-3.5" aria-hidden />
      )}
      {text}
    </li>
  );
}

/** The ID sent with the request beside the one the account was checked with. */
function IdPhotos({ row }: { row: PinResetRow }) {
  const { t } = useI18n();
  const [open, setOpen] = useState<{ src: string; alt: string } | null>(null);
  const paths = [row.id_photo_path, ...row.kyc_paths].filter((p): p is string => Boolean(p));
  const urls = useQuery({
    queryKey: ["pin-reset-photos", row.id],
    queryFn: () => kycPhotoUrls(paths),
    // Signed links last 10 minutes; fetch fresh ones before they run out.
    staleTime: 8 * 60_000,
  });

  const thumb = (path: string, alt: string) => {
    const src = urls.data?.[path];
    return src ? (
      <button
        key={path}
        type="button"
        onClick={() => setOpen({ src, alt })}
        className="block overflow-hidden rounded-lg ring-1 ring-slate-200 hover:ring-brand-300"
      >
        <img src={src} alt={alt} className="h-20 w-full bg-slate-100 object-cover sm:h-24" />
      </button>
    ) : (
      <span key={path} className="skeleton block h-20 w-full rounded-lg sm:h-24" aria-hidden />
    );
  };

  return (
    <div className="mt-2 grid max-w-md grid-cols-[1fr_2fr] gap-2 text-[11px] sm:text-xs">
      <div className="min-w-0">
        <p className="mb-1 font-medium text-slate-600">{t("pinResetsTheirId")}</p>
        {row.id_photo_path ? thumb(row.id_photo_path, t("pinResetsTheirId")) : <p className="text-slate-400">-</p>}
      </div>
      <div className="min-w-0">
        <p className="mb-1 font-medium text-slate-600">{t("pinResetsCheckedId")}</p>
        <div className="grid grid-cols-2 gap-1">
          {row.kyc_paths.length > 0 ? (
            row.kyc_paths.map((p) => thumb(p, t("pinResetsCheckedId")))
          ) : (
            <p className="text-slate-400">-</p>
          )}
        </div>
      </div>
      <PhotoLightbox src={open?.src ?? null} alt={open?.alt ?? ""} onClose={() => setOpen(null)} />
    </div>
  );
}

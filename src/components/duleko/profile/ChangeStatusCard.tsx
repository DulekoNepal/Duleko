import { useState } from "react";
import { CheckCircle2, Hourglass, ShieldAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n, type StringKey } from "@/lib/i18n";
import type {
  ProfileChangeField,
  ProfileChangeRejectReason,
  ProfileChangeRequest,
} from "@/lib/profile-changes";
import { cn, formatNumber, relativeTime } from "@/lib/utils";
import { useCancelChange, useMyProfileChanges } from "./ChangeRequestDialog";

/** A decided request stays on Profile this long, unless closed sooner. */
const SHOW_DECIDED_DAYS = 7;
const SEEN_KEY = "duleko.changesSeen";

const REJECT_TEXT: Record<Exclude<ProfileChangeRejectReason, "mismatch" | "other">, StringKey> = {
  unclear: "changeRejectUnclear",
  not_valid: "changeRejectNotValid",
  not_allowed: "changeRejectNotAllowed",
};

/** Why staff said no, in the member's words: the reason, then the team's note. */
export function useChangeRejectText() {
  const { t } = useI18n();
  return (r: Pick<ProfileChangeRequest, "field" | "reject_reason" | "reject_note">): string => {
    const code = r.reject_reason;
    const reason =
      code === "mismatch"
        ? t(r.field === "age" ? "changeRejectMismatchAge" : "changeRejectMismatchName")
        : code && code !== "other"
          ? t(REJECT_TEXT[code])
          : "";
    return [reason, r.reject_note].filter(Boolean).join(" ");
  };
}

function readSeen(): string[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(SEEN_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Profile > Overview: a name or age change that's waiting (with Cancel),
 * or one decided in the last week - approved, or not and why, with a way
 * to send a new one. Nothing when there's neither.
 */
export function ChangeStatusCard({ onRequest }: { onRequest: (field: ProfileChangeField) => void }) {
  const { t, lang } = useI18n();
  const changes = useMyProfileChanges();
  const rejectText = useChangeRejectText();
  const cancel = useCancelChange();
  const [seen, setSeen] = useState<string[]>(readSeen);
  const rows = changes.data ?? [];

  const pending = rows.filter((r) => r.status === "pending");
  const since = Date.now() - SHOW_DECIDED_DAYS * 86400_000;
  // The latest decision per field, unless a newer request for it is waiting.
  const decided = (["full_name", "age"] as const)
    .map((f) => rows.find((r) => r.field === f && r.status !== "cancelled"))
    .filter(
      (r): r is ProfileChangeRequest =>
        Boolean(r) &&
        (r!.status === "approved" || r!.status === "rejected") &&
        Date.parse(r!.decided_at ?? r!.created_at) > since &&
        !seen.includes(r!.id),
    );

  if (pending.length === 0 && decided.length === 0) return null;

  function dismiss(id: string) {
    const next = [...seen, id].slice(-20);
    setSeen(next);
    try {
      window.localStorage.setItem(SEEN_KEY, JSON.stringify(next));
    } catch {
      // Private mode: it just shows again next time.
    }
  }

  const label = (f: ProfileChangeField) => t(f === "age" ? "changeFieldAge" : "changeFieldName");
  const shown = (r: ProfileChangeRequest, v: string | null) => (v == null ? t("changeNotSet") : r.field === "age" ? formatNumber(v, lang) : v);

  return (
    <div className="space-y-2.5">
      {pending.length > 0 && (
        <section className="animate-in-up rounded-2xl border border-amber-200 bg-amber-50/50 p-3.5 shadow-sm sm:p-4">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <Hourglass className="h-4.5 w-4.5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold text-slate-900">{t("changeCardPending")}</h3>
              <ul className="mt-1.5 space-y-2">
                {pending.map((r) => (
                  <li key={r.id}>
                    <p className="text-[13px] text-slate-700">
                      <span className="font-medium text-slate-500">{label(r.field)}:</span> {shown(r, r.old_value)}
                      <span className="mx-1.5 text-slate-400" aria-hidden>
                        →
                      </span>
                      <span className="font-semibold text-slate-900">{shown(r, r.new_value)}</span>
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
                      {t("changeCardSent", { when: relativeTime(r.created_at, lang) })}
                      <span aria-hidden>·</span>
                      <button
                        type="button"
                        onClick={() => cancel.mutate(r.id)}
                        disabled={cancel.isPending}
                        className="font-semibold text-amber-900 underline-offset-2 hover:underline disabled:opacity-60"
                      >
                        {t("changeCancel")}
                      </button>
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {decided.map((r) => {
        const approved = r.status === "approved";
        return (
          <section
            key={r.id}
            className={cn(
              "animate-in-up relative rounded-2xl border p-3.5 pr-10 shadow-sm sm:p-4 sm:pr-11",
              approved ? "border-green-200 bg-green-50/50" : "border-amber-200 bg-amber-50/50",
            )}
          >
            <button
              type="button"
              onClick={() => dismiss(r.id)}
              aria-label={t("close")}
              className="absolute right-2 top-2 rounded-lg p-1.5 text-slate-400 hover:bg-white/70 hover:text-slate-600"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
            <div className="flex items-start gap-3">
              <span
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                  approved ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700",
                )}
              >
                {approved ? <CheckCircle2 className="h-4.5 w-4.5" aria-hidden /> : <ShieldAlert className="h-4.5 w-4.5" aria-hidden />}
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold text-slate-900">
                  {t(approved ? "changeCardApproved" : "changeCardRejected")}
                </h3>
                <p className="mt-1 text-[13px] text-slate-700">
                  <span className="font-medium text-slate-500">{label(r.field)}:</span>{" "}
                  <span className={cn(approved ? "font-semibold text-slate-900" : "text-slate-600 line-through decoration-slate-400")}>
                    {shown(r, r.new_value)}
                  </span>
                </p>
                {!approved && <p className="mt-1 text-[13px] leading-relaxed text-slate-700">{rejectText(r)}</p>}
                <p className="mt-1 text-[11px] text-slate-500">
                  {t("changeCardDecided", { when: relativeTime(r.decided_at ?? r.created_at, lang) })}
                </p>
                {!approved && (
                  <Button size="sm" variant="outline" className="mt-2.5" onClick={() => onRequest(r.field)}>
                    {t("changeCardTryAgain")}
                  </Button>
                )}
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}

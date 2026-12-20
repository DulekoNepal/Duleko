import { useEffect, useState } from "react";
import { Banknote, Check, CircleCheck, Circle, ImageUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { BankLogo } from "./BankLogo";
import { PaymentCard } from "./PaymentCard";
import { methodTitle } from "@/lib/banks";
import { useI18n } from "@/lib/i18n";
import { useToast } from "@/hooks/use-toast";
import { MAX_PHOTO_INPUT_BYTES } from "@/lib/image";
import { PLAN_NAME } from "@/lib/plans";
import { cn, formatDate, formatMoney } from "@/lib/utils";
import type { PlanPaymentInput } from "@/lib/queries";
import type { PaidPlanId, PaymentMethod, PlanAccount } from "@/lib/types";

const CASH = "cash";

/**
 * Paying for a plan (website only): Duleko's accounts with their QR, then
 * which one the money went into - or cash to a team member - with its
 * transaction ID, a note and a screenshot. An admin confirms it, and the
 * plan starts. The amount is the plan's price; the database sets it.
 */
export function PlanPaymentDialog({
  plan,
  price,
  current,
  accounts,
  saving,
  onClose,
  onSubmit,
}: {
  /** The plan being paid for; null = closed. */
  plan: PaidPlanId | null;
  price: number;
  current: PlanAccount | null;
  accounts: PaymentMethod[];
  saving: boolean;
  onClose: () => void;
  onSubmit: (input: PlanPaymentInput, proof: File | null) => void;
}) {
  const { t, lang } = useI18n();
  const { toast } = useToast();
  const [destination, setDestination] = useState<string>(CASH);
  const [transactionId, setTransactionId] = useState("");
  const [note, setNote] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!plan) return;
    setDestination(accounts[0]?.id ?? CASH);
    setTransactionId("");
    setNote("");
    setProof(null);
    setProofPreview(null);
    setError("");
  }, [plan, accounts]);

  const isCash = destination === CASH;
  const account = accounts.find((a) => a.id === destination) ?? null;
  const planName = plan ? t(PLAN_NAME[plan]) : "";
  const renewing = Boolean(plan && current?.plan === plan && current.ends_at);
  const switching = Boolean(plan && current && current.plan !== "free" && current.plan !== plan);

  function submit() {
    if (!plan) return;
    if (!isCash && !proof) {
      setError(t("planScreenshotNeeded"));
      return;
    }
    onSubmit(
      {
        plan,
        method: account ? account.kind : CASH,
        paid_to_id: account?.id ?? null,
        transaction_id: isCash ? null : transactionId,
        note,
      },
      isCash ? null : proof,
    );
  }

  const options: { id: string; method: PaymentMethod | null; label: string; hint: string }[] = [
    ...accounts.map((a) => ({
      id: a.id,
      method: a,
      label: methodTitle(a, lang),
      hint: [a.kind === "bank" ? a.account_number ?? "QR" : a.wallet_id, a.account_name].filter(Boolean).join(" · "),
    })),
    { id: CASH, method: null, label: t("planCash"), hint: t("planCashHint") },
  ];

  return (
    <Dialog
      open={Boolean(plan)}
      onClose={onClose}
      title={t("planPayTitle", { plan: planName })}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button loading={saving} onClick={submit}>
            <Check className="h-4 w-4" aria-hidden />
            {t("planSend")}
          </Button>
        </>
      }
    >
      <div className="mb-3.5 flex items-baseline justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5">
        <span className="text-[13px] font-medium text-slate-600">{t("planAmount")}</span>
        <span className="text-lg font-bold tabular-nums text-slate-900">{formatMoney(price, lang)}</span>
      </div>
      <p className="mb-3 text-xs leading-relaxed text-slate-500">
        {t("planPayHint", { price: formatMoney(price, lang) })}
      </p>
      {renewing && current?.ends_at && (
        <p className="mb-3 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900">
          {t("planRenewNote", { plan: planName, date: formatDate(current.ends_at.slice(0, 10), lang) })}
        </p>
      )}
      {switching && current && current.plan !== "free" && (
        <p className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {t("planSwitchNote", { plan: t(PLAN_NAME[current.plan]) })}
        </p>
      )}

      {accounts.length > 0 ? (
        <div className="mb-4 space-y-3">
          <p className="text-[13px] font-medium text-slate-700">{t("planAccountsTitle")}</p>
          {accounts.map((m) => (
            <PaymentCard key={m.id} method={m} />
          ))}
        </div>
      ) : (
        <p className="mb-4 rounded-xl bg-slate-50 px-3 py-3 text-xs leading-relaxed text-slate-600">{t("planNoAccounts")}</p>
      )}

      <p className="mb-1.5 text-[13px] font-medium text-slate-700">{t("planPaidInto")}</p>
      <div role="radiogroup" className="mb-3.5 space-y-1.5">
        {options.map((o) => {
          const selected = destination === o.id;
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => {
                setDestination(o.id);
                setError("");
              }}
              className={cn(
                "flex min-h-14 w-full items-center gap-3 rounded-xl border-2 px-3 py-2 text-left transition-colors",
                selected ? "border-brand-600 bg-brand-50" : "border-slate-200 bg-surface hover:border-slate-300",
              )}
            >
              {o.method ? (
                <BankLogo kind={o.method.kind} bankCode={o.method.bank_code} size={30} />
              ) : (
                <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-lg bg-green-50 text-green-700">
                  <Banknote className="h-4 w-4" aria-hidden />
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-slate-900">{o.label}</span>
                <span className="block truncate text-xs text-slate-500">{o.hint}</span>
              </span>
              {selected ? (
                <CircleCheck className="h-5 w-5 shrink-0 text-brand-700" aria-hidden />
              ) : (
                <Circle className="h-5 w-5 shrink-0 text-slate-300" aria-hidden />
              )}
            </button>
          );
        })}
      </div>

      {!isCash && (
        <Field label={`${t("planReference")} (${t("optional")})`} hint={t("planReferenceHint")}>
          <Input value={transactionId} onChange={(e) => setTransactionId(e.target.value)} maxLength={60} autoComplete="off" />
        </Field>
      )}

      <Field label={`${t("planNote")} (${t("optional")})`}>
        <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
      </Field>

      {!isCash && (
        <div>
          <p className="mb-1.5 text-[13px] font-medium text-slate-700">{t("planScreenshot")}</p>
          <div className="flex items-center gap-3">
            {proofPreview && <img src={proofPreview} alt="" className="h-16 w-16 rounded-lg object-cover ring-1 ring-slate-200" />}
            <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-surface px-3 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50">
              <ImageUp className="h-4 w-4" aria-hidden />
              {proof ? t("planChangeScreenshot") : t("planAddScreenshot")}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  if (file.size > MAX_PHOTO_INPUT_BYTES) {
                    toast(t("photoTooBig"), "error");
                    return;
                  }
                  setProof(file);
                  setProofPreview(URL.createObjectURL(file));
                  setError("");
                }}
              />
            </label>
          </div>
          {error && <p className="mt-1.5 text-xs font-medium text-red-600">{error}</p>}
        </div>
      )}
    </Dialog>
  );
}

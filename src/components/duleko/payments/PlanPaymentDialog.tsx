import { useEffect, useState } from "react";
import { Check, Copy, Download, Hourglass, ImageUp, QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { BankLogo } from "./BankLogo";
import { methodTitle } from "@/lib/banks";
import { useI18n } from "@/lib/i18n";
import { useToast } from "@/hooks/use-toast";
import { MAX_PHOTO_INPUT_BYTES } from "@/lib/image";
import { PLAN_NAME } from "@/lib/plans";
import { copyLink } from "@/lib/share";
import { cn, formatDate, formatMoney, formatNumber } from "@/lib/utils";
import type { PlanPaymentInput } from "@/lib/queries";
import type { PaidPlanId, PaymentMethod, PlanAccount } from "@/lib/types";

/**
 * Paying for a plan (website only), in three steps: scan Duleko's official
 * QR and pay, add the payment screenshot, send it to the Duleko team. An
 * admin checks the money arrived and confirms it, and the plan starts.
 * With no official QR yet, it says the QR is coming soon instead. After
 * sending it says the team is checking (`sent`). The amount is the plan's
 * price; the database sets it.
 */
export function PlanPaymentDialog({
  plan,
  price,
  current,
  accounts,
  saving,
  sent,
  onClose,
  onSubmit,
}: {
  /** The plan being paid for; null = closed. */
  plan: PaidPlanId | null;
  price: number;
  current: PlanAccount | null;
  /** Duleko's own accounts; only the ones with a QR are offered. */
  accounts: PaymentMethod[];
  saving: boolean;
  /** The payment went through: show "the team is checking it". */
  sent: boolean;
  onClose: () => void;
  onSubmit: (input: PlanPaymentInput, proof: File | null) => void;
}) {
  const { t, lang } = useI18n();
  const { toast } = useToast();
  // Duleko's official QR codes - main account first, as listPaymentMethods orders them.
  const qrAccounts = accounts.filter((a) => a.qr_url);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [transactionId, setTransactionId] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!plan) return;
    setAccountId(null);
    setTransactionId("");
    setProof(null);
    setProofPreview(null);
    setError("");
  }, [plan]);

  const account = qrAccounts.find((a) => a.id === accountId) ?? qrAccounts[0] ?? null;
  const planName = plan ? t(PLAN_NAME[plan]) : "";
  const money = formatMoney(price, lang);
  const renewing = Boolean(plan && current?.plan === plan && current.ends_at);
  const switching = Boolean(plan && current && current.plan !== "free" && current.plan !== plan);

  function submit() {
    if (!plan || !account) return;
    if (!proof) {
      setError(t("planScreenshotNeeded"));
      return;
    }
    onSubmit(
      { plan, method: account.kind, paid_to_id: account.id, transaction_id: transactionId, note: "" },
      proof,
    );
  }

  async function copy(value: string) {
    const result = await copyLink(value);
    toast(result === "copied" || result === "shared" ? t("payCopied") : t("copyFailed"), result === "failed" ? "error" : undefined);
  }

  // ---- After sending: the team checks it ------------------------------
  if (sent) {
    return (
      <Dialog
        open={Boolean(plan)}
        onClose={onClose}
        title={t("planSentTitle")}
        footer={
          <Button className="w-full sm:w-auto" onClick={onClose}>
            {t("done")}
          </Button>
        }
      >
        <div className="flex flex-col items-center px-2 py-3 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-50 text-sky-700">
            <Hourglass className="h-7 w-7" aria-hidden />
          </span>
          <p className="mt-3 text-base font-semibold text-slate-900">{t("planSentHeading")}</p>
          <p className="mt-1 max-w-sm text-sm leading-relaxed text-slate-600">{t("planSentText", { plan: planName })}</p>
        </div>
      </Dialog>
    );
  }

  // ---- No official QR yet ---------------------------------------------
  if (!account) {
    return (
      <Dialog
        open={Boolean(plan)}
        onClose={onClose}
        title={t("planPayTitle", { plan: planName })}
        footer={
          <Button variant="outline" className="w-full sm:w-auto" onClick={onClose}>
            {t("close")}
          </Button>
        }
      >
        <div className="flex flex-col items-center px-2 py-3 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
            <QrCode className="h-7 w-7" aria-hidden />
          </span>
          <p className="mt-3 text-base font-semibold text-slate-900">{t("planQrSoonTitle")}</p>
          <p className="mt-1 max-w-sm text-sm leading-relaxed text-slate-600">{t("planQrSoonText", { plan: planName })}</p>
        </div>
      </Dialog>
    );
  }

  const number = account.kind === "bank" ? account.account_number : account.wallet_id;
  // Supabase serves a public file as a download with ?download=<name>.
  const saveUrl = (() => {
    try {
      const url = new URL(account.qr_url!);
      url.searchParams.set("download", "duleko-qr.png");
      return url.href;
    } catch {
      return account.qr_url!;
    }
  })();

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
      <div className="mb-3 flex items-baseline justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5">
        <span className="text-[13px] font-medium text-slate-600">{t("planAmount")}</span>
        <span className="text-lg font-bold tabular-nums text-slate-900">{money}</span>
      </div>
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

      <ol className="space-y-4">
        {/* 1 - Scan Duleko's QR and pay */}
        <Step n={1} title={t("planStepScan", { price: money })}>
          {qrAccounts.length > 1 && (
            <div role="radiogroup" aria-label={t("planPayWith")} className="mb-2.5 flex flex-wrap gap-1.5">
              {qrAccounts.map((a) => {
                const selected = a.id === account.id;
                return (
                  <button
                    key={a.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setAccountId(a.id)}
                    className={cn(
                      "inline-flex h-10 items-center gap-2 rounded-xl border-2 px-2.5 text-sm font-medium transition-colors",
                      selected ? "border-brand-600 bg-brand-50 text-brand-800" : "border-slate-200 bg-surface text-slate-700 hover:border-slate-300",
                    )}
                  >
                    <BankLogo kind={a.kind} bankCode={a.bank_code} size={22} />
                    {methodTitle(a, lang)}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-surface p-3.5">
            <span className="rounded-xl bg-white p-2 shadow-sm ring-1 ring-black/10">
              <img
                src={account.qr_url!}
                alt={t("planQrAlt", { name: account.account_name })}
                className="h-52 w-52 object-contain sm:h-56 sm:w-56"
              />
            </span>
            <span className="mt-2.5 flex items-center gap-2">
              <BankLogo kind={account.kind} bankCode={account.bank_code} size={22} />
              <span className="text-sm font-semibold text-slate-900">{account.account_name}</span>
            </span>
            {number && (
              <button
                type="button"
                onClick={() => void copy(number)}
                className="mt-1 inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-mono text-sm tabular-nums text-slate-700 transition-colors hover:bg-slate-100"
                aria-label={t("payCopy")}
              >
                {number}
                <Copy className="h-3.5 w-3.5 text-slate-400" aria-hidden />
              </button>
            )}
            <a
              href={saveUrl}
              download="duleko-qr.png"
              className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-300 bg-surface px-3 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50"
            >
              <Download className="h-4 w-4" aria-hidden />
              {t("planSaveQr")}
            </a>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-500">{t("planStepScanHint")}</p>
        </Step>

        {/* 2 - The screenshot (and the transaction ID, if they have it) */}
        <Step n={2} title={t("planStepProof")}>
          <div className="flex items-center gap-3">
            {proofPreview && <img src={proofPreview} alt="" className="h-16 w-16 rounded-lg object-cover ring-1 ring-slate-200" />}
            <label
              className={cn(
                "inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-sm font-medium transition-colors",
                error ? "border-red-300 bg-red-50 text-red-800" : "border-slate-300 bg-surface text-slate-800 hover:bg-slate-50",
              )}
            >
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
          <div className="mt-3">
            <Field label={`${t("planReference")} (${t("optional")})`} hint={t("planReferenceHint")}>
              <Input value={transactionId} onChange={(e) => setTransactionId(e.target.value)} maxLength={60} autoComplete="off" />
            </Field>
          </div>
        </Step>

        {/* 3 - Send: the team checks it */}
        <Step n={3} title={t("planStepSend")}>
          <p className="text-xs leading-relaxed text-slate-500">{t("planStepSendHint", { plan: planName })}</p>
        </Step>
      </ol>
    </Dialog>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  const { lang } = useI18n();
  return (
    <li className="flex gap-3">
      <span
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-700 text-xs font-bold text-white"
        aria-hidden
      >
        {formatNumber(n, lang)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="mb-2 text-sm font-semibold leading-6 text-slate-900">{title}</p>
        {children}
      </div>
    </li>
  );
}

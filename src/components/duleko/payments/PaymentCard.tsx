import { useEffect, useState } from "react";
import { Check, Copy, Maximize2, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { BankLogo } from "./BankLogo";
import { cardStyleOf, groupDigits, methodTitle, shade, WALLETS } from "@/lib/banks";
import { useI18n } from "@/lib/i18n";
import { useToast } from "@/hooks/use-toast";
import { copyLink } from "@/lib/share";
import { cn } from "@/lib/utils";
import type { PaymentMethod } from "@/lib/types";

/** What the card needs - a saved account, or a draft still being typed. */
export type PaymentCardData = Pick<
  PaymentMethod,
  "kind" | "bank_code" | "bank_name" | "branch" | "account_number" | "account_name" | "wallet_id" | "qr_url" | "is_primary"
>;

/** A QR only scans dark-on-white, so it always sits on a white panel. */
function QrPanel({ src, size }: { src: string; size: number }) {
  return (
    <span className="block rounded-xl bg-white p-1.5 ring-1 ring-slate-900/10 dark:ring-0">
      <img src={src} alt="" style={{ width: size, height: size }} className="object-contain" />
    </span>
  );
}

// The ticket notch where the colour band meets the details: a quarter
// circle cut from each corner on both sides of the seam. A mask, not a
// dot painted in the page colour, so it's right on any background.
const NOTCH = 8;
function notchMask(edge: "top" | "bottom"): React.CSSProperties {
  const y = edge === "top" ? "0" : "100%";
  const hole = (x: string) =>
    `radial-gradient(circle at ${x} ${y}, transparent ${NOTCH}px, #000 ${NOTCH + 0.5}px) ${x === "0" ? "left" : "right"} / 51% 100% no-repeat`;
  const mask = `${hole("0")}, ${hole("100%")}`;
  return { WebkitMask: mask, mask };
}

// A faint dhaka weave - nested diamonds - drawn in the card's ink.
function weave(ink: "light" | "dark") {
  const stroke = ink === "light" ? "white" : "black";
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='22' height='22' viewBox='0 0 22 22'><g fill='none' stroke='${stroke}' stroke-width='1.1'><path d='M11 1.5 20.5 11 11 20.5 1.5 11Z'/><path d='M11 7 15 11 11 15 7 11Z'/></g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/**
 * One bank account or eSewa/Khalti wallet, drawn like a pass: a band in
 * the bank's or wallet's own colour with its official logo, a ticket
 * notch, then the details on a plain panel - the number a payer types
 * (with a copy button), the name to check it against, and the QR to
 * scan. `actions` (edit, make main, remove) run along the card's foot.
 * `preview` draws it inert, for the form's "how it will look".
 */
export function PaymentCard({
  method,
  actions,
  compact = false,
  preview = false,
  className,
}: {
  method: PaymentCardData;
  actions?: React.ReactNode;
  compact?: boolean;
  preview?: boolean;
  className?: string;
}) {
  const { t, lang } = useI18n();
  const { toast } = useToast();
  const [qrOpen, setQrOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const style = cardStyleOf(method);
  const light = style.ink === "light";
  const title = methodTitle(method, lang) || t("payKindBank");
  const wallet = method.kind === "bank" ? null : WALLETS[method.kind].name;
  const number = method.kind === "bank" ? method.account_number : method.wallet_id;
  const shownNumber = number ? (method.kind === "bank" ? groupDigits(number) : number) : null;
  const numberLabel = method.kind === "bank" ? t("payAccountNumber") : t("payWalletId", { wallet: wallet ?? "" });
  const subtitle = method.kind === "bank" ? method.branch || t("payKindBank") : t("payKindWallet");

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy(value: string) {
    const result = await copyLink(value);
    if (result !== "failed") setCopied(true);
    toast(result === "copied" || result === "shared" ? t("payCopied") : t("copyFailed"), result === "failed" ? "error" : undefined);
  }

  // Small caps suit English; Devanagari at that size needs a little more room.
  const label = cn("font-semibold text-slate-500", lang === "ne" ? "text-[11px]" : "text-[10px] uppercase tracking-wider");

  return (
    <div className={cn("@container", className)}>
      <article
        className={cn(
          "relative h-full",
          // A hairline and a soft lift that follow the notches, since the
          // mask would cut off a border or box-shadow.
          "[filter:drop-shadow(0_0_0.6px_rgb(15_23_42/0.32))_drop-shadow(0_6px_12px_rgb(15_23_42/0.06))]",
          "dark:[filter:drop-shadow(0_0_0.6px_rgb(148_163_184/0.55))]",
        )}
        aria-label={`${title}, ${method.account_name}`}
      >
        <div className="flex h-full flex-col">
          {/* The bank's or wallet's own colour, its logo and name. */}
          <div
            className={cn("relative overflow-hidden rounded-t-2xl", light ? "text-white" : "text-[#1B1F2A]")}
            style={{
              ...notchMask("bottom"),
              background: `radial-gradient(130% 160% at 0% 0%, rgb(255 255 255 / ${light ? 0.16 : 0.22}) 0%, transparent 55%), linear-gradient(135deg, ${style.color} 0%, ${shade(style.color, light ? 0.24 : 0.14)} 100%)`,
            }}
          >
            <span
              className={cn("pointer-events-none absolute inset-y-0 right-0 w-3/5", light ? "opacity-[0.13]" : "opacity-[0.1]")}
              style={{
                backgroundImage: weave(style.ink),
                backgroundSize: "22px 22px",
                WebkitMaskImage: "linear-gradient(to left, #000 20%, transparent)",
                maskImage: "linear-gradient(to left, #000 20%, transparent)",
              }}
              aria-hidden
            />
            <div className={cn("relative flex items-center gap-3", compact ? "px-3 pb-3.5 pt-3" : "px-4 pb-4 pt-3.5")}>
              <BankLogo kind={method.kind} bankCode={method.bank_code} size={compact ? 30 : 34} className="shadow-sm" />
              <div className="min-w-0 flex-1">
                <p className={cn("truncate font-bold leading-tight", compact ? "text-sm" : "text-[15px]")}>{title}</p>
                <p className={cn("truncate text-xs", light ? "text-white/80" : "text-black/60")}>{subtitle}</p>
              </div>
              {method.is_primary && !compact && (
                <span
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                    light ? "bg-white/20 text-white ring-1 ring-white/25" : "bg-black/10 text-[#1B1F2A] ring-1 ring-black/10",
                  )}
                >
                  <Star className="h-3 w-3 fill-current" aria-hidden />
                  {t("payPrimary")}
                </span>
              )}
            </div>
          </div>

          {/* What a payer needs: the number, the name, the QR. */}
          <div className="flex flex-1 flex-col rounded-b-2xl bg-surface" style={notchMask("top")}>
            {/* Wide: the QR beside both lines. Narrow: the number gets the
                whole row, so it never breaks, and the QR sits by the name. */}
            <div
              className={cn(
                "grid flex-1 grid-cols-[minmax(0,1fr)_auto] content-start items-start gap-x-3",
                compact ? "gap-y-1.5 px-3 pb-3 pt-2.5" : "gap-y-2.5 px-4 pb-4 pt-3.5",
              )}
            >
              <dl className="col-span-2 min-w-0 @[21rem]:col-span-1">
                <dt className={label}>{numberLabel}</dt>
                {shownNumber ? (
                  <dd className="mt-0.5 flex items-center gap-1.5">
                    <span
                      className={cn(
                        "min-w-0 select-all font-mono font-semibold tabular-nums tracking-wide text-slate-900",
                        compact ? "text-[15px]" : "text-base @[21rem]:text-[17px]",
                      )}
                    >
                      {shownNumber}
                    </span>
                    {!preview && number && (
                      <button
                        type="button"
                        onClick={() => void copy(number)}
                        className={cn(
                          "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors duration-200",
                          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600",
                          copied ? "bg-brand-50 text-brand-700" : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900",
                        )}
                        aria-label={t("payCopy")}
                        title={t("payCopy")}
                      >
                        {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
                      </button>
                    )}
                  </dd>
                ) : (
                  <dd className="mt-0.5 text-sm font-medium text-slate-700">{t("payQrOnly")}</dd>
                )}
              </dl>
              <dl className="col-start-1 min-w-0">
                <dt className={label}>{t("payAccountName")}</dt>
                <dd className="mt-0.5 break-words text-sm font-semibold text-slate-800">{method.account_name}</dd>
              </dl>

              {method.qr_url && (
                <div className="col-start-2 row-start-2 @[21rem]:row-span-2 @[21rem]:row-start-1">
                  {preview ? (
                    <QrPanel src={method.qr_url} size={56} />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setQrOpen(true)}
                      className="group/qr block rounded-xl text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                      aria-label={t("payQrTitle", { name: title })}
                    >
                      <span className="block transition-transform duration-200 group-hover/qr:scale-[1.03]">
                        <QrPanel src={method.qr_url} size={compact ? 56 : 68} />
                      </span>
                      <span
                        className={cn(
                          "mt-1 inline-flex items-center gap-1 font-medium text-slate-500 group-hover/qr:text-slate-800",
                          lang === "ne" ? "text-[11px]" : "text-[10px]",
                        )}
                      >
                        <Maximize2 className="h-2.5 w-2.5" aria-hidden />
                        {t("payTapQr")}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {actions && (
              <div className="flex flex-wrap items-center gap-0.5 border-t border-slate-100 px-1.5 py-1.5">{actions}</div>
            )}
          </div>
        </div>
      </article>

      {method.qr_url && !preview && (
        <Dialog open={qrOpen} onClose={() => setQrOpen(false)} title={t("payQrTitle", { name: title })}>
          <div className="flex flex-col items-center gap-3 pb-1 text-center">
            <BankLogo kind={method.kind} bankCode={method.bank_code} size={36} />
            <QrPanel src={method.qr_url} size={260} />
            <p className="text-base font-semibold text-slate-900">{method.account_name}</p>
            {shownNumber && <p className="font-mono text-sm font-semibold tabular-nums tracking-wider text-slate-700">{shownNumber}</p>}
            <p className="max-w-xs text-xs leading-relaxed text-slate-500">{t("payQrHint", { name: method.account_name })}</p>
            <Button variant="outline" size="sm" onClick={() => setQrOpen(false)}>
              {t("close")}
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

import { useEffect, useState } from "react";
import { AlertCircle, Camera, CheckCircle2, Clock, Mail, ShieldCheck, X, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { OtpInput } from "@/components/ui/otp-input";
import { MobileNumberInput, PinField } from "@/components/duleko/PhonePinFields";
import {
  AccountAuthError,
  askPinReset,
  finishPinReset,
  forgetResetTicket,
  pinResetStatus,
  readResetTicket,
  sendPinResetCode,
  startPinReset,
  verifyPinResetCode,
  type PinResetStatus,
  type ResetTicket,
} from "@/lib/account-auth";
import { useI18n, type StringKey } from "@/lib/i18n";
import { PIN_LENGTH, isNepaliMobile, isWeakPin } from "@/lib/phone-auth";
import { errorMessage } from "@/lib/supabase";
import { cn, formatNumber } from "@/lib/utils";

const CODE_LENGTH = 4;
const RESEND_SECONDS = 45;
const PRIMARY = "h-12 w-full rounded-xl text-[15px]";
const QUIET = "mt-4 block w-full text-center text-sm font-medium text-slate-500 hover:text-slate-800";

/** Why the team said no, in the member's words (8800's reject_reason). */
const REJECT_REASON: Record<string, StringKey> = {
  details_wrong: "pinResetWhyDetails",
  id_mismatch: "pinResetWhyIdMismatch",
  id_missing: "pinResetWhyIdMissing",
  suspicious: "pinResetWhySuspicious",
  other: "pinResetWhyOther",
};

type Step =
  | { name: "number" }
  | { name: "email"; hint: string }
  | { name: "code"; hint: string }
  | { name: "ask"; needsId: boolean }
  | { name: "status"; ticket: ResetTicket }
  | { name: "newPin"; ticket: ResetTicket };

/**
 * Forgot PIN on the sign-in screen (migration 8800). The number first;
 * then an account with an email gets a 4-digit code there, and any other
 * asks the Duleko team. Either way the last step chooses the new PIN and
 * signs in. A request to the team is remembered on this phone, so coming
 * back to Forgot PIN shows where it stands.
 */
export function ForgotPinFlow({ initialPhone, onDone }: { initialPhone: string; onDone: () => void }) {
  const { t, lang } = useI18n();
  const [step, setStep] = useState<Step>(() => {
    const ticket = readResetTicket();
    return ticket ? { name: "status", ticket } : { name: "number" };
  });
  const [phone, setPhone] = useState(() => readResetTicket()?.phone ?? initialPhone);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function go(next: Step) {
    setError(null);
    setNotice(null);
    setStep(next);
  }

  function showError(err: unknown) {
    setNotice(null);
    setError(err instanceof AccountAuthError ? err.message : errorMessage(err));
  }

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  }

  function startOver() {
    forgetResetTicket();
    go({ name: "number" });
  }

  return (
    <>
      {error && (
        <p role="alert" className="mb-4 flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {error}
        </p>
      )}
      {notice && (
        <p className="mb-4 flex items-start gap-2 rounded-xl bg-brand-50 px-3 py-2.5 text-sm text-brand-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {notice}
        </p>
      )}

      {step.name === "number" && (
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (!isNepaliMobile(phone)) {
              setError(t("authPhoneInvalid"));
              return;
            }
            void run(async () => {
              const route = await startPinReset(phone);
              go(route.route === "email" ? { name: "email", hint: route.emailHint } : { name: "ask", needsId: route.needsId });
            });
          }}
        >
          <p className="mb-4 text-sm leading-relaxed text-slate-600">{t("pinResetNumberBlurb")}</p>
          <Field label={t("authPhoneLabel")}>
            <MobileNumberInput value={phone} onChange={setPhone} disabled={busy} className="h-12" />
          </Field>
          <Button type="submit" size="lg" className={PRIMARY} loading={busy}>
            {t("authContinue")}
          </Button>
          <button type="button" onClick={onDone} className={QUIET}>
            {t("backToSignIn")}
          </button>
        </form>
      )}

      {(step.name === "email" || step.name === "code") && (
        <EmailCodeStep
          key={step.name}
          hint={step.hint}
          sent={step.name === "code"}
          busy={busy}
          onSend={() =>
            run(async () => {
              await sendPinResetCode(phone, lang);
              go({ name: "code", hint: step.hint });
            })
          }
          onResend={() =>
            run(async () => {
              await sendPinResetCode(phone, lang);
              setNotice(t("codeResent"));
            })
          }
          onVerify={(code) =>
            run(async () => {
              const ticket = await verifyPinResetCode(phone, code);
              go({ name: "newPin", ticket });
            })
          }
          onBack={() => go({ name: "number" })}
        />
      )}

      {step.name === "ask" && (
        <AskTeamStep
          phone={phone}
          needsId={step.needsId}
          busy={busy}
          onSubmit={(input) =>
            run(async () => {
              const ticket = await askPinReset({ ...input, phone }, lang);
              go({ name: "status", ticket });
            })
          }
          onBack={() => go({ name: "number" })}
        />
      )}

      {step.name === "status" && (
        <RequestStatusStep
          ticket={step.ticket}
          onReady={() => go({ name: "newPin", ticket: step.ticket })}
          onStartOver={startOver}
          onBack={onDone}
        />
      )}

      {step.name === "newPin" && (
        <NewPinStep
          busy={busy}
          onSave={(pin) =>
            run(async () => {
              try {
                await finishPinReset(step.ticket, pin);
                // Signed in - AppShell notices and moves on by itself.
              } catch (err) {
                // The request ran out or was cancelled meanwhile: say where it stands.
                if (err instanceof AccountAuthError && (err.code === "reset_not_ready" || err.code === "reset_key")) {
                  if (step.ticket.id === readResetTicket()?.id) go({ name: "status", ticket: step.ticket });
                  else go({ name: "number" });
                }
                throw err;
              }
            })
          }
          // An approved request stays on this phone for next time.
          onBack={onDone}
        />
      )}
    </>
  );
}

/** "We'll send a code to s***@gmail.com", then the four boxes. */
function EmailCodeStep({
  hint,
  sent,
  busy,
  onSend,
  onResend,
  onVerify,
  onBack,
}: {
  hint: string;
  sent: boolean;
  busy: boolean;
  onSend: () => void;
  onResend: () => void;
  onVerify: (code: string) => void;
  onBack: () => void;
}) {
  const { t } = useI18n();
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(sent ? RESEND_SECONDS : 0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setInterval(() => setCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  // A wrong code clears the boxes for another go.
  useEffect(() => {
    if (!busy) setCode("");
  }, [busy]);

  if (!sent) {
    return (
      <>
        <div className="mb-5 flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3">
          <Mail className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" aria-hidden />
          <p className="min-w-0 break-words text-sm leading-relaxed text-slate-700">
            {t("pinResetEmailBlurb", { email: hint })}
          </p>
        </div>
        <Button type="button" size="lg" className={PRIMARY} loading={busy} onClick={onSend}>
          {t("sendResetCode")}
        </Button>
        <button type="button" onClick={onBack} className={QUIET}>
          {t("back")}
        </button>
      </>
    );
  }

  return (
    <>
      <p className="mb-4 break-words text-sm leading-relaxed text-slate-600">{t("pinResetCodeBlurb", { email: hint })}</p>
      <OtpInput
        value={code}
        onChange={(next) => {
          setCode(next);
          if (next.length === CODE_LENGTH) onVerify(next);
        }}
        length={CODE_LENGTH}
        disabled={busy}
        autoFocus
        label={t("authStepCode")}
        className="mb-5 grid grid-cols-4 gap-3 [&>input]:h-16 [&>input]:w-full [&>input]:text-2xl"
      />
      <Button
        type="button"
        size="lg"
        className={PRIMARY}
        loading={busy}
        disabled={code.length !== CODE_LENGTH}
        onClick={() => onVerify(code)}
      >
        {t("verify")}
      </Button>
      <div className="mt-4 flex flex-col items-center gap-1.5 text-center text-sm min-[400px]:flex-row min-[400px]:justify-between min-[400px]:gap-3 min-[400px]:text-left">
        <span className="text-xs text-slate-500">{t("authCodeSpam")}</span>
        {cooldown > 0 ? (
          <span className="shrink-0 tabular-nums text-slate-400">{t("resendCodeIn", { seconds: cooldown })}</span>
        ) : (
          <button
            type="button"
            onClick={() => {
              setCooldown(RESEND_SECONDS);
              onResend();
            }}
            className="shrink-0 font-medium text-brand-700 hover:text-brand-800"
          >
            {t("resendCode")}
          </button>
        )}
      </div>
      <button type="button" onClick={onBack} className={QUIET}>
        {t("back")}
      </button>
    </>
  );
}

interface AskInput {
  fullName: string;
  area: string;
  skill: string;
  coworker: string;
  idPhoto: File | null;
}

/** The short form the team checks against the account. Never asks for a PIN. */
function AskTeamStep({
  phone,
  needsId,
  busy,
  onSubmit,
  onBack,
}: {
  phone: string;
  needsId: boolean;
  busy: boolean;
  onSubmit: (input: AskInput) => void;
  onBack: () => void;
}) {
  const { t } = useI18n();
  const [form, setForm] = useState<AskInput>({ fullName: "", area: "", skill: "", coworker: "", idPhoto: null });
  const [errors, setErrors] = useState<Partial<Record<keyof AskInput, string>>>({});
  const set = (key: keyof AskInput) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const found: typeof errors = {};
    if (form.fullName.trim().length < 2) found.fullName = t("pinResetFieldNeeded");
    if (form.area.trim().length < 2) found.area = t("pinResetFieldNeeded");
    if (form.skill.trim().length < 2) found.skill = t("pinResetFieldNeeded");
    if (needsId && !form.idPhoto) found.idPhoto = t("pinResetIdNeeded");
    setErrors(found);
    if (Object.keys(found).length === 0) onSubmit(form);
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="mb-5 flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" aria-hidden />
        <p className="min-w-0 text-sm leading-relaxed text-slate-700">
          {t("pinResetAskBlurb", { phone: `+977 ${phone}` })}
        </p>
      </div>

      <Field label={t("pinResetAskName")} error={errors.fullName}>
        <Input className="h-12" autoComplete="name" value={form.fullName} onChange={set("fullName")} maxLength={100} />
      </Field>
      <Field label={t("pinResetAskArea")} hint={t("pinResetAskAreaHint")} error={errors.area}>
        <Input className="h-12" value={form.area} onChange={set("area")} maxLength={100} />
      </Field>
      <Field label={t("pinResetAskSkill")} hint={t("pinResetAskSkillHint")} error={errors.skill}>
        <Input className="h-12" value={form.skill} onChange={set("skill")} maxLength={100} />
      </Field>
      <Field label={t("pinResetAskCoworker")} hint={t("pinResetAskCoworkerHint")}>
        <Input className="h-12" value={form.coworker} onChange={set("coworker")} maxLength={100} />
      </Field>

      {needsId && (
        <IdPhotoField
          file={form.idPhoto}
          error={errors.idPhoto}
          onPick={(idPhoto) => setForm((f) => ({ ...f, idPhoto }))}
        />
      )}

      <Button type="submit" size="lg" className={PRIMARY} loading={busy}>
        {t("pinResetAskSend")}
      </Button>
      <button type="button" onClick={onBack} className={QUIET}>
        {t("back")}
      </button>
    </form>
  );
}

function IdPhotoField({ file, error, onPick }: { file: File | null; error?: string; onPick: (file: File | null) => void }) {
  const { t } = useI18n();
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const input = (
    <input
      type="file"
      accept="image/jpeg,image/png,image/webp"
      className="sr-only"
      onChange={(e) => {
        const next = e.target.files?.[0];
        if (next) onPick(next);
        e.target.value = "";
      }}
    />
  );

  return (
    <div className="mb-5">
      <p className="mb-1 text-sm font-medium text-slate-700">{t("pinResetAskId")}</p>
      <p className="mb-2 text-xs leading-snug text-slate-500">{t("pinResetAskIdHint")}</p>
      {file && preview ? (
        <div className="relative">
          <label className="block cursor-pointer overflow-hidden rounded-xl ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-brand-600">
            <img src={preview} alt={t("pinResetAskId")} className="aspect-[3/2] w-full bg-slate-100 object-cover" />
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-scrim/70 to-transparent px-2 pb-1.5 pt-4 text-[11px] font-semibold text-white">
              {t("kycChangePhoto")}
            </span>
            {input}
          </label>
          <button
            type="button"
            onClick={() => onPick(null)}
            aria-label={t("kycRemovePhoto")}
            title={t("kycRemovePhoto")}
            className="absolute right-1.5 top-1.5 rounded-full bg-scrim/60 p-1 text-white transition-colors hover:bg-scrim/80"
          >
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>
      ) : (
        <label
          className={cn(
            "flex aspect-[3/1] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed bg-slate-50/60 text-slate-500 transition-colors hover:border-brand-300 hover:bg-brand-50/40 hover:text-brand-700 focus-within:border-brand-500",
            error ? "border-red-300" : "border-slate-300",
          )}
        >
          <Camera className="h-5 w-5" aria-hidden />
          <span className="text-xs font-semibold">{t("kycAddPhoto")}</span>
          {input}
        </label>
      )}
      {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
    </div>
  );
}

/** Where a request to the team stands, read again each time this opens. */
function RequestStatusStep({
  ticket,
  onReady,
  onStartOver,
  onBack,
}: {
  ticket: ResetTicket;
  onReady: () => void;
  onStartOver: () => void;
  onBack: () => void;
}) {
  const { t, lang } = useI18n();
  const [status, setStatus] = useState<PinResetStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState<string | null>(null);

  async function check() {
    setLoading(true);
    setFailed(null);
    try {
      const next = await pinResetStatus(ticket);
      if (next.state === "ready") onReady();
      else setStatus(next);
    } catch (err) {
      // This phone's key isn't known any more: start again.
      if (err instanceof AccountAuthError && err.code === "reset_key") onStartOver();
      else setFailed(err instanceof AccountAuthError ? err.message : errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void check();
    // Once, when the screen opens; "Check again" does the rest.
  }, [ticket.id]);

  if (loading && !status) {
    return <div className="skeleton mb-2 h-28 w-full rounded-xl" aria-busy />;
  }

  const state = status?.state;
  const hoursLeft =
    state === "waiting" && status?.readyAt
      ? Math.max(1, Math.ceil((Date.parse(status.readyAt) - Date.now()) / 3_600_000))
      : 0;

  const view =
    state === "pending"
      ? { icon: Clock, tone: "amber", title: t("pinResetPendingTitle"), body: t("pinResetPendingBody") }
      : state === "waiting"
        ? {
            icon: CheckCircle2,
            tone: "brand",
            title: t("pinResetWaitingTitle"),
            body: t("pinResetWaitingBody", { hours: formatNumber(hoursLeft, lang) }),
          }
        : state === "rejected"
          ? {
              icon: XCircle,
              tone: "red",
              title: t("pinResetRejectedTitle"),
              body: t(REJECT_REASON[status?.rejectReason ?? "other"] ?? "pinResetWhyOther"),
            }
          : state === "cancelled"
            ? { icon: XCircle, tone: "slate", title: t("pinResetCancelledTitle"), body: t("pinResetCancelledBody") }
            : { icon: Clock, tone: "slate", title: t("pinResetOverTitle"), body: t("pinResetOverBody") };
  const Icon = view.icon;
  const open = state === "pending" || state === "waiting";

  return (
    <>
      {failed && (
        <p role="alert" className="mb-4 flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {failed}
        </p>
      )}
      <div
        className={cn(
          "mb-5 rounded-xl border px-4 py-3.5",
          view.tone === "amber" && "border-amber-200 bg-amber-50/70",
          view.tone === "brand" && "border-brand-200 bg-brand-50/70",
          view.tone === "red" && "border-red-200 bg-red-50/70",
          view.tone === "slate" && "border-slate-200 bg-slate-50/70",
        )}
      >
        <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Icon
            className={cn(
              "h-4 w-4 shrink-0",
              view.tone === "amber" && "text-amber-600",
              view.tone === "brand" && "text-brand-700",
              view.tone === "red" && "text-red-600",
              view.tone === "slate" && "text-slate-500",
            )}
            aria-hidden
          />
          {view.title}
        </p>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{view.body}</p>
        <p className="mt-2 text-xs tabular-nums text-slate-500">+977 {ticket.phone}</p>
      </div>

      {open ? (
        <Button type="button" size="lg" className={PRIMARY} loading={loading} onClick={() => void check()}>
          {t("pinResetCheckAgain")}
        </Button>
      ) : (
        <Button type="button" size="lg" className={PRIMARY} onClick={onStartOver}>
          {t("pinResetStartOver")}
        </Button>
      )}
      {open && (
        <button type="button" onClick={onStartOver} className={QUIET}>
          {t("pinResetNotThisNumber")}
        </button>
      )}
      <button type="button" onClick={onBack} className={cn(QUIET, open && "mt-2")}>
        {t("backToSignIn")}
      </button>
    </>
  );
}

/** The new PIN, shown while it's typed - the same as when an account is made. */
function NewPinStep({ busy, onSave, onBack }: { busy: boolean; onSave: (pin: string) => void; onBack: () => void }) {
  const { t } = useI18n();
  const [pin, setPin] = useState("");
  const [masked, setMasked] = useState(false);
  const [error, setError] = useState<string | undefined>();

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const found = pin.length !== PIN_LENGTH ? t("authPinIncomplete") : isWeakPin(pin) ? t("authPinWeak") : undefined;
        setError(found);
        if (!found) onSave(pin);
      }}
    >
      <p className="mb-4 flex items-start gap-2 rounded-xl bg-brand-50 px-3 py-2.5 text-sm text-brand-800">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        {t("pinResetChooseBlurb")}
      </p>
      <PinField
        label={t("newPin")}
        hint={t("authPinCreateHint")}
        value={pin}
        onChange={setPin}
        masked={masked}
        onToggleMasked={() => setMasked((v) => !v)}
        error={error}
        disabled={busy}
        autoFocus
        boxesClassName="grid grid-cols-4 gap-2.5 [&>input]:h-14 [&>input]:w-full [&>input]:text-xl"
      />
      <Button type="submit" size="lg" className={cn(PRIMARY, "mt-1")} loading={busy}>
        {t("pinResetSaveAndSignIn")}
      </Button>
      <button type="button" onClick={onBack} className={QUIET}>
        {t("cancel")}
      </button>
    </form>
  );
}

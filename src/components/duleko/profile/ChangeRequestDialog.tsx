import { useEffect, useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail, ShieldCheck } from "lucide-react";
import { PinField } from "@/components/duleko/PhonePinFields";
import { KYC_DOC_ICON, KYC_DOC_LABEL } from "@/components/duleko/kyc/KycParts";
import { PhotoSlot } from "@/components/duleko/kyc/PhotoSlot";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Label, Textarea } from "@/components/ui/field";
import { OtpInput } from "@/components/ui/otp-input";
import { Segmented } from "@/components/ui/segmented";
import { useSession } from "@/hooks/use-session";
import { useToast } from "@/hooks/use-toast";
import { AccountAuthError, confirmIdentity, sendIdentityCode, type IdentityProof } from "@/lib/account-auth";
import { useI18n, type StringKey } from "@/lib/i18n";
import { MAX_PHOTO_INPUT_BYTES } from "@/lib/image";
import {
  CHANGE_REASONS,
  cancelProfileChange,
  confirmMethods,
  getMySignInMethods,
  listMyProfileChanges,
  sameName,
  sendProfileChange,
  type ConfirmMethod,
  type ProfileChangeField,
  type ProfileChangeReason,
} from "@/lib/profile-changes";
import { KYC_DOC_TYPES, kycHasBack } from "@/lib/queries";
import { errorMessage } from "@/lib/supabase";
import { useTextRule } from "@/lib/text-rules";
import type { KycDocType } from "@/lib/types";
import { cn, formatNumber } from "@/lib/utils";

export const REASON_LABEL: Record<ProfileChangeReason, StringKey> = {
  typo: "changeReasonTypo",
  marriage: "changeReasonMarriage",
  legal_change: "changeReasonLegal",
  out_of_date: "changeReasonOutOfDate",
  other: "changeReasonOther",
};

const METHOD_LABEL: Record<ConfirmMethod, StringKey> = {
  pin: "confirmWithPin",
  password: "confirmWithPassword",
  email_code: "confirmWithEmail",
};

const STEPS: StringKey[] = ["changeStepDetails", "changeStepDocument", "changeStepConfirm"];

/** Your name and age change requests, newest first - shared by the editors, this sheet and the Profile card. */
export function useMyProfileChanges() {
  const { profile } = useSession();
  return useQuery({
    queryKey: ["my-profile-changes", profile?.id],
    queryFn: () => listMyProfileChanges(profile!.id),
    enabled: Boolean(profile?.id),
    staleTime: 60_000,
  });
}

/**
 * Asking the Duleko team to change your name or age (9400), in three
 * short steps: the new value and why, a photo of one legal document that
 * shows it, then your PIN or password (or an email code) so nobody else
 * holding your phone can do it. `field` null: the first step asks which.
 */
export function ChangeRequestDialog({
  open,
  field: askedField,
  onClose,
}: {
  open: boolean;
  field: ProfileChangeField | null;
  onClose: () => void;
}) {
  const { t, lang } = useI18n();
  const { user, profile } = useSession();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const rule = useTextRule();
  const changes = useMyProfileChanges();
  const methodsQuery = useQuery({ queryKey: ["my-sign-in-methods"], queryFn: getMySignInMethods, enabled: open });

  const [step, setStep] = useState(0);
  const [field, setField] = useState<ProfileChangeField>("full_name");
  const [value, setValue] = useState("");
  const [reason, setReason] = useState<ProfileChangeReason | null>(null);
  const [note, setNote] = useState("");
  const [docType, setDocType] = useState<KycDocType>("national_id");
  const [front, setFront] = useState<File | null>(null);
  const [back, setBack] = useState<File | null>(null);
  const [method, setMethod] = useState<ConfirmMethod | null>(null);
  const [secret, setSecret] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  // A fresh sheet each time it opens.
  useEffect(() => {
    if (!open) return;
    setStep(0);
    setField(askedField ?? "full_name");
    setValue("");
    setReason(null);
    setNote("");
    setDocType("national_id");
    setFront(null);
    setBack(null);
    setMethod(null);
    setSecret("");
    setShowSecret(false);
    setCodeSent(false);
    setErrors({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const methods = methodsQuery.data ? confirmMethods(methodsQuery.data) : [];
  const activeMethod = method ?? methods[0] ?? null;
  const pending = changes.data?.find((c) => c.field === field && c.status === "pending");
  const current = field === "full_name" ? (profile?.full_name ?? "") : profile?.age != null ? String(profile.age) : "";

  const sendCode = useMutation({
    mutationFn: () => sendIdentityCode(lang),
    onSuccess: () => {
      setCodeSent(true);
      setErrors({});
    },
    onError: (e) => setErrors({ secret: errorMessage(e) }),
  });

  const submit = useMutation({
    mutationFn: async () => {
      const proof: IdentityProof =
        activeMethod === "pin"
          ? { method: "pin", pin: secret }
          : activeMethod === "password"
            ? { method: "password", password: secret }
            : { method: "email_code", code: secret };
      await confirmIdentity(proof);
      return sendProfileChange(
        user!.id,
        { field, value, reason: reason!, note, docType, front: front!, back },
        (done, total) => setProgress({ done, total }),
      );
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["my-profile-changes", profile?.id] });
      setStep(3);
    },
    onError: (e) => {
      // A wrong PIN or code belongs under the boxes; anything else is a toast.
      if (e instanceof AccountAuthError) setErrors({ secret: e.message });
      else toast(errorMessage(e), "error");
    },
    onSettled: () => setProgress(null),
  });

  if (!profile) return null;

  function checkDetails(): boolean {
    const next: typeof errors = {};
    if (field === "full_name") {
      const name = value.trim().replace(/\s+/g, " ");
      if (name.length < 2) next.value = t("changeNameTooShort");
      else if (sameName(name, profile!.full_name))
        next.value = t(name === profile!.full_name.trim() ? "changeSameValue" : "changeOnlyTidy");
      else if (rule(name)) next.value = rule(name) ?? undefined;
    } else {
      const age = Number(value);
      if (!/^\d{1,3}$/.test(value.trim()) || age < 18 || age > 100) next.value = t("profileAgeRule");
      else if (profile!.age === age) next.value = t("changeSameValue");
    }
    if (!reason) next.reason = t("changeReasonPick");
    if (reason === "other" && !note.trim()) next.note = t("changeNoteNeeded");
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function checkDocument(): boolean {
    const next: typeof errors = {};
    if (!front) next.document = t("changeDocMissing");
    else if (kycHasBack(docType) && !back) next.document = t("changeDocBackMissing");
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function pick(side: "front" | "back", file: File | null) {
    if (file && file.size > MAX_PHOTO_INPUT_BYTES) {
      toast(t("photoTooBig"), "error");
      return;
    }
    if (side === "front") setFront(file);
    else setBack(file);
    setErrors({});
  }

  const secretReady =
    activeMethod === "pin"
      ? secret.length === (methodsQuery.data?.pinLength ?? 4)
      : activeMethod === "password"
        ? secret.length > 0
        : codeSent && secret.length === 4;

  function next() {
    if (step === 0 && checkDetails()) setStep(1);
    else if (step === 1 && checkDocument()) setStep(2);
    else if (step === 2 && secretReady) submit.mutate();
  }

  const title = t(field === "age" ? "changeTitleAge" : "changeTitleName");
  const busy = submit.isPending;

  const footer =
    step === 3 ? (
      <Button onClick={onClose}>{t("done")}</Button>
    ) : pending ? (
      <Button variant="outline" onClick={onClose}>
        {t("close")}
      </Button>
    ) : (
      <>
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => (step === 0 ? onClose() : (setErrors({}), setStep(step - 1)))}
        >
          {step === 0 ? t("cancel") : t("back")}
        </Button>
        <Button
          onClick={next}
          loading={busy}
          disabled={step === 2 && (!secretReady || methods.length === 0)}
        >
          {busy && progress
            ? t("kycUploading", { done: formatNumber(progress.done, lang), total: formatNumber(progress.total, lang) })
            : step === 2
              ? t("changeSubmit")
              : t("next")}
          {!busy && step < 2 && <ArrowRight className="h-4 w-4" aria-hidden />}
        </Button>
      </>
    );

  return (
    <Dialog open={open} onClose={busy ? () => {} : onClose} dismissible={!busy} title={title} footer={footer}>
      {step === 3 ? (
        <div className="flex flex-col items-center px-2 py-4 text-center" role="status">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-green-50 text-green-600">
            <CheckCircle2 className="h-6 w-6" aria-hidden />
          </span>
          <h3 className="mt-3 text-base font-semibold text-slate-900">{t("changeSentTitle")}</h3>
          <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-slate-600">{t("changeSentBody")}</p>
        </div>
      ) : (
        <>
          <StepBar step={step} />

          {step === 0 && (
            <div className="space-y-4">
              <p className="flex items-start gap-2.5 rounded-xl bg-brand-50 px-3 py-2.5 text-xs leading-relaxed text-brand-900">
                <ShieldCheck className="mt-px h-4 w-4 shrink-0 text-brand-700" aria-hidden />
                {t("changeIntro")}
              </p>

              {askedField === null && (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-slate-700">{t("changeWhat")}</span>
                  <Segmented
                    label={t("changeWhat")}
                    value={field}
                    onChange={(f) => {
                      setField(f);
                      setValue("");
                      setReason(null);
                      setErrors({});
                    }}
                    options={[
                      { value: "full_name", label: t("changeFieldName") },
                      { value: "age", label: t("changeFieldAge") },
                    ]}
                  />
                </div>
              )}

              {pending ? (
                <PendingNotice field={field} value={pending.new_value} requestId={pending.id} />
              ) : (
                <>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      {t(field === "age" ? "changeCurrentAge" : "changeCurrentName")}
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900">
                      {current ? (field === "age" ? formatNumber(current, lang) : current) : t("changeNotSet")}
                    </p>
                  </div>

                  <Field label={t(field === "age" ? "changeNewAge" : "changeNewName")} error={errors.value}>
                    {field === "age" ? (
                      <Input
                        type="number"
                        inputMode="numeric"
                        min={18}
                        max={100}
                        value={value}
                        onChange={(e) => setValue(e.target.value)}
                        className="w-32"
                      />
                    ) : (
                      <Input
                        value={value}
                        onChange={(e) => setValue(e.target.value)}
                        maxLength={80}
                        autoComplete="name"
                        placeholder={t("namePlaceholder")}
                      />
                    )}
                  </Field>

                  <ReasonPicker
                    field={field}
                    value={reason}
                    onChange={(r) => {
                      setReason(r);
                      setErrors((prev) => ({ ...prev, reason: undefined, note: undefined }));
                    }}
                    error={errors.reason}
                  />

                  <Field
                    label={reason === "other" ? t("changeNoteLabel") : `${t("changeNoteLabel")} (${t("optional")})`}
                    hint={t("changeNoteHint")}
                    error={errors.note}
                    className="mb-0"
                  >
                    <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={300} />
                  </Field>
                </>
              )}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-3.5">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">{t("changeDocTitle")}</h3>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                  {t(field === "age" ? "changeDocHintAge" : "changeDocHintName")}
                </p>
              </div>
              <div role="radiogroup" aria-label={t("changeDocTitle")} className="grid grid-cols-2 gap-2">
                {KYC_DOC_TYPES.map((type) => {
                  const Icon = KYC_DOC_ICON[type];
                  const on = type === docType;
                  return (
                    <button
                      key={type}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => {
                        setDocType(type);
                        if (!kycHasBack(type)) setBack(null);
                        setErrors({});
                      }}
                      className={cn(
                        "flex min-h-11 items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-[13px] font-semibold transition-colors",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600",
                        on
                          ? "border-brand-600 bg-brand-50 text-brand-800"
                          : "border-slate-200 bg-surface text-slate-700 hover:border-brand-300",
                      )}
                    >
                      <Icon className={cn("h-4 w-4 shrink-0", on ? "text-brand-700" : "text-slate-400")} aria-hidden />
                      <span className="min-w-0 leading-tight">{t(KYC_DOC_LABEL[type])}</span>
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <PhotoSlot
                  label={kycHasBack(docType) ? t("kycFront") : t("kycPhotoPage")}
                  file={front}
                  onPick={(file) => pick("front", file)}
                />
                {kycHasBack(docType) && <PhotoSlot label={t("kycBack")} file={back} onPick={(file) => pick("back", file)} />}
              </div>
              {errors.document && (
                <p className="text-xs text-red-600" role="alert">
                  {errors.document}
                </p>
              )}
              <p className="flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
                {t("kycPrivacy")}
              </p>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <dl className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 text-sm">
                <SummaryRow
                  label={t("changeSummaryNow")}
                  value={current ? (field === "age" ? formatNumber(current, lang) : current) : t("changeNotSet")}
                  muted
                />
                <SummaryRow
                  label={t("changeSummaryNew")}
                  value={field === "age" ? formatNumber(value.trim(), lang) : value.trim().replace(/\s+/g, " ")}
                />
                <SummaryRow label={t("changeSummaryDocument")} value={t(KYC_DOC_LABEL[docType])} muted />
              </dl>

              <div>
                <h3 className="text-sm font-semibold text-slate-900">{t("changeConfirmTitle")}</h3>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{t("changeConfirmHint")}</p>
              </div>

              {methodsQuery.isPending ? (
                <div className="skeleton h-12 rounded-xl" />
              ) : methods.length === 0 ? (
                <p className="rounded-xl bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-900">{t("confirmNoWay")}</p>
              ) : (
                <>
                  {methods.length > 1 && (
                    <Segmented
                      label={t("changeConfirmTitle")}
                      value={activeMethod!}
                      onChange={(m) => {
                        setMethod(m);
                        setSecret("");
                        setErrors({});
                      }}
                      options={methods.map((m) => ({ value: m, label: t(METHOD_LABEL[m]) }))}
                    />
                  )}

                  {activeMethod === "pin" && (
                    <PinField
                      label={t("confirmPinLabel")}
                      length={methodsQuery.data?.pinLength ?? 4}
                      value={secret}
                      onChange={(v) => {
                        setSecret(v);
                        setErrors({});
                      }}
                      masked={!showSecret}
                      onToggleMasked={() => setShowSecret((v) => !v)}
                      error={errors.secret}
                      disabled={busy}
                      autoFocus
                      className="mb-0"
                    />
                  )}

                  {activeMethod === "password" && (
                    <PasswordField
                      value={secret}
                      onChange={(v) => {
                        setSecret(v);
                        setErrors({});
                      }}
                      show={showSecret}
                      onToggle={() => setShowSecret((v) => !v)}
                      error={errors.secret}
                      onEnter={next}
                    />
                  )}

                  {activeMethod === "email_code" && (
                    <div>
                      {!codeSent ? (
                        <Button variant="outline" loading={sendCode.isPending} onClick={() => sendCode.mutate()}>
                          <Mail className="h-4 w-4" aria-hidden />
                          {t("confirmEmailSend", { email: methodsQuery.data?.emailHint ?? "" })}
                        </Button>
                      ) : (
                        <>
                          <p className="mb-2 text-xs text-slate-600">
                            {t("confirmEmailSent", { email: methodsQuery.data?.emailHint ?? "" })}
                          </p>
                          <Label className="mb-1">{t("confirmCodeLabel")}</Label>
                          <OtpInput
                            length={4}
                            value={secret}
                            onChange={(v) => {
                              setSecret(v);
                              setErrors({});
                            }}
                            disabled={busy}
                            autoFocus
                            label={t("confirmCodeLabel")}
                            digitLabel={(n) => t("authPinDigit", { n })}
                            className="justify-start gap-2 [&>input]:w-12"
                          />
                          <button
                            type="button"
                            onClick={() => sendCode.mutate()}
                            disabled={sendCode.isPending}
                            className="mt-2 text-xs font-semibold text-brand-700 hover:text-brand-800 disabled:opacity-60"
                          >
                            {t("confirmEmailResend")}
                          </button>
                        </>
                      )}
                      {errors.secret && (
                        <p className="mt-1.5 text-xs text-red-600" role="alert">
                          {errors.secret}
                        </p>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </>
      )}
    </Dialog>
  );
}

/** "Step 2 of 3" and three short bars, so the sheet never feels endless. */
function StepBar({ step }: { step: number }) {
  const { t, lang } = useI18n();
  return (
    <div className="mb-4">
      <div className="mb-1.5 flex items-baseline justify-between text-[11px]">
        <span className="font-semibold uppercase tracking-wide text-brand-700">{t(STEPS[step])}</span>
        <span className="tabular-nums text-slate-500">
          {t("changeStepOf", { n: formatNumber(step + 1, lang), total: formatNumber(STEPS.length, lang) })}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-1.5" aria-hidden>
        {STEPS.map((s, i) => (
          <span key={s} className={cn("h-1 rounded-full", i <= step ? "bg-brand-600" : "bg-slate-200")} />
        ))}
      </div>
    </div>
  );
}

function ReasonPicker({
  field,
  value,
  onChange,
  error,
}: {
  field: ProfileChangeField;
  value: ProfileChangeReason | null;
  onChange: (reason: ProfileChangeReason) => void;
  error?: string;
}) {
  const { t } = useI18n();
  const id = useId();
  return (
    <div role="radiogroup" aria-labelledby={id}>
      <p id={id} className="mb-1.5 text-sm font-medium text-slate-700">
        {t("changeReasonLabel")}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {CHANGE_REASONS[field].map((r) => {
          const on = r === value;
          return (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(r)}
              className={cn(
                "inline-flex h-8 items-center rounded-full border px-3 text-xs font-semibold transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600",
                on
                  ? "border-brand-700 bg-brand-700 text-white"
                  : "border-slate-200 bg-surface text-slate-700 hover:border-brand-300",
              )}
            >
              {t(REASON_LABEL[r])}
            </button>
          );
        })}
      </div>
      {error && (
        <p className="mt-1 text-xs text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function SummaryRow({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="grid grid-cols-[6rem_minmax(0,1fr)] gap-2 px-3 py-2">
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className={cn("break-words text-sm", muted ? "text-slate-600" : "font-semibold text-slate-900")}>{value}</dd>
    </div>
  );
}

function PasswordField({
  value,
  onChange,
  show,
  onToggle,
  error,
  onEnter,
}: {
  value: string;
  onChange: (value: string) => void;
  show: boolean;
  onToggle: () => void;
  error?: string;
  onEnter: () => void;
}) {
  const { t } = useI18n();
  return (
    <Field label={t("confirmPasswordLabel")} error={error} className="mb-0">
      <div className="relative">
        <Input
          type={show ? "text" : "password"}
          autoComplete="current-password"
          autoFocus
          className="pr-11"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") onEnter();
          }}
        />
        <button
          type="button"
          onClick={onToggle}
          aria-label={t(show ? "confirmHidePassword" : "confirmShowPassword")}
          className="absolute right-1 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:text-slate-600"
        >
          {show ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
        </button>
      </div>
    </Field>
  );
}

/** Takes back a request nobody has decided yet. */
export function useCancelChange() {
  const { t } = useI18n();
  const { profile } = useSession();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => cancelProfileChange(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["my-profile-changes", profile?.id] });
      toast(t("changeCancelled"));
    },
    onError: (e) => toast(errorMessage(e), "error"),
  });
}

/** A request already waiting: what it asks for, and a way to take it back. */
export function PendingNotice({
  field,
  value,
  requestId,
  className,
}: {
  field: ProfileChangeField;
  value: string;
  requestId: string;
  className?: string;
}) {
  const { t, lang } = useI18n();
  const cancel = useCancelChange();
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2",
        className,
      )}
    >
      <p className="min-w-0 text-xs leading-relaxed text-amber-900">
        {field === "age"
          ? t("changePendingAge", { value: formatNumber(value, lang) })
          : t("changePendingName", { value })}
      </p>
      <button
        type="button"
        onClick={() => cancel.mutate(requestId)}
        disabled={cancel.isPending}
        className="shrink-0 text-xs font-semibold text-amber-900 underline-offset-2 hover:underline disabled:opacity-60"
      >
        {t("changeCancel")}
      </button>
    </div>
  );
}

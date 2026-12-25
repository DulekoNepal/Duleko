import { supabase } from "./supabase";
import { translateStatic, type StringKey } from "./i18n";
import { localMobile } from "./phone-auth";
import { IMAGE_MAX_SIDE, shrinkImage } from "./image";

/**
 * 4-digit email codes and 4-digit PINs, through the `account-auth` edge
 * function (migration 8100). Each helper either finishes its job - often
 * signing the person in - or throws an AccountAuthError whose message is
 * already in their language.
 */

export class AccountAuthError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

/** The function's answer codes, in the person's words. */
const MESSAGES: Record<string, StringKey> = {
  bad_email: "authEmailInvalid",
  email_taken: "authEmailTaken",
  no_account: "authNoAccount",
  too_soon: "authCodeTooSoon",
  too_many: "authCodeTooMany",
  busy: "authEmailBusy",
  email_limit: "authEmailLimit",
  email_failed: "authEmailFailed",
  code_wrong: "authCodeWrong",
  code_expired: "authCodeExpired",
  code_locked: "authCodeLocked",
  bad_phone: "authPhoneInvalid",
  phone_taken: "authPhoneTaken",
  bad_pin: "authPinIncomplete",
  weak_pin: "authPinWeak",
  pin_wrong: "authWrongPhoneOrPin",
  pin_locked: "authPinLocked",
  no_pin: "wrongPin",
  signed_out: "somethingWrong",
  // A forgotten PIN (8800)
  no_phone_account: "pinResetNoAccount",
  use_email: "pinResetUseEmail",
  use_team: "somethingWrong",
  reset_details: "pinResetDetailsMissing",
  reset_photo: "pinResetPhotoBad",
  id_needed: "pinResetIdNeeded",
  reset_too_many: "pinResetTooMany",
  reset_key: "pinResetKeyGone",
  reset_not_ready: "pinResetNotReady",
};

type Answer = Record<string, unknown> & { error?: string };

async function call(
  action: string,
  fields: Record<string, unknown>,
  /** Codes worded for this step rather than for signing in. */
  wording: Record<string, StringKey> = {},
): Promise<Answer> {
  const { data, error } = await supabase.functions.invoke<Answer>("account-auth", {
    body: { action, ...fields },
  });
  if (error || !data) throw new AccountAuthError("server", translateStatic("somethingWrong"));
  if (data.error) {
    let message = translateStatic(wording[data.error] ?? MESSAGES[data.error] ?? "somethingWrong");
    for (const [key, value] of Object.entries(data)) message = message.replace(`{${key}}`, String(value));
    // "{left} tries left" with no count to show reads as a typo.
    if (data.error === "code_wrong" && data.left === undefined) message = translateStatic("invalidOrExpiredCode");
    throw new AccountAuthError(data.error, message);
  }
  return data;
}

/** Signs in with whatever the function handed back. */
async function finishSignIn(answer: Answer): Promise<void> {
  if (typeof answer.token_hash === "string") {
    const { error } = await supabase.auth.verifyOtp({ token_hash: answer.token_hash, type: "magiclink" });
    if (error) throw error;
    return;
  }
  const { error } = await supabase.auth.signInWithPassword({
    phone: String(answer.phone),
    password: String(answer.password),
  });
  if (error) throw error;
}

export async function sendEmailCode(email: string, purpose: "signup" | "reset", lang: "en" | "ne"): Promise<void> {
  await call("email_code_send", { email: email.trim(), purpose, lang });
}

/** The right code signs them in; the app then asks for a password. */
export async function verifyEmailCode(email: string, code: string): Promise<void> {
  await finishSignIn(await call("email_code_verify", { email: email.trim(), code }));
}

export async function pinSignUp(phone: string, pin: string): Promise<void> {
  await finishSignIn(await call("pin_sign_up", { phone: localMobile(phone), pin }));
}

export async function pinSignIn(phone: string, pin: string): Promise<void> {
  await finishSignIn(await call("pin_sign_in", { phone: localMobile(phone), pin }));
}

/** Confirms the signed-in person's 4-digit PIN (wrong tries count towards the lock). */
export async function checkMyPin(pin: string): Promise<void> {
  await call("pin_check", { pin });
}

/**
 * Settings: a new PIN. `currentPin` for an account that has one already
 * (4 or old 6 digits); `phone` when an email or Google account adds one.
 */
export async function setMyPin(input: { pin: string; currentPin?: string; phone?: string }): Promise<void> {
  await call("pin_set", {
    pin: input.pin,
    current_pin: input.currentPin,
    phone: input.phone ? localMobile(input.phone) : undefined,
  });
}

/** 4, 6 (an older PIN), or null when no account signs in with this number. */
export async function phonePinLength(phone: string): Promise<4 | 6 | null> {
  const { data, error } = await supabase.rpc("phone_pin_length", { p_phone: localMobile(phone) });
  if (error) throw error;
  return data === 4 || data === 6 ? data : null;
}

export interface MyPin {
  /** 98XXXXXXXX */
  phone: string;
  length: 4 | 6;
}

/** The number + PIN this account can sign in with, if it has one. */
export async function getMyPin(): Promise<MyPin | null> {
  const { data, error } = await supabase.rpc("my_pin");
  if (error) throw error;
  return data ? (data as MyPin) : null;
}

// ---- "it's really me", before a name or age change (9400) -----------------

/** Wrong answers here are about this account, not a phone number. */
const CONFIRM_WORDING: Record<string, StringKey> = {
  pin_wrong: "confirmPinWrong",
  pin_locked: "confirmPinLocked",
  password_wrong: "confirmPasswordWrong",
  password_locked: "confirmPasswordLocked",
  no_pin: "confirmNoPin",
  no_password: "confirmNoPassword",
  no_email: "confirmNoEmail",
};

/** Sends a 4-digit code to the signed-in member's own email. */
export async function sendIdentityCode(lang: "en" | "ne"): Promise<void> {
  await call("identity_code_send", { lang }, CONFIRM_WORDING);
}

export type IdentityProof =
  | { method: "pin"; pin: string }
  | { method: "password"; password: string }
  | { method: "email_code"; code: string };

/**
 * Checks the PIN, password or email code. Once it passes, the next
 * request sent in the following 10 minutes counts as confirmed.
 */
export async function confirmIdentity(proof: IdentityProof): Promise<void> {
  await call("identity_confirm", { ...proof }, CONFIRM_WORDING);
}

// ---- a forgotten PIN (8800) ------------------------------------------------

/**
 * How this number gets back in: a code to the account's email (shown
 * half-hidden), or a request to the Duleko team - with a photo of the ID
 * when the account passed an ID check.
 */
export type PinResetRoute = { route: "email"; emailHint: string } | { route: "staff"; needsId: boolean };

export async function startPinReset(phone: string): Promise<PinResetRoute> {
  const answer = await call("pin_reset_start", { phone: localMobile(phone) });
  return answer.route === "email"
    ? { route: "email", emailHint: String(answer.email_hint) }
    : { route: "staff", needsId: Boolean(answer.needs_id) };
}

export async function sendPinResetCode(phone: string, lang: "en" | "ne"): Promise<void> {
  await call("pin_reset_email_send", { phone: localMobile(phone), lang });
}

/**
 * The one-time key a reset is finished with. Only the phone that asked
 * holds it; the server keeps just its hash.
 */
export interface ResetTicket {
  id: string;
  key: string;
  /** 98XXXXXXXX */
  phone: string;
}

function ticketFrom(answer: Answer, phone: string): ResetTicket {
  return { id: String(answer.request_id), key: String(answer.key), phone: localMobile(phone) };
}

/** The right code gives a ticket that's ready at once (for 15 minutes). */
export async function verifyPinResetCode(phone: string, code: string): Promise<ResetTicket> {
  return ticketFrom(await call("pin_reset_email_verify", { phone: localMobile(phone), code }), phone);
}

export interface PinResetAsk {
  phone: string;
  fullName: string;
  area: string;
  skill: string;
  coworker: string;
  idPhoto: File | null;
}

function fileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/** Asks the team. The ticket is kept on this phone until it's used. */
export async function askPinReset(input: PinResetAsk, lang: "en" | "ne"): Promise<ResetTicket> {
  const idPhoto = input.idPhoto ? await fileAsDataUrl(await shrinkImage(input.idPhoto, IMAGE_MAX_SIDE.kyc, 0.88)) : undefined;
  const ticket = ticketFrom(
    await call("pin_reset_request", {
      phone: localMobile(input.phone),
      full_name: input.fullName.trim(),
      area: input.area.trim(),
      skill: input.skill.trim(),
      coworker: input.coworker.trim() || undefined,
      id_photo: idPhoto,
      lang,
    }),
    input.phone,
  );
  saveResetTicket(ticket);
  return ticket;
}

/**
 * Where a request stands. "waiting" is approved but inside its 24 hours;
 * "ready" means the new PIN can be chosen now.
 */
export type PinResetState = "pending" | "waiting" | "ready" | "rejected" | "cancelled" | "used" | "expired";

export interface PinResetStatus {
  state: PinResetState;
  readyAt: string | null;
  rejectReason: string | null;
}

export async function pinResetStatus(ticket: ResetTicket): Promise<PinResetStatus> {
  const answer = await call("pin_reset_status", { request_id: ticket.id, key: ticket.key });
  return {
    state: answer.status as PinResetState,
    readyAt: (answer.ready_at as string | null) ?? null,
    rejectReason: (answer.reject_reason as string | null) ?? null,
  };
}

/** Saves the new PIN and signs in. */
export async function finishPinReset(ticket: ResetTicket, pin: string): Promise<void> {
  const answer = await call("pin_reset_finish", { request_id: ticket.id, key: ticket.key, pin });
  if (readResetTicket()?.id === ticket.id) forgetResetTicket();
  await finishSignIn(answer);
}

const TICKET_KEY = "duleko.pinReset";

export function readResetTicket(): ResetTicket | null {
  try {
    const raw = window.localStorage.getItem(TICKET_KEY);
    const t = raw ? (JSON.parse(raw) as Partial<ResetTicket>) : null;
    return t?.id && t.key && t.phone ? (t as ResetTicket) : null;
  } catch {
    return null;
  }
}

function saveResetTicket(ticket: ResetTicket): void {
  try {
    window.localStorage.setItem(TICKET_KEY, JSON.stringify(ticket));
  } catch {
    // No storage: the request still reaches the team, but this phone
    // can't finish it - the waiting screen says to keep the app open.
  }
}

export function forgetResetTicket(): void {
  try {
    window.localStorage.removeItem(TICKET_KEY);
  } catch {
    // Nothing kept, nothing to forget.
  }
}

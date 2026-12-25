// =====================================================================
// Duleko :: account-auth
// =====================================================================
// 4-digit email codes and 4-digit PINs - see migration 8100.
//
// Every call is a POST with { action, ...fields } and answers 200 with
// either the result or { error: "<code>", ... } for the app to put in the
// person's own words. Only a broken request or a crash is a non-200.
//
//   email_code_send   { email, purpose: "signup" | "reset", lang }
//   email_code_verify { email, code }            -> { token_hash }
//   pin_sign_up       { phone, pin }             -> { phone, password }
//   pin_sign_in       { phone, pin }             -> { token_hash } | { phone, password }
//   pin_check         { pin }        (signed in) -> { ok }
//   pin_set           { pin, current_pin?, phone? } (signed in) -> { ok }
//
// A forgotten PIN (migration 8800):
//
//   pin_reset_start        { phone }              -> { route: "email", email_hint } | { route: "staff", needs_id }
//   pin_reset_email_send   { phone, lang }        -> { ok }
//   pin_reset_email_verify { phone, code }        -> { request_id, key }
//   pin_reset_request      { phone, full_name, area, skill, coworker?, id_photo?, lang } -> { request_id, key }
//   pin_reset_status       { request_id, key }    -> { status, ready_at, reject_reason }
//   pin_reset_finish       { request_id, key, pin } -> { token_hash } | { phone, password }
//
// "It's really me" before a name or age change (migration 9400):
//
//   identity_code_send  { lang }                (signed in) -> { ok }
//   identity_confirm    { method: "pin", pin } | { method: "password", password }
//                       | { method: "email_code", code }   (signed in) -> { ok }
//
// A check that passes is written to identity_checks; the app then has 10
// minutes to send one request with it (request_profile_change).
//
// An account with a confirmed email resets by a code sent there; any
// other asks the team, who approve it on /staff/pins. Either way the app
// is handed a one-time key, and only that key can choose the new PIN.
//
// A sign-in comes back one of two ways. An account with an email gets a
// one-time magic-link token the app redeems with verifyOtp - its email
// password is never touched. A phone-only account has no email to hang
// that on, so its Supabase password is replaced with a fresh random one
// that only this answer carries, and the app signs in with that.
//
// Deploy with --no-verify-jwt: signed-out people call it. The signed-in
// actions check the caller's token themselves.
//
// Secrets: PIN_PEPPER (new, never change it), BREVO_API_KEY and
// NOTIFY_EMAIL_FROM (shared with send-notifications).
import { createClient, type User } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const env = (key: string, fallback = "") => Deno.env.get(key) ?? fallback;

const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
  auth: { persistSession: false, autoRefreshToken: false },
});

const CODE_TTL_MINUTES = 10;
const RESEND_SECONDS = 45;
const CODES_PER_HOUR = 5;
const CODE_TRIES = 5;
const CODE_FAILS_PER_DAY = 10;
/** A rough brake on someone mailing codes to strangers to burn the Brevo allowance. */
const CODES_PER_HOUR_ALL = 60;
/** After an email code checks out, the new PIN has this long. */
const EMAIL_RESET_MINUTES = 15;
const RESET_REQUESTS_PER_DAY = 3;
const RESET_REQUESTS_PER_DAY_ALL = 40;
/** A photo of an ID, after the app has shrunk it. */
const ID_PHOTO_MAX_BYTES = 3 * 1024 * 1024;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function reply(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
}

const fail = (error: string, extra: Record<string, unknown> = {}) => reply({ error, ...extra });

// ---- small helpers ----------------------------------------------------

async function hmac(message: string): Promise<string> {
  const pepper = env("PIN_PEPPER");
  if (pepper.length < 32) throw new Error("PIN_PEPPER is not set");
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pepper),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function fourDigits(): string {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 10000;
  return String(n).padStart(4, "0");
}

function randomPassword(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(30));
  return "Duleko-" + btoa(String.fromCharCode(...bytes)).replace(/[+/=]/g, "x");
}

function cleanEmail(raw: unknown): string | null {
  const email = String(raw ?? "").trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254 ? email : null;
}

/** 98XXXXXXXX, or null. Same rule as isNepaliMobile in phone-auth.ts. */
function cleanPhone(raw: unknown): string | null {
  let digits = String(raw ?? "").replace(/\D/g, "");
  if (digits.length > 10 && digits.startsWith("977")) digits = digits.slice(3);
  return /^9[678]\d{8}$/.test(digits) ? digits : null;
}

const isFourDigits = (pin: unknown): pin is string => typeof pin === "string" && /^\d{4}$/.test(pin);

/** Same rule as isWeakPin in phone-auth.ts: 1111, 1234, 4321, 1212. */
function isWeakPin(pin: string): boolean {
  if (/^(\d)\1+$/.test(pin)) return true;
  const steps = pin.split("").slice(1).map((d, i) => Number(d) - Number(pin[i]));
  if (steps.every((s) => s === 1) || steps.every((s) => s === -1)) return true;
  const half = pin.slice(0, pin.length / 2);
  return pin === half + half;
}

const pinHash = (userId: string, pin: string) => hmac(`pin:${userId}:${pin}`);
const codeHash = (email: string, code: string) => hmac(`code:${email}:${code}`);
const resetKeyHash = (requestId: string, key: string) => hmac(`reset:${requestId}:${key}`);

function randomKey(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** A short line of text from the form: trimmed, single-spaced, at most `max` long. */
function cleanText(raw: unknown, max = 100): string {
  return String(raw ?? "").trim().replace(/\s+/g, " ").slice(0, max);
}

/** s***@gmail.com - enough to recognise, not enough to learn. */
function maskEmail(email: string): string {
  const [name, domain] = email.split("@");
  return `${name.slice(0, 1)}${"*".repeat(Math.max(2, Math.min(name.length - 1, 6)))}@${domain}`;
}

/** 5 wrong: 15 minutes. 10: an hour. 15 and on: a day. */
function lockFor(failed: number): number | null {
  if (failed >= 15) return 24 * 60;
  if (failed >= 10 && failed % 5 === 0) return 60;
  if (failed >= 5 && failed % 5 === 0) return 15;
  return null;
}

async function signedInUser(req: Request): Promise<User | null> {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!token) return null;
  // Asks Supabase Auth, so an expired or forged token gets nothing.
  const { data } = await admin.auth.getUser(token);
  return data.user ?? null;
}

/** How the app signs this account in, without ever learning a password it could keep. */
async function sessionFor(user: User): Promise<Record<string, unknown>> {
  if (user.email && user.email_confirmed_at) {
    const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email: user.email });
    if (error) throw error;
    return { token_hash: data.properties.hashed_token };
  }
  const password = randomPassword();
  const { error } = await admin.auth.admin.updateUserById(user.id, { password });
  if (error) throw error;
  return { phone: `+${String(user.phone).replace(/\D/g, "")}`, password };
}

// ---- email ------------------------------------------------------------

const EMAIL_COPY = {
  en: {
    subject: (code: string) => `${code} is your Duleko code`,
    signup: "Enter this code in Duleko to finish creating your account.",
    reset: "Enter this code in Duleko to choose a new password.",
    pin_reset: "Enter this code in Duleko to choose a new PIN.",
    confirm: "Enter this code in Duleko to confirm it's you. Never share it with anyone, not even Duleko staff.",
    expiry: `It works for ${CODE_TTL_MINUTES} minutes. If you didn't ask for it, you can ignore this email.`,
  },
  ne: {
    subject: (code: string) => `तपाईंको डुलेको कोड ${code} हो`,
    signup: "खाता बनाउने काम पूरा गर्न डुलेकोमा यो कोड हाल्नुहोस्।",
    reset: "नयाँ पासवर्ड राख्न डुलेकोमा यो कोड हाल्नुहोस्।",
    pin_reset: "नयाँ पिन राख्न डुलेकोमा यो कोड हाल्नुहोस्।",
    confirm: "तपाईं नै हो भनी पुष्टि गर्न डुलेकोमा यो कोड हाल्नुहोस्। यो कोड कसैलाई नदिनुहोस्, डुलेकोको टोलीलाई पनि।",
    expiry: `यो कोड ${CODE_TTL_MINUTES} मिनेटसम्म मात्र चल्छ। तपाईंले नमाग्नुभएको हो भने यो इमेल बेवास्ता गर्नुहोस्।`,
  },
} as const;

class EmailLimitReached extends Error {}

type CodePurpose = "signup" | "reset" | "pin_reset" | "confirm";

async function sendCodeEmail(to: string, code: string, purpose: CodePurpose, lang: "en" | "ne") {
  const key = env("BREVO_API_KEY");
  if (!key) throw new Error("BREVO_API_KEY is not set");
  const c = EMAIL_COPY[lang];
  const raw = env("NOTIFY_EMAIL_FROM", "Duleko <no-reply@duleko.com>");
  const match = raw.match(/^(.*)<(.+)>$/);
  const sender = match ? { name: match[1].trim(), email: match[2].trim() } : { name: "Duleko", email: raw.trim() };
  const line = c[purpose];

  const html = `<!doctype html>
<html lang="${lang}">
  <body style="margin:0;padding:24px;background:#f8fafc;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#0f172a">
    <div style="max-width:420px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:28px 24px;text-align:center">
      <div style="font-size:18px;font-weight:700;color:#0f766e;margin-bottom:16px">Duleko</div>
      <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#475569">${line}</p>
      <div style="display:inline-block;font-size:34px;font-weight:700;letter-spacing:12px;padding:12px 20px 12px 32px;border-radius:12px;background:#f0fdfa;color:#0f172a">${code}</div>
      <p style="margin:20px 0 0;font-size:12px;line-height:1.5;color:#94a3b8">${c.expiry}</p>
    </div>
  </body>
</html>`;

  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": key, "Content-Type": "application/json", Accept: "application/json" },
    signal: AbortSignal.timeout(10_000),
    body: JSON.stringify({
      sender,
      to: [{ email: to }],
      subject: c.subject(code),
      htmlContent: html,
      textContent: `${code}\n\n${line}\n${c.expiry}`,
    }),
  });
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 300);
    if (res.status === 402 || detail.includes("not_enough_credits")) throw new EmailLimitReached(detail);
    throw new Error(`brevo ${res.status}: ${detail}`);
  }
}

async function userByEmail(email: string): Promise<{ id: string; confirmed: boolean } | null> {
  const { data, error } = await admin.rpc("auth_user_by_email", { p_email: email });
  if (error) throw error;
  return (data as { id: string; confirmed: boolean }[])[0] ?? null;
}

async function emailCodeSend(body: Record<string, unknown>): Promise<Response> {
  const email = cleanEmail(body.email);
  if (!email) return fail("bad_email");
  const purpose = body.purpose === "reset" ? "reset" : "signup";
  const lang = body.lang === "ne" ? "ne" : "en";

  const existing = await userByEmail(email);
  if (purpose === "signup" && existing?.confirmed) return fail("email_taken");
  if (purpose === "reset" && !existing) return fail("no_account");
  return await sendCode(email, purpose, lang);
}

/** Makes a code for this email and mails it, within the send limits. */
async function sendCode(email: string, purpose: CodePurpose, lang: "en" | "ne"): Promise<Response> {
  const now = Date.now();
  const { data: row } = await admin.from("auth_email_codes").select("*").eq("email", email).maybeSingle();
  const hourFresh = row && now - Date.parse(row.hour_start) < 3600_000;
  const dayFresh = row && now - Date.parse(row.day_start) < 86400_000;

  if (row && dayFresh && row.day_failed >= CODE_FAILS_PER_DAY) return fail("code_locked");
  if (row) {
    const wait = Math.ceil(RESEND_SECONDS - (now - Date.parse(row.last_sent_at)) / 1000);
    if (wait > 0) return fail("too_soon", { wait });
  }
  if (hourFresh && row.hour_count >= CODES_PER_HOUR) return fail("too_many");

  const { count } = await admin
    .from("auth_email_codes")
    .select("email", { count: "exact", head: true })
    .gt("last_sent_at", new Date(now - 3600_000).toISOString());
  if ((count ?? 0) >= CODES_PER_HOUR_ALL) return fail("busy");

  const code = fourDigits();
  const { error } = await admin.from("auth_email_codes").upsert({
    email,
    purpose,
    code_hash: await codeHash(email, code),
    expires_at: new Date(now + CODE_TTL_MINUTES * 60_000).toISOString(),
    attempts: 0,
    last_sent_at: new Date(now).toISOString(),
    hour_start: hourFresh ? row.hour_start : new Date(now).toISOString(),
    hour_count: (hourFresh ? row.hour_count : 0) + 1,
    day_start: dayFresh ? row.day_start : new Date(now).toISOString(),
    day_failed: dayFresh ? row.day_failed : 0,
  });
  if (error) throw error;

  try {
    await sendCodeEmail(email, code, purpose, lang);
  } catch (err) {
    // Let them try again straight away rather than wait out a code that never left.
    await admin.from("auth_email_codes").update({ last_sent_at: new Date(0).toISOString() }).eq("email", email);
    if (err instanceof EmailLimitReached) return fail("email_limit");
    console.error(err);
    return fail("email_failed");
  }
  return reply({ ok: true });
}

async function emailCodeVerify(body: Record<string, unknown>): Promise<Response> {
  const email = cleanEmail(body.email);
  const code = String(body.code ?? "");
  if (!email) return fail("code_wrong");
  const taken = await takeCode(email, code);
  if (taken instanceof Response) return taken;
  const row = taken;
  // A code mailed for a forgotten PIN only resets the PIN, and one that
  // confirms a signed-in member (9400) only does that - neither signs in.
  if (row.purpose !== "signup" && row.purpose !== "reset") return fail("code_wrong");

  let found = await userByEmail(email);
  if (!found) {
    if (row.purpose !== "signup") return fail("no_account");
    const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
    if (error) throw error;
    found = { id: data.user.id, confirmed: true };
  } else if (!found.confirmed) {
    // An old sign-up that never confirmed: the code just did.
    const { error } = await admin.auth.admin.updateUserById(found.id, { email_confirm: true });
    if (error) throw error;
  }

  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (error) throw error;
  return reply({ token_hash: data.properties.hashed_token });
}

/**
 * Checks a typed code against the live one for this email, counting
 * wrong tries. Right: the code is used up and its row comes back.
 */
async function takeCode(email: string, code: string): Promise<{ purpose: CodePurpose } | Response> {
  if (!/^\d{4}$/.test(code)) return fail("code_wrong");
  const { data: row } = await admin.from("auth_email_codes").select("*").eq("email", email).maybeSingle();
  if (!row || Date.parse(row.expires_at) < Date.now()) return fail("code_expired");
  const dayFresh = Date.now() - Date.parse(row.day_start) < 86400_000;
  if (dayFresh && row.day_failed >= CODE_FAILS_PER_DAY) return fail("code_locked");
  if (row.attempts >= CODE_TRIES) return fail("code_expired");

  if (!sameText(row.code_hash, await codeHash(email, code))) {
    const attempts = row.attempts + 1;
    await admin
      .from("auth_email_codes")
      .update({
        attempts,
        day_start: dayFresh ? row.day_start : new Date().toISOString(),
        day_failed: (dayFresh ? row.day_failed : 0) + 1,
      })
      .eq("email", email);
    return fail(attempts >= CODE_TRIES ? "code_expired" : "code_wrong", { left: CODE_TRIES - attempts });
  }

  await admin.from("auth_email_codes").delete().eq("email", email);
  return row as { purpose: CodePurpose };
}

// ---- PINs -------------------------------------------------------------

interface PinRow {
  user_id: string;
  phone: string;
  pin_hash: string;
  failed_count: number;
  locked_until: string | null;
}

/** Checks a PIN against its row, counting wrong tries and locking. */
async function checkPin(row: PinRow, pin: string): Promise<Response | null> {
  if (row.locked_until && Date.parse(row.locked_until) > Date.now()) {
    return fail("pin_locked", { minutes: Math.ceil((Date.parse(row.locked_until) - Date.now()) / 60_000) });
  }
  if (sameText(row.pin_hash, await pinHash(row.user_id, pin))) {
    if (row.failed_count > 0 || row.locked_until) {
      await admin.from("account_pins").update({ failed_count: 0, locked_until: null }).eq("user_id", row.user_id);
    }
    return null;
  }
  const failed = row.failed_count + 1;
  const minutes = lockFor(failed);
  await admin
    .from("account_pins")
    .update({
      failed_count: failed,
      locked_until: minutes ? new Date(Date.now() + minutes * 60_000).toISOString() : null,
    })
    .eq("user_id", row.user_id);
  return minutes ? fail("pin_locked", { minutes }) : fail("pin_wrong", { left: 5 - (failed % 5) });
}

async function pinSignUp(body: Record<string, unknown>): Promise<Response> {
  const phone = cleanPhone(body.phone);
  if (!phone) return fail("bad_phone");
  if (!isFourDigits(body.pin)) return fail("bad_pin");
  if (isWeakPin(body.pin)) return fail("weak_pin");

  const { data: taken, error: takenError } = await admin.rpc("phone_account_exists", { p_phone: phone });
  if (takenError) throw takenError;
  if (taken) return fail("phone_taken");

  const password = randomPassword();
  const { data, error } = await admin.auth.admin.createUser({
    phone: `+977${phone}`,
    phone_confirm: true,
    password,
  });
  if (error) {
    if (/already|exists|registered/i.test(error.message)) return fail("phone_taken");
    throw error;
  }
  const { error: pinError } = await admin.from("account_pins").insert({
    user_id: data.user.id,
    phone,
    pin_hash: await pinHash(data.user.id, body.pin),
  });
  if (pinError) {
    await admin.auth.admin.deleteUser(data.user.id);
    throw pinError;
  }
  return reply({ phone: `+977${phone}`, password });
}

async function pinSignIn(body: Record<string, unknown>): Promise<Response> {
  const phone = cleanPhone(body.phone);
  if (!phone || !isFourDigits(body.pin)) return fail("pin_wrong");
  const { data: row } = await admin.from("account_pins").select("*").eq("phone", phone).maybeSingle();
  if (!row) return fail("pin_wrong");

  const refused = await checkPin(row as PinRow, body.pin);
  if (refused) return refused;

  const { data, error } = await admin.auth.admin.getUserById(row.user_id);
  if (error || !data.user) throw error ?? new Error("account missing");
  return reply(await sessionFor(data.user));
}

async function pinCheck(req: Request, body: Record<string, unknown>): Promise<Response> {
  const user = await signedInUser(req);
  if (!user) return fail("signed_out");
  if (!isFourDigits(body.pin)) return fail("pin_wrong");
  const { data: row } = await admin.from("account_pins").select("*").eq("user_id", user.id).maybeSingle();
  if (!row) return fail("no_pin");
  return (await checkPin(row as PinRow, body.pin)) ?? reply({ ok: true });
}

/**
 * Settings: change a PIN (the current one first), move an old 6-digit PIN
 * to 4 digits, or add a mobile number + PIN to an email or Google account.
 */
async function pinSet(req: Request, body: Record<string, unknown>): Promise<Response> {
  const user = await signedInUser(req);
  if (!user) return fail("signed_out");
  if (!isFourDigits(body.pin)) return fail("bad_pin");
  if (isWeakPin(body.pin)) return fail("weak_pin");

  const { data: row } = await admin.from("account_pins").select("*").eq("user_id", user.id).maybeSingle();
  const isPhoneAccount = !user.email && Boolean(user.phone);
  let phone: string | null;

  if (row) {
    const current = String(body.current_pin ?? "");
    if (!isFourDigits(current)) return fail("pin_wrong");
    const refused = await checkPin(row as PinRow, current);
    if (refused) return refused;
    phone = row.phone;
  } else if (isPhoneAccount) {
    const current = String(body.current_pin ?? "");
    const { data: ok, error } = await admin.rpc("legacy_pin_matches", { p_user: user.id, p_pin: current });
    if (error) throw error;
    if (!/^\d{6}$/.test(current) || !ok) return fail("pin_wrong");
    phone = cleanPhone(user.phone);
  } else {
    phone = cleanPhone(body.phone);
    if (!phone) return fail("bad_phone");
    const { data: used, error } = await admin.rpc("phone_used_by_other", { p_phone: phone, p_user: user.id });
    if (error) throw error;
    if (used) return fail("phone_taken");
  }
  if (!phone) return fail("bad_phone");

  return (await writePin(user.id, phone, body.pin, isPhoneAccount && !row)) ?? reply({ ok: true });
}

/**
 * Saves a new PIN for this account and clears any lock. `retireOldPin`:
 * an old 6-digit PIN was the account's password, so replace that too.
 */
async function writePin(userId: string, phone: string, pin: string, retireOldPin: boolean): Promise<Response | null> {
  const { error } = await admin.from("account_pins").upsert({
    user_id: userId,
    phone,
    pin_hash: await pinHash(userId, pin),
    failed_count: 0,
    locked_until: null,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    if (error.code === "23505") return fail("phone_taken");
    throw error;
  }
  if (retireOldPin) {
    const { error: pwError } = await admin.auth.admin.updateUserById(userId, { password: randomPassword() });
    if (pwError) throw pwError;
  }
  return null;
}

// ---- forgotten PINs ---------------------------------------------------

interface PhoneAccount {
  id: string;
  email: string | null;
  email_confirmed: boolean;
  /** A 4-digit PIN (8100); false for an old 6-digit phone account. */
  has_pin: boolean;
  profile_id: string | null;
  id_checked: boolean;
}

async function accountByPhone(phone: string): Promise<PhoneAccount | null> {
  const { data, error } = await admin.rpc("auth_account_by_phone", { p_phone: phone });
  if (error) throw error;
  return (data as PhoneAccount[])[0] ?? null;
}

/** Which way back this number has: a code to its email, or the team. */
async function pinResetStart(body: Record<string, unknown>): Promise<Response> {
  const phone = cleanPhone(body.phone);
  if (!phone) return fail("bad_phone");
  const account = await accountByPhone(phone);
  if (!account) return fail("no_phone_account");
  if (account.email && account.email_confirmed) {
    return reply({ route: "email", email_hint: maskEmail(account.email) });
  }
  return reply({ route: "staff", needs_id: account.id_checked });
}

async function pinResetEmailSend(body: Record<string, unknown>): Promise<Response> {
  const phone = cleanPhone(body.phone);
  if (!phone) return fail("bad_phone");
  const account = await accountByPhone(phone);
  if (!account) return fail("no_phone_account");
  if (!account.email || !account.email_confirmed) return fail("use_team");
  return await sendCode(account.email.toLowerCase(), "pin_reset", body.lang === "ne" ? "ne" : "en");
}

/** Saves a reset and hands back the one key that can use it. */
async function newResetRequest(
  fields: Record<string, unknown>,
): Promise<{ request_id: string; key: string }> {
  const id = crypto.randomUUID();
  const key = randomKey();
  const { error } = await admin
    .from("pin_reset_requests")
    .insert({ id, key_hash: await resetKeyHash(id, key), ...fields });
  if (error) throw error;
  return { request_id: id, key };
}

async function pinResetEmailVerify(body: Record<string, unknown>): Promise<Response> {
  const phone = cleanPhone(body.phone);
  if (!phone) return fail("bad_phone");
  const account = await accountByPhone(phone);
  if (!account?.email || !account.email_confirmed) return fail("code_expired");

  const taken = await takeCode(account.email.toLowerCase(), String(body.code ?? ""));
  if (taken instanceof Response) return taken;
  if (taken.purpose !== "pin_reset") return fail("code_wrong");

  const now = Date.now();
  return reply(
    await newResetRequest({
      user_id: account.id,
      phone,
      via: "email",
      status: "approved",
      ready_at: new Date(now).toISOString(),
      expires_at: new Date(now + EMAIL_RESET_MINUTES * 60_000).toISOString(),
    }),
  );
}

/** "data:image/webp;base64,..." -> bytes and type, or null. */
function decodePhoto(raw: unknown): { bytes: Uint8Array; type: string; ext: string } | null {
  const match = String(raw ?? "").match(/^data:(image\/(jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const binary = atob(match[3]);
  if (binary.length > ID_PHOTO_MAX_BYTES) return null;
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return { bytes, type: match[1], ext: match[2] === "jpeg" ? "jpg" : match[2] };
}

/** A phone-only account asks the team. See migration 8800. */
async function pinResetRequest(body: Record<string, unknown>): Promise<Response> {
  const phone = cleanPhone(body.phone);
  if (!phone) return fail("bad_phone");
  const fullName = cleanText(body.full_name);
  const area = cleanText(body.area);
  const skill = cleanText(body.skill);
  const coworker = cleanText(body.coworker) || null;
  if (fullName.length < 2 || area.length < 2 || skill.length < 2) return fail("reset_details");

  const account = await accountByPhone(phone);
  if (!account) return fail("no_phone_account");
  if (account.email && account.email_confirmed) return fail("use_email");
  const photo = body.id_photo ? decodePhoto(body.id_photo) : null;
  if (body.id_photo && !photo) return fail("reset_photo");
  if (account.id_checked && !photo) return fail("id_needed");

  const dayAgo = new Date(Date.now() - 86400_000).toISOString();
  const [mine, everyone] = await Promise.all([
    admin
      .from("pin_reset_requests")
      .select("id", { count: "exact", head: true })
      .eq("phone", phone)
      .eq("via", "staff")
      .gt("created_at", dayAgo),
    admin
      .from("pin_reset_requests")
      .select("id", { count: "exact", head: true })
      .eq("via", "staff")
      .gt("created_at", dayAgo),
  ]);
  if ((mine.count ?? 0) >= RESET_REQUESTS_PER_DAY) return fail("reset_too_many");
  if ((everyone.count ?? 0) >= RESET_REQUESTS_PER_DAY_ALL) return fail("busy");

  // One open request per account: a new one replaces the last (whose key
  // may be on a phone that was lost or wiped).
  await admin
    .from("pin_reset_requests")
    .update({ status: "cancelled", cancelled_at: new Date().toISOString() })
    .eq("user_id", account.id)
    .eq("via", "staff")
    .in("status", ["pending", "approved"]);

  const ticket = await newResetRequest({
    user_id: account.id,
    phone,
    via: "staff",
    full_name: fullName,
    area,
    skill,
    coworker,
    lang: body.lang === "ne" ? "ne" : "en",
  });

  if (photo) {
    const path = `pin-reset/${ticket.request_id}.${photo.ext}`;
    const { error } = await admin.storage.from("kyc").upload(path, photo.bytes, { contentType: photo.type });
    if (error) {
      await admin.from("pin_reset_requests").delete().eq("id", ticket.request_id);
      throw error;
    }
    await admin.from("pin_reset_requests").update({ id_photo_path: path }).eq("id", ticket.request_id);
  }

  const { error: alertError } = await admin.rpc("pin_reset_alert", { p_request: ticket.request_id, p_event: "asked" });
  if (alertError) console.error(alertError);
  return reply(ticket);
}

interface ResetRow {
  id: string;
  user_id: string;
  phone: string;
  via: "email" | "staff";
  key_hash: string;
  status: string;
  reject_reason: string | null;
  ready_at: string | null;
  expires_at: string | null;
}

/** The request this key belongs to, or null for a wrong id or key. */
async function resetByKey(body: Record<string, unknown>): Promise<ResetRow | null> {
  const id = String(body.request_id ?? "");
  const key = String(body.key ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id) || !/^[0-9a-f]{64}$/.test(key)) return null;
  const { data } = await admin.from("pin_reset_requests").select("*").eq("id", id).maybeSingle();
  if (!data || !sameText(data.key_hash, await resetKeyHash(id, key))) return null;
  return data as ResetRow;
}

/** pending, waiting (approved, not yet), ready, rejected, cancelled, used or expired. */
function resetState(row: ResetRow): string {
  if (row.status !== "approved") return row.status;
  const now = Date.now();
  if (row.expires_at && Date.parse(row.expires_at) <= now) return "expired";
  if (row.ready_at && Date.parse(row.ready_at) > now) return "waiting";
  return "ready";
}

async function pinResetStatus(body: Record<string, unknown>): Promise<Response> {
  const row = await resetByKey(body);
  if (!row) return fail("reset_key");
  return reply({ status: resetState(row), ready_at: row.ready_at, reject_reason: row.reject_reason, phone: row.phone });
}

async function pinResetFinish(body: Record<string, unknown>): Promise<Response> {
  if (!isFourDigits(body.pin)) return fail("bad_pin");
  if (isWeakPin(body.pin)) return fail("weak_pin");
  const row = await resetByKey(body);
  if (!row) return fail("reset_key");
  const state = resetState(row);
  if (state !== "ready") return fail("reset_not_ready", { status: state });

  // Used up first, so the same key can't win twice.
  const { data: claimed, error: claimError } = await admin
    .from("pin_reset_requests")
    .update({ status: "used", used_at: new Date().toISOString() })
    .eq("id", row.id)
    .eq("status", "approved")
    .select("id");
  if (claimError) throw claimError;
  if (!claimed?.length) return fail("reset_not_ready", { status: "used" });

  const { data: pinRow } = await admin.from("account_pins").select("phone").eq("user_id", row.user_id).maybeSingle();
  const refused = await writePin(row.user_id, pinRow?.phone ?? row.phone, body.pin, !pinRow);
  if (refused) return refused;

  const { error: alertError } = await admin.rpc("pin_reset_alert", { p_request: row.id, p_event: "done" });
  if (alertError) console.error(alertError);

  const { data, error } = await admin.auth.admin.getUserById(row.user_id);
  if (error || !data.user) throw error ?? new Error("account missing");
  return reply(await sessionFor(data.user));
}

// ---- "it's really me" (9400) -------------------------------------------

/**
 * Checks a password or an old 6-digit PIN, counting wrong tries in
 * identity_checks with the same locks as a PIN: the lock is read first,
 * so a locked account isn't even checked.
 */
async function checkCounted(
  userId: string,
  check: () => Promise<boolean>,
  codes: { wrong: string; locked: string },
): Promise<Response | null> {
  const { data: row } = await admin
    .from("identity_checks")
    .select("failed_count, locked_until")
    .eq("user_id", userId)
    .maybeSingle();
  if (row?.locked_until && Date.parse(row.locked_until) > Date.now()) {
    return fail(codes.locked, { minutes: Math.ceil((Date.parse(row.locked_until) - Date.now()) / 60_000) });
  }
  if (await check()) return null;

  const failed = (row?.failed_count ?? 0) + 1;
  const minutes = lockFor(failed);
  const { error } = await admin.from("identity_checks").upsert({
    user_id: userId,
    failed_count: failed,
    locked_until: minutes ? new Date(Date.now() + minutes * 60_000).toISOString() : null,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
  return minutes ? fail(codes.locked, { minutes }) : fail(codes.wrong, { left: 5 - (failed % 5) });
}

/** A code to the signed-in member's own email, for an account with no PIN or password. */
async function identityCodeSend(req: Request, body: Record<string, unknown>): Promise<Response> {
  const user = await signedInUser(req);
  if (!user) return fail("signed_out");
  if (!user.email || !user.email_confirmed_at) return fail("no_email");
  return await sendCode(user.email.toLowerCase(), "confirm", body.lang === "ne" ? "ne" : "en");
}

async function identityConfirm(req: Request, body: Record<string, unknown>): Promise<Response> {
  const user = await signedInUser(req);
  if (!user) return fail("signed_out");
  const method = body.method;

  if (method === "pin") {
    const pin = String(body.pin ?? "");
    const { data: row } = await admin.from("account_pins").select("*").eq("user_id", user.id).maybeSingle();
    if (row) {
      if (!isFourDigits(pin)) return fail("pin_wrong");
      const refused = await checkPin(row as PinRow, pin);
      if (refused) return refused;
    } else {
      // An old 6-digit phone PIN (6000), which is the account's password.
      if (!user.phone) return fail("no_pin");
      if (!/^\d{6}$/.test(pin)) return fail("pin_wrong");
      const refused = await checkCounted(
        user.id,
        async () => {
          const { data, error } = await admin.rpc("legacy_pin_matches", { p_user: user.id, p_pin: pin });
          if (error) throw error;
          return data === true;
        },
        { wrong: "pin_wrong", locked: "pin_locked" },
      );
      if (refused) return refused;
    }
  } else if (method === "password") {
    const password = String(body.password ?? "");
    if (!user.email) return fail("no_password");
    if (!password || password.length > 200) return fail("password_wrong");
    const refused = await checkCounted(
      user.id,
      async () => {
        const { data, error } = await admin.rpc("account_password_matches", { p_user: user.id, p_password: password });
        if (error) throw error;
        return data === true;
      },
      { wrong: "password_wrong", locked: "password_locked" },
    );
    if (refused) return refused;
  } else if (method === "email_code") {
    if (!user.email || !user.email_confirmed_at) return fail("no_email");
    const taken = await takeCode(user.email.toLowerCase(), String(body.code ?? ""));
    if (taken instanceof Response) return taken;
    if (taken.purpose !== "confirm") return fail("code_wrong");
  } else {
    return reply({ error: "bad_request" }, 400);
  }

  const now = new Date().toISOString();
  const { error } = await admin.from("identity_checks").upsert({
    user_id: user.id,
    confirmed_at: now,
    method,
    failed_count: 0,
    locked_until: null,
    updated_at: now,
  });
  if (error) throw error;
  return reply({ ok: true });
}

// ---- entry ------------------------------------------------------------

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "method" }, 405);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return reply({ error: "bad_request" }, 400);
  }

  try {
    switch (body.action) {
      case "email_code_send":
        return await emailCodeSend(body);
      case "email_code_verify":
        return await emailCodeVerify(body);
      case "pin_sign_up":
        return await pinSignUp(body);
      case "pin_sign_in":
        return await pinSignIn(body);
      case "pin_check":
        return await pinCheck(req, body);
      case "pin_set":
        return await pinSet(req, body);
      case "pin_reset_start":
        return await pinResetStart(body);
      case "pin_reset_email_send":
        return await pinResetEmailSend(body);
      case "pin_reset_email_verify":
        return await pinResetEmailVerify(body);
      case "pin_reset_request":
        return await pinResetRequest(body);
      case "pin_reset_status":
        return await pinResetStatus(body);
      case "pin_reset_finish":
        return await pinResetFinish(body);
      case "identity_code_send":
        return await identityCodeSend(req, body);
      case "identity_confirm":
        return await identityConfirm(req, body);
      default:
        return reply({ error: "bad_request" }, 400);
    }
  } catch (err) {
    console.error(err);
    return reply({ error: "server" }, 500);
  }
});

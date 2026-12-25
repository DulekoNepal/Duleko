import { supabase } from "./supabase";
import { IMAGE_MAX_SIDE, shrinkImage } from "./image";
import { kycHasBack } from "./queries";
import type { KycDocType, KycDocument, Profile } from "./types";

/**
 * Name and age changes the Duleko team checks (migration 9400). The
 * member sends the new value, a photo of one legal document and a fresh
 * "it's really me" (PIN, password or email code, see account-auth.ts);
 * staff approve it at /staff/changes and the profile changes there.
 */

export type ProfileChangeField = "full_name" | "age";

export type ProfileChangeReason = "typo" | "marriage" | "legal_change" | "out_of_date" | "other";

export type ProfileChangeRejectReason = "unclear" | "mismatch" | "not_valid" | "not_allowed" | "other";

export type ProfileChangeStatus = "pending" | "approved" | "rejected" | "cancelled";

export type ConfirmMethod = "pin" | "password" | "email_code";

/** The reasons offered for each field, in the order shown. */
export const CHANGE_REASONS: Record<ProfileChangeField, ProfileChangeReason[]> = {
  full_name: ["typo", "marriage", "legal_change", "other"],
  age: ["typo", "out_of_date", "legal_change", "other"],
};

export const CHANGE_REJECT_REASONS: ProfileChangeRejectReason[] = ["unclear", "mismatch", "not_valid", "not_allowed", "other"];

/** A new profile can still fix its name and age freely for this long (unless its ID was checked). */
export const FREE_EDIT_HOURS = 24;

/** Requests a member may send in 30 days, cancelled ones not counted. */
export const CHANGE_REQUESTS_PER_30_DAYS = 3;

export interface ProfileChangeRequest {
  id: string;
  profile_id: string;
  field: ProfileChangeField;
  old_value: string | null;
  new_value: string;
  reason: ProfileChangeReason;
  note: string | null;
  doc_type: KycDocType;
  front_path: string;
  back_path: string | null;
  confirmed_with: ConfirmMethod;
  status: ProfileChangeStatus;
  created_at: string;
  decided_at: string | null;
  reject_reason: ProfileChangeRejectReason | null;
  reject_note: string | null;
  cancelled_at: string | null;
}

/** The request's photo(s) in the shape the ID photo viewer takes. */
export function changeDocument(r: Pick<ProfileChangeRequest, "doc_type" | "front_path" | "back_path">): KycDocument {
  return { doc_type: r.doc_type, front_path: r.front_path, back_path: r.back_path };
}

/**
 * Until when this profile may still edit its name and age without a
 * request - its first day, unless its ID was checked. null: no longer.
 * The database applies the same rule (guard_identity_fields).
 */
export function freeEditUntil(profile: Pick<Profile, "created_at" | "is_verified">, now = Date.now()): Date | null {
  if (profile.is_verified) return null;
  const until = Date.parse(profile.created_at) + FREE_EDIT_HOURS * 3600_000;
  return until > now ? new Date(until) : null;
}

/** "ram  bahadur" and "Ram Bahadur" are the same name - tidying is always free. */
export function sameName(a: string, b: string): boolean {
  const tidy = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
  return tidy(a) === tidy(b);
}

const COLUMNS =
  "id,profile_id,field,old_value,new_value,reason,note,doc_type,front_path,back_path,confirmed_with," +
  "status,created_at,decided_at,reject_reason,reject_note,cancelled_at";

/** Your latest requests, newest first. */
export async function listMyProfileChanges(profileId: string): Promise<ProfileChangeRequest[]> {
  const { data, error } = await supabase
    .from("profile_change_requests")
    .select(COLUMNS)
    .eq("profile_id", profileId)
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) throw error;
  return (data ?? []) as unknown as ProfileChangeRequest[];
}

export interface ProfileChangeDraft {
  field: ProfileChangeField;
  value: string;
  reason: ProfileChangeReason;
  note: string;
  docType: KycDocType;
  front: File;
  back: File | null;
}

/**
 * Uploads the document's photo(s) to your private folder, then sends the
 * request. Call it within 10 minutes of confirmIdentity. If sending fails,
 * the photos just uploaded are removed again.
 */
export async function sendProfileChange(
  userId: string,
  draft: ProfileChangeDraft,
  onProgress?: (done: number, total: number) => void,
): Promise<string> {
  const withBack = kycHasBack(draft.docType) && draft.back;
  const total = withBack ? 2 : 1;
  const uploaded: string[] = [];
  async function put(original: File, side: "front" | "back"): Promise<string> {
    onProgress?.(uploaded.length + 1, total);
    const file = await shrinkImage(original, IMAGE_MAX_SIDE.kyc, 0.88);
    const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
    const path = `${userId}/change-${draft.docType}-${side}-${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("kyc").upload(path, file, { contentType: file.type });
    if (error) throw error;
    uploaded.push(path);
    return path;
  }

  try {
    const front = await put(draft.front, "front");
    const back = withBack ? await put(draft.back!, "back") : null;
    const { data, error } = await supabase.rpc("request_profile_change", {
      p_field: draft.field,
      p_value: draft.value.trim(),
      p_reason: draft.reason,
      p_note: draft.note.trim() || null,
      p_doc_type: draft.docType,
      p_front: front,
      p_back: back,
    });
    if (error) throw error;
    return data as string;
  } catch (error) {
    if (uploaded.length > 0) {
      try {
        await supabase.storage.from("kyc").remove(uploaded);
      } catch {
        // Best-effort; the error that matters is the one below.
      }
    }
    throw error;
  }
}

export async function cancelProfileChange(id: string): Promise<void> {
  const { error } = await supabase.rpc("cancel_profile_change", { p_id: id });
  if (error) throw error;
}

// ---- which ways this account can confirm it's them -------------------

export interface SignInMethods {
  /** 4, 6 for an older phone PIN, or null. */
  pinLength: 4 | 6 | null;
  password: boolean;
  /** s***@gmail.com, when a code can go to a confirmed email. */
  emailHint: string | null;
}

export async function getMySignInMethods(): Promise<SignInMethods> {
  const { data, error } = await supabase.rpc("my_sign_in_methods");
  if (error) throw error;
  const d = (data ?? {}) as { pin_length?: number | null; password?: boolean; email_hint?: string | null };
  return {
    pinLength: d.pin_length === 4 || d.pin_length === 6 ? d.pin_length : null,
    password: Boolean(d.password),
    emailHint: d.email_hint ?? null,
  };
}

/** The ways to offer, best first: a PIN, then a password, then an email code. */
export function confirmMethods(m: SignInMethods): ConfirmMethod[] {
  const out: ConfirmMethod[] = [];
  if (m.pinLength) out.push("pin");
  if (m.password) out.push("password");
  if (m.emailHint) out.push("email_code");
  return out;
}

// ---- staff -----------------------------------------------------------

export type ProfileChangeView = "waiting" | "all";

export const PROFILE_CHANGES_PAGE = 20;

export interface StaffProfileChange extends Omit<ProfileChangeRequest, "profile_id"> {
  decided_by_name: string | null;
  profile_id: string;
  /** The member as they are now. */
  profile_name: string;
  avatar_url: string | null;
  member_no: string | null;
  district: string | null;
  municipality: string | null;
  age: number | null;
  joined_at: string;
  is_verified: boolean;
  /** The ID their badge came from, to hold next to the new document. */
  kyc_documents: KycDocument[];
  /** Earlier approved changes. */
  changes_before: number;
  requests_30d: number;
}

export async function listStaffProfileChanges(
  view: ProfileChangeView,
  page: number,
): Promise<{ rows: StaffProfileChange[]; total: number }> {
  const { data, error } = await supabase.rpc("staff_profile_changes", {
    p_view: view,
    p_limit: PROFILE_CHANGES_PAGE,
    p_offset: page * PROFILE_CHANGES_PAGE,
  });
  if (error) throw error;
  const raw = (data ?? []) as (StaffProfileChange & { total: number })[];
  const rows = raw.map(({ total: _, ...r }) => ({
    ...r,
    kyc_documents: r.kyc_documents ?? [],
    changes_before: Number(r.changes_before),
    requests_30d: Number(r.requests_30d),
  }));
  return { rows, total: Number(raw[0]?.total ?? 0) };
}

export async function countProfileChangesWaiting(): Promise<number> {
  const { data, error } = await supabase.rpc("count_profile_changes_waiting");
  if (error) throw error;
  return Number(data ?? 0);
}

/** Staff: approve (the profile changes now) or reject with a reason; "other" needs a note. */
export async function decideProfileChange(
  id: string,
  approve: boolean,
  reason?: ProfileChangeRejectReason,
  note?: string,
): Promise<void> {
  const { error } = await supabase.rpc("decide_profile_change", {
    p_id: id,
    p_approve: approve,
    p_reason: approve ? null : (reason ?? "other"),
    p_note: approve ? null : note?.trim() || null,
  });
  if (error) throw error;
}

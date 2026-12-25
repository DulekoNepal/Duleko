import type { PriceUnit } from "./price-units";
export type Lang = "en" | "ne";

/**
 * The three staff tiers, ranked low to high. Read from the `staff_roles`
 * table - never stored as a column on `profiles` itself, so a profile
 * update can never grant a role.
 */
export type CallPermission = "everyone" | "friends" | "accepted_work";

export type StaffRole = "moderator" | "admin" | "technical_admin";

export type EngagementStatus =
  | "pending"
  | "accepted"
  | "declined"
  | "confirmed"
  | "completed"
  | "cancelled";

export type SkillCategory = "trades" | "professional" | "personal";

export interface Skill {
  id: string;
  name_en: string;
  name_ne: string;
  emoji: string;
  sort_order?: number;
  category: SkillCategory;
}

/** A skill a profile has listed, with its optional custom entry and rate. */
export interface UserSkillDetail extends Skill {
  custom_label: string | null;
  custom_note: string | null;
  rate_amount: number | null;
  rate_unit: string | null;
}

export interface Profile {
  id: string;
  user_id: string;
  full_name: string;
  about: string | null;
  bio: string | null;
  age: number | null;
  education: string | null;
  avatar_url: string | null;
  cover_url: string | null;
  province: string | null;
  district: string | null;
  municipality: string | null;
  ward: number | null;
  locality: string | null;
  is_available: boolean;
  /** The one Duleko account the automatic welcome message is sent from. */
  is_official: boolean;
  /** Opaque handle used in shared links, so they never carry the row id. */
  public_slug: string;
  /** Duleko Membership ID, e.g. "DLK-26-00042" - issued once at sign-up, never changes. */
  member_no: string;
  language: Lang;
  rating: number;
  rating_count: number;
  /** When this member last shared their location (the point itself is private - see getMyLocation). */
  location_shared_at: string | null;
  /** null = never asked; 'granted' auto-shares silently on every login; 'declined' means never ask again. */
  location_consent: "granted" | "declined" | null;
  /** Who may see this person's phone number (and so use the Call button). */
  call_permission: CallPermission;
  /** "Show me as a worker" (8900). Off: kept out of skill listings and search, skills stay on the profile. */
  offers_work: boolean;
  /** When the one-time questions (worker or hiring, who can call) were answered. null = ask. */
  setup_choices_at: string | null;
  created_at: string;
  updated_at: string;
  /** Set once staff approve this person's ID check. */
  is_verified: boolean;
  /** The skills staff checked a certificate for (8300). Any one = the skill half of the badge. */
  verified_skill_ids: string[];
  /** Set when this profile belongs to staff - drives the solid staff badge instead. */
  staff_role: StaffRole | null;
  /** The staff member's role on the team ("Tech Lead"), for their cover. */
  staff_title_en: string | null;
  staff_title_ne: string | null;
}

export type CertificateStatus = "pending" | "approved" | "rejected";
export type CertificateRejection = "unclear" | "name_mismatch" | "not_valid" | "other";

/** A training/skill certificate a worker has chosen to show on their profile. Staff check it (8300). */
export interface Certificate {
  id: string;
  profile_id: string;
  title: string;
  file_url: string;
  file_type: string | null;
  created_at: string;
  /** The skill it proves - picked when uploading, or by staff when approving. */
  skill_id: string | null;
  status: CertificateStatus;
  reviewed_at: string | null;
  rejection_code: CertificateRejection | null;
  rejection_note: string | null;
}

/** Row shape returned by the search_workers RPC. */
export interface WorkerCardData {
  id: string;
  full_name: string;
  about: string | null;
  avatar_url: string | null;
  province: string | null;
  district: string | null;
  municipality: string | null;
  ward: number | null;
  locality: string | null;
  is_available: boolean;
  rating: number;
  rating_count: number;
  skills: Skill[];
  free_on_day: boolean;
  match_score: number;
  distance_km: number | null;
  is_verified: boolean;
  staff_role: StaffRole | null;
  /** Has a staff-checked certificate (8300). */
  skill_verified?: boolean;
  /** Their plan (9000): a badge for Standard and Premium. */
  plan?: PlanId;
}

/** One person in the Duleko community list (8900). */
export interface CommunityPerson {
  id: string;
  full_name: string;
  avatar_url: string | null;
  district: string | null;
  municipality: string | null;
  /** Listed as a worker (switch on and at least one skill). */
  offers_work: boolean;
  is_verified: boolean;
  staff_role: StaffRole | null;
  skill_verified: boolean;
  skills: Skill[];
  is_friend: boolean;
}

export type CancellationReason =
  | "schedule_conflict"
  | "change_of_plans"
  | "price_disagreement"
  | "found_someone_else"
  | "no_longer_needed"
  | "other";

export interface Engagement {
  id: string;
  employer_profile_id: string;
  worker_profile_id: string;
  skill_id: string | null;
  title: string;
  details: string | null;
  work_date: string;
  location_text: string;
  payment_amount: number | null;
  payment_note: string | null;
  status: EngagementStatus;
  cancelled_by: string | null;
  cancellation_reason: CancellationReason | null;
  cancellation_note: string | null;
  completed_at: string | null;
  /**
   * When the worker said the work is done (7700). The job stays confirmed
   * until the hirer agrees, or three days pass.
   */
  done_reported_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface EngagementWithParties extends Engagement {
  employer: Pick<Profile, "id" | "full_name" | "avatar_url" | "rating" | "rating_count">;
  worker: Pick<Profile, "id" | "full_name" | "avatar_url" | "rating" | "rating_count">;
  skill: Skill | null;
  my_review: { id: string; rating: number; comment: string | null } | null;
  /**
   * Who made the latest price offer on a pending job (null: nobody yet).
   * Only the Active list on Work loads it - it says whose turn it is.
   */
  last_bidder_id?: string | null;
  /** How many price offers it has had - more than one means someone countered. */
  bid_count?: number;
}

/** One offer in a back-and-forth price negotiation on a pending engagement. */
export interface Bid {
  id: string;
  engagement_id: string;
  bidder_profile_id: string;
  amount: number;
  note: string | null;
  created_at: string;
}

/** The call to ask "did you have a deal?" about (call_to_ask_about, 6800). */
export interface CallToAsk {
  call_id: string;
  called_at: string;
  person_id: string;
  full_name: string;
  avatar_url: string | null;
  skills: (Pick<Skill, "id" | "name_en" | "name_ne" | "emoji" | "category"> & { custom_label: string | null })[];
}

/** A deal someone reported after calling me, waiting on my yes or no (6800). */
export interface CallDealToConfirm {
  deal_id: string;
  person_id: string;
  full_name: string;
  avatar_url: string | null;
  skill: Pick<Skill, "id" | "name_en" | "name_ne" | "emoji" | "category"> | null;
  amount: number | null;
  deal_date: string;
  confirm_by: string;
}

export interface Review {
  id: string;
  /** The job it's about - or null for a deal agreed over a call (call_deal_id, 6800). */
  engagement_id: string | null;
  reviewer_profile_id: string;
  reviewee_profile_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  reviewer?: Pick<Profile, "id" | "full_name" | "avatar_url">;
}

export interface AppNotification {
  id: string;
  profile_id: string;
  kind:
    | "request"
    | "accepted"
    | "declined"
    | "confirmed"
    | "completed"
    | "cancelled"
    | "review"
    | "friend_request"
    | "friend_accepted"
    | "message"
    | "welcome"
    | "verified"
    | "verify_reminder"
    | "announcement"
    | "notice"
    /** To a worker: Duleko confirmed, or couldn't find, a fee payment. */
    | "fee_payment"
    /** To admins: a worker recorded paying their fees. */
    | "fee_review"
    /** To a member: their plan started, changed, ends soon or ended, or a plan payment wasn't found (9000). */
    | "plan"
    /** To admins: a member sent a plan payment to check (9000). */
    | "plan_review"
    /** To workers nearby with the skill: a new job post. */
    | "job_post"
    /** To a poster: an offer on their post, new or changed. */
    | "job_offer"
    /** To a worker: the post they offered on went to someone else, or closed. */
    | "job_closed"
    /** To staff: a member sent their ID for the verified badge. */
    | "kyc_review"
    /** To a member: staff couldn't accept the ID they sent. */
    | "kyc_result"
    /** To a worker: someone who called them says they made a deal (6800). */
    | "call_deal"
    /** To a poster: staff edited, took down or deleted their service post, and why (7200). */
    | "post_moderated"
    /** To a hirer: the worker says the job is done - is it? (7700) */
    | "done_check"
    /** To a worker: the hirer says the job isn't finished yet (7700). */
    | "done_not_yet"
    /** To both sides: someone joined with a referral code - a free job each (7900). */
    | "referral"
    /** To staff: a worker said no to a deal someone reported - settle it (8400). */
    | "deal_dispute"
    /** To staff: someone sent the website's investor form (8500). */
    | "investor_interest"
    /** To the owner: someone asked to reset your PIN, it was approved, or it was changed (8800). */
    | "pin_reset"
    /** To staff: a forgotten-PIN request to check (8800). */
    | "pin_reset_review"
    /** To a member: staff approved or rejected their name or age change (9400). */
    | "profile_change"
    /** To staff: a name or age change to check (9400). */
    | "profile_change_review";
  title_en: string;
  title_ne: string;
  body_en: string | null;
  body_ne: string | null;
  engagement_id: string | null;
  /** Set for kinds like "message" that link to a profile rather than an engagement. */
  related_profile_id: string | null;
  /** Set for "notice" - the notice board post this alert is about. */
  notice_id: string | null;
  /** Set for the job board kinds - the post this alert is about. */
  job_post_id: string | null;
  actor_name: string | null;
  is_read: boolean;
  created_at: string;
}

/**
 * One post on the Duleko notice board. Only staff can publish one;
 * everyone, guests included, can read them.
 */
export interface Notice {
  id: string;
  title: string;
  body: string | null;
  image_url: string | null;
  created_at: string;
  /** null once the staff member who posted it has deleted their account. */
  author: (Pick<Profile, "id" | "full_name" | "avatar_url"> & { staff_role: StaffRole | null }) | null;
}

/**
 * Whether the same notifications should also leave the app. Email is on
 * by default; SMS is opt-in because each text costs money, and it only
 * ever fires for the important kinds (see the 'sms_kinds' app setting).
 */
export interface NotificationPrefs {
  email_enabled: boolean;
  sms_enabled: boolean;
}

export interface AvailabilityDay {
  id: string;
  profile_id: string;
  day: string;
  status: "available" | "booked";
  engagement_id: string | null;
}

export type ReportReason = "spam" | "fake_profile" | "abusive" | "no_show" | "unsafe" | "other";

export type ReportStatus = "open" | "reviewed" | "dismissed";

/** One user report, with just enough of each party to show in the moderation queue. */
export interface ReportWithParties {
  id: string;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  created_at: string;
  resolved_at: string | null;
  reporter: Pick<Profile, "id" | "full_name" | "avatar_url">;
  reported: Pick<Profile, "id" | "full_name" | "avatar_url">;
}

/** The IDs a member can send for the verified badge (6300_kyc_verification.sql). */
export type KycDocType = "citizenship" | "national_id" | "driving_license" | "passport";

export type KycStatus = "pending" | "approved" | "rejected";

export type KycRejectionCode = "unclear" | "name_mismatch" | "incomplete" | "not_valid" | "other";

/** One document in an ID check. Paths are in the private 'kyc' bucket; a passport has no back. */
export interface KycDocument {
  doc_type: KycDocType;
  front_path: string;
  back_path: string | null;
}

/** One attempt at the verified badge: pending until staff approve or reject it. */
export interface KycSubmission {
  id: string;
  profile_id: string;
  status: KycStatus;
  created_at: string;
  reviewed_at: string | null;
  rejection_code: KycRejectionCode | null;
  rejection_note: string | null;
  documents: KycDocument[];
}

/** An ID check as staff see it: who sent it, and (once checked) who checked it. */
export interface KycQueueItem extends KycSubmission {
  person: Pick<Profile, "id" | "full_name" | "avatar_url" | "member_no" | "district" | "municipality" | "created_at">;
  reviewer: Pick<Profile, "full_name"> | null;
}

export type FriendshipStatus = "pending" | "accepted" | "declined";

export interface Friendship {
  id: string;
  requester_profile_id: string;
  addressee_profile_id: string;
  status: FriendshipStatus;
  created_at: string;
  /** Whichever side of the row isn't "me". */
  other: Pick<Profile, "id" | "full_name" | "avatar_url" | "rating" | "rating_count">;
}

/** One person's reaction to a message. */
export interface MessageReaction {
  profile_id: string;
  emoji: string;
}

/** The quoted message shown above a reply - just enough to render the stub. */
export interface RepliedMessage {
  id: string;
  body: string;
  sender_profile_id: string;
  deleted_at: string | null;
}

/** A single direct message between two profiles. */
export interface ChatMessage {
  id: string;
  profile_a: string;
  profile_b: string;
  sender_profile_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
  deleted_at: string | null;
  /** Set once the sender edits the text; null for an untouched message. */
  edited_at: string | null;
  reply_to_id: string | null;
  reply_to: RepliedMessage | null;
  message_reactions: MessageReaction[];
  /** Shown the moment it is sent, before the server has it (ChatScreen). */
  pending?: boolean;
}

/** One row in the "all my chats" list - the other person plus their latest message. */
export interface ConversationSummary {
  otherProfileId: string;
  otherName: string;
  otherAvatarUrl: string | null;
  otherIsOfficial: boolean;
  otherIsVerified: boolean;
  otherSkillVerified: boolean;
  otherStaffRole: StaffRole | null;
  lastBody: string;
  lastCreatedAt: string;
  lastSenderProfileId: string;
  /** True when the other person sent the last message and I haven't opened the thread since. */
  unread: boolean;
  /** Set when my own last message has been read - drives the "Seen" tick in the list. */
  lastReadAt: string | null;
  /** The last message was unsent, so the preview reads "removed" rather than empty. */
  lastDeleted: boolean;
  /** One emoji standing in for any reactions on the last message, shown in the preview. */
  lastReaction: string | null;
}

// ---------------------------------------------------------------------
// Payment details and Duleko's fees (5600_payment_details_and_fees.sql)
// ---------------------------------------------------------------------
export type PaymentKind = "bank" | "esewa" | "khalti";

/**
 * One bank account or eSewa/Khalti wallet money can be paid into: a
 * member's own, or (profile_id null) one of Duleko's official accounts.
 */
export interface PaymentMethod {
  id: string;
  profile_id: string | null;
  kind: PaymentKind;
  /** Banks only: a code from lib/banks.ts, or "other" with bank_name typed in. */
  bank_code: string | null;
  bank_name: string | null;
  branch: string | null;
  account_number: string | null;
  account_name: string;
  /** eSewa / Khalti: the wallet's mobile number. */
  wallet_id: string | null;
  qr_url: string | null;
  is_primary: boolean;
  created_at: string;
}

/** What the form edits - everything a member types or picks. */
export interface PaymentMethodDraft {
  kind: PaymentKind;
  bank_code: string | null;
  bank_name: string | null;
  branch: string | null;
  account_number: string | null;
  account_name: string;
  wallet_id: string | null;
}

export type FeePaymentStatus = "reported" | "confirmed" | "rejected";

export interface FeePayment {
  id: string;
  worker_profile_id: string;
  amount: number;
  method: PaymentKind | "cash";
  paid_to_id: string | null;
  paid_to_label: string | null;
  transaction_id: string | null;
  proof_url: string | null;
  note: string | null;
  status: FeePaymentStatus;
  rejection_reason: string | null;
  reviewed_at: string | null;
  created_at: string;
  /** Staff lists only: who recorded it. */
  worker?: Pick<Profile, "id" | "full_name" | "avatar_url" | "member_no">;
}

// ---------------------------------------------------------------------
// Worker plans (9000) - they replaced Duleko's fee
// ---------------------------------------------------------------------
export type PlanId = "free" | "standard" | "premium";
export type PaidPlanId = Exclude<PlanId, "free">;

/** A plan's price and calls, as plan_prices holds them. */
export interface PlanPrice {
  plan: PlanId;
  /** Rupees a year. */
  price: number;
  /** Different people who can call a year; null = unlimited. */
  calls_per_year: number | null;
  sort_order: number;
}

/** Where a member stands: plan_account(). */
export interface PlanAccount {
  plan: PlanId;
  /**
   * Duleko staff are always on Premium (9300): no end date, nothing to pay
   * or pick, and admins can't change it. Missing before 9300 runs.
   */
  staff_premium?: boolean;
  starts_at: string | null;
  ends_at: string | null;
  source: "payment" | "staff" | null;
  /** A renewal already paid for, starting when this year ends. */
  next: { plan: PaidPlanId; starts_at: string; ends_at: string } | null;
  /** On Free after a paid plan: which one ended, and when. */
  last_ended: { plan: PaidPlanId; ended_at: string } | null;
  offers_work: boolean;
  /** Where this plan year's calls are counted from. */
  window_start: string;
  /** This year's allowance with the referral bonus; null = unlimited. */
  calls_limit: number | null;
  calls_bonus: number;
  calls_used: number;
}

export interface PlanPayment {
  id: string;
  profile_id: string;
  plan: PaidPlanId;
  amount: number;
  method: PaymentKind | "cash";
  paid_to_id: string | null;
  paid_to_label: string | null;
  transaction_id: string | null;
  proof_url: string | null;
  note: string | null;
  status: FeePaymentStatus;
  rejection_reason: string | null;
  reviewed_at: string | null;
  created_at: string;
  /** Staff lists only: who sent it. */
  member?: Pick<Profile, "id" | "full_name" | "avatar_url" | "member_no">;
}

/** Staff: everything about one plan payment (9200, staff_plan_payment). */
export interface StaffPlanPaymentDetails {
  payment: PlanPayment & { reviewed_by: string | null; reviewed_by_name: string | null };
  /** The Duleko account it went into, as it is now; null if it was removed since. */
  paid_to: Pick<
    PaymentMethod,
    "id" | "kind" | "bank_code" | "bank_name" | "branch" | "account_number" | "account_name" | "wallet_id" | "qr_url" | "is_primary"
  > | null;
  member: Pick<
    Profile,
    "id" | "full_name" | "avatar_url" | "member_no" | "province" | "district" | "municipality" | "ward" | "locality" | "created_at" | "offers_work"
  > & { is_verified: boolean; phone: string | null; email: string | null };
  /** Where they stand now. */
  plan: PlanAccount;
  /** The plan this payment started, once confirmed. */
  started: { plan: PaidPlanId; starts_at: string; ends_at: string; ended_early_at: string | null } | null;
  /** All their plan payments, newest first (this one included). */
  history: Pick<PlanPayment, "id" | "plan" | "amount" | "status" | "paid_to_label" | "created_at" | "reviewed_at">[];
}

/** Staff: one plan someone took, now or before (9200, staff_plan_subscriptions). */
export interface StaffSubscription {
  id: string;
  profile_id: string;
  full_name: string;
  avatar_url: string | null;
  member_no: string;
  plan: PaidPlanId;
  starts_at: string;
  ends_at: string;
  ended_early_at: string | null;
  source: "payment" | "staff";
  note: string | null;
  payment_id: string | null;
  created_at: string;
  /** The admin who confirmed the payment, or who set the plan. */
  approved_by_name: string | null;
  amount: number | null;
  paid_to_label: string | null;
}

/** One member on a paid plan, in the staff overview. */
export interface PlanMemberLine {
  profile_id: string;
  full_name: string;
  avatar_url: string | null;
  member_no: string;
  plan: PaidPlanId;
  starts_at: string;
  ends_at: string;
  source: "payment" | "staff";
}

export interface StaffPlanOverview {
  standard: number;
  premium: number;
  waiting: number;
  /** Rupees from confirmed plan payments. */
  received: number;
  /** Fee payments sent before the fee ended, still to check. */
  old_fee_payments: number;
  members: PlanMemberLine[];
}

export type JobPostStatus = "open" | "assigned" | "closed";

/** "I need someone" (workers send offers) or "I offer a service" (an advert, 6700). */
export type JobPostKind = "hire" | "offer";

export type JobOfferStatus = "pending" | "accepted" | "declined" | "withdrawn";

/** Someone on the job board - the poster, or a worker who offered. */
export type JobPerson = Pick<
  Profile,
  "id" | "full_name" | "avatar_url" | "rating" | "rating_count" | "district" | "municipality" | "locality"
> & { is_verified: boolean; verified_skill_ids: string[]; staff_role: StaffRole | null };

/**
 * A job someone posted for workers to send offers on (5800_job_board.sql).
 * Readable by everyone, guests too.
 */
export interface JobPost {
  id: string;
  /** For an offer post, this is the person offering the service. */
  employer_profile_id: string;
  kind: JobPostKind;
  skill_id: string | null;
  title: string;
  details: string | null;
  district: string;
  municipality: string | null;
  /**
   * Always empty since 6100: the exact place is private (getJobPostPlace
   * for the poster; the chosen worker gets it on their work request).
   */
  location_text: string | null;
  /** The day the work is needed; an offer post's last day on the board. */
  work_date: string;
  /** The budget - or, on an offer post, the poster's rate. */
  budget_min: number | null;
  budget_max: number | null;
  /** What the price is for: per hour, day, km... null = the whole job (8000). */
  price_unit: PriceUnit | null;
  status: JobPostStatus;
  /** The work request made from the chosen offer. */
  engagement_id: string | null;
  /** Live offers (waiting + chosen). */
  offer_count: number;
  /** The post's map pin: the middle of its ~1 km square. */
  lat: number | null;
  lng: number | null;
  created_at: string;
  updated_at: string;
  skill: Skill | null;
  /** null if the poster's profile can't be read (e.g. suspended). */
  poster: JobPerson | null;
}

/** A worker's price for a post. Only the worker and the poster can read it. */
export interface JobOffer {
  id: string;
  job_post_id: string;
  worker_profile_id: string;
  amount: number;
  note: string | null;
  status: JobOfferStatus;
  created_at: string;
  updated_at: string;
  worker?: JobPerson | null;
  /** On "My offers": the post it was for. */
  post?: JobPost | null;
}

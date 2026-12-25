# 3 · Database

The whole backend is the SQL in `supabase/migrations/`. This chapter is the final shape after
all 87 files: every table and column, policies, triggers, storage, scheduled jobs, settings and
alert kinds.

[← Contents](README.md)

> The table, trigger and cron listings below are generated from the migrations by
> `node scripts/docs-reference.mjs`. "Added in" is the migration number (`0000`–`8700`).
> Column rules show the latest version where a later file changed them; table-level rules list
> named constraints. The generator reads SQL with patterns, not a full parser, so an unusual
> statement may be missed; the migration file is always the final word.

---

## Contents

1. [Conventions](#conventions)
2. [Tables](#tables)
3. [Storage buckets](#storage-buckets)
4. [Scheduled jobs](#scheduled-jobs)
5. [Settings (`app_settings`)](#settings-app_settings)
6. [Alert kinds](#alert-kinds)
7. [Every trigger](#every-trigger)
8. [Extensions and Vault](#extensions-and-vault)

---

## Conventions

- Everything is in the `public` schema. Every table has **Row Level Security** on.
- Primary keys are `uuid` with `gen_random_uuid()`, except lookup tables (`skills.id`,
  `app_settings.key`, `bs_months.period`) which use text keys.
- Every member's data hangs off `profiles.id`, which hangs off `auth.users(id)` with
  `on delete cascade`, so deleting a user removes everything.
- People are referenced by **profile id**, never auth user id. `current_profile_id()` maps the
  caller's JWT to their profile.
- Timestamps are `timestamptz`; day-level dates are `date` in Nepal time
  (`nepal_today()`).
- Money is `numeric` in rupees; Duleko's fee is a whole-rupee `integer`.
- Bilingual text is stored in pairs: `name_en`/`name_ne`, `title_en`/`title_ne`,
  `body_en`/`body_ne`.
- Tables that only functions may write (`job_offers`, `profile_verifications`,
  `skill_verifications`, `call_deals`…) have no insert/update policies at all.

---

## Tables

<!-- GEN:tables -->
### People

#### `profiles`

Created in `0000` · RLS on · 4 policies

| Column | Type and rules | Added in |
|---|---|---|
| `id` | uuid primary key default gen_random_uuid() | 0000 |
| `user_id` | uuid not null unique references auth.users(id) on delete cascade | 0000 |
| `full_name` | text not null check (char_length(trim(full_name)) between 2 and 80) | 0000 |
| `about` | text check (char_length(about) <= 600) | 0000 |
| `avatar_url` | text | 0000 |
| `province` | text | 0000 |
| `district` | text | 0000 |
| `municipality` | text | 0000 |
| `ward` | integer check (ward is null or (ward between 1 and 40)) | 0000 |
| `locality` | text | 0000 |
| `is_available` | boolean not null default true | 0000 |
| `language` | text not null default 'en' check (language in ('en','ne')) | 0000 |
| `rating` | numeric(3,2) not null default 0 check (rating >= 0 and rating <= 5) | 0000 |
| `rating_count` | integer not null default 0 check (rating_count >= 0) | 0000 |
| `created_at` | timestamptz not null default now() | 0000 |
| `updated_at` | timestamptz not null default now() | 0000 |
| `lat` | double precision check (lat is null or (lat between -90 and 90)) | 0900 |
| `lng` | double precision check (lng is null or (lng between -180 and 180)) | 0900 |
| `location_shared_at` | timestamptz | 0900 |
| `cover_url` | text | 1700 |
| `age` | smallint check (age is null or age between 14 and 100) | 1800 |
| `education` | text check (education is null or char_length(education) <= 100) | 1800 |
| `bio` | text check (bio is null or char_length(bio) <= 100) | 1800 |
| `is_official` | boolean not null default false | 2400 |
| `public_slug` | text default public.new_profile_slug() | 3000 |
| `location_consent` | text check (location_consent is null or location_consent in ('granted', 'declined')) | 4000 |
| `call_permission` | text not null default 'everyone' | 4300 |
| `member_no` | text | 4900 |
| `referral_code` | text | 7900 |
| `offers_work` | boolean not null default true | 8900 |
| `setup_choices_at` | timestamptz | 8900 |

Table rules: `constraint profiles_call_permission_check check (call_permission in ('everyone', 'friends', 'accepted_work'))`

Policies: `profiles_insert_own` (insert, authenticated) · `profiles_update_own` (update, authenticated) · `profiles_delete_own` (delete, authenticated) · `profiles_read` (select, authenticated, anon)

Triggers: `trg_profiles_touch` before update → `touch_updated_at()` · `trg_profiles_welcome` after insert → `welcome_new_profile()` · `trg_profiles_slug_guard` before update → `guard_profile_slug()` · `trg_profiles_marketing_sync` after insert → `enqueue_marketing_contact_sync()` · `trg_profiles_member_no` before insert → `assign_member_no()` · `trg_profiles_member_no_guard` before update → `guard_member_no()` · `trg_profiles_location_private` before insert or update of lat, lng, location_shared_at → `profiles_keep_location_private()` · `trg_profiles_referral_code` before insert → `assign_referral_code()` · `trg_profiles_referral_code_guard` before update → `guard_referral_code()` · `profiles_text_rules` before insert or update of full_name, about, bio, education → `enforce_text_rules()` · `trg_profiles_cover_guard` before insert or update of cover_url → `guard_cover_url()` · `trg_profiles_guard_identity` before update of full_name, age → `guard_identity_fields()`

#### `profile_contacts`

Created in `0000` · RLS on · 2 policies

| Column | Type and rules | Added in |
|---|---|---|
| `profile_id` | uuid primary key references public.profiles(id) on delete cascade | 0000 |
| `phone` | text not null check (char_length(trim(phone)) between 7 and 20) | 0000 |
| `created_at` | timestamptz not null default now() | 0000 |
| `updated_at` | timestamptz not null default now() | 0000 |
| `alt_phone` | text check (alt_phone is null or char_length(trim(alt_phone)) between 7 and 20) | 1800 |

Table rules: `constraint profile_contacts_phone_unique unique (phone)`

Policies: `contacts_write_own` (all, authenticated) · `contacts_read_gated` (select, authenticated)

Triggers: `trg_contacts_touch` before update → `touch_updated_at()`

#### `profile_locations`

Created in `5900` · RLS on · 1 policies

| Column | Type and rules | Added in |
|---|---|---|
| `profile_id` | uuid primary key references public.profiles(id) on delete cascade | 5900 |
| `lat` | double precision not null check (lat between -90 and 90) | 5900 |
| `lng` | double precision not null check (lng between -180 and 180) | 5900 |
| `show_exact` | boolean not null default false | 5900 |
| `shared_at` | timestamptz not null default now() | 5900 |
| `is_shop` | boolean not null default false | 6100 |

Policies: `profile_locations_own` (all, authenticated)

Triggers: `trg_profile_locations_shared_at` after insert or update or delete → `sync_location_shared_at()`

#### `skills`

Created in `0000` · RLS on · 1 policies

| Column | Type and rules | Added in |
|---|---|---|
| `id` | text primary key | 0000 |
| `name_en` | text not null | 0000 |
| `name_ne` | text not null | 0000 |
| `emoji` | text not null default '🛠️' | 0000 |
| `sort_order` | integer not null default 100 | 0000 |
| `category` | text not null default 'trades' check (category in ('trades', 'professional', 'personal')) | 3100 |

Policies: `skills_read` (select, authenticated, anon)

#### `user_skills`

Created in `0000` · RLS on · 2 policies

| Column | Type and rules | Added in |
|---|---|---|
| `profile_id` | uuid not null references public.profiles(id) on delete cascade | 0000 |
| `skill_id` | text not null references public.skills(id) on delete cascade | 0000 |
| `created_at` | timestamptz not null default now() | 0000 |
| `custom_label` | text check (char_length(custom_label) <= 60) | 0700 |
| `custom_note` | text check (char_length(custom_note) <= 300) | 0700 |
| `rate_amount` | numeric(10,2) check (rate_amount is null or rate_amount >= 0) | 0700 |
| `rate_unit` | text check (char_length(rate_unit) <= 30) | 0700 |

Table rules: `primary key (profile_id, skill_id)`

Policies: `user_skills_write_own` (all, authenticated) · `user_skills_read` (select, authenticated, anon)

Triggers: `user_skills_text_rules` before insert or update of custom_label, custom_note → `enforce_text_rules()` · `trg_user_skills_drop_verification` after delete → `drop_skill_verification()`

#### `availability`

Created in `0000` · RLS on · 2 policies

| Column | Type and rules | Added in |
|---|---|---|
| `id` | uuid primary key default gen_random_uuid() | 0000 |
| `profile_id` | uuid not null references public.profiles(id) on delete cascade | 0000 |
| `day` | date not null | 0000 |
| `status` | text not null default 'available' check (status in ('available','booked')) | 0000 |
| `engagement_id` | uuid | 0000 |
| `created_at` | timestamptz not null default now() | 0000 |

Table rules: `unique (profile_id, day)` · `constraint availability_engagement_id_fkey foreign key (engagement_id) references public.work_engagements(id) on delete set null`

Policies: `availability_write_own` (all, authenticated) · `availability_read` (select, authenticated, anon)

#### `certificates`

Created in `1900` · RLS on · 3 policies

| Column | Type and rules | Added in |
|---|---|---|
| `id` | uuid primary key default gen_random_uuid() | 1900 |
| `profile_id` | uuid not null references public.profiles(id) on delete cascade | 1900 |
| `title` | text not null check (char_length(trim(title)) between 1 and 100) | 1900 |
| `file_url` | text not null | 1900 |
| `file_type` | text | 1900 |
| `created_at` | timestamptz not null default now() | 1900 |
| `skill_id` | text references public.skills(id) on delete set null | 8300 |
| `status` | text not null default 'pending' check (status in ('pending', 'approved', 'rejected')) | 8300 |
| `reviewed_by` | uuid references public.profiles(id) on delete set null | 8300 |
| `reviewed_at` | timestamptz | 8300 |
| `rejection_code` | text check (rejection_code in ('unclear', 'name_mismatch', 'not_valid', 'other')) | 8300 |
| `rejection_note` | text check (rejection_note is null or char_length(rejection_note) <= 300) | 8300 |

Policies: `certificates_read` (select, authenticated) · `certificates_insert_own` (insert, authenticated) · `certificates_delete_own` (delete, authenticated)

Triggers: `trg_certificates_prepare` before insert → `prepare_certificate()` · `trg_certificates_notify` after insert → `notify_certificate_to_check()` · `trg_certificates_limit` before insert → `limit_certificates()`

#### `member_number_counters`

Created in `5100` · RLS on · 0 policies

| Column | Type and rules | Added in |
|---|---|---|
| `sign_up_year` | integer primary key | 5100 |
| `last_number` | bigint not null | 5100 |

#### `referrals`

Created in `7900` · RLS on · 1 policies

| Column | Type and rules | Added in |
|---|---|---|
| `referred_profile_id` | uuid primary key references public.profiles(id) on delete cascade | 7900 |
| `referrer_profile_id` | uuid references public.profiles(id) on delete set null | 7900 |
| `code` | text not null | 7900 |
| `created_at` | timestamptz not null default now() | 7900 |

Table rules: `check (referred_profile_id is distinct from referrer_profile_id)`

Policies: `referrals_staff_read` (select, authenticated)

### Sign-in

#### `account_pins`

Created in `8100` · RLS on · 0 policies

| Column | Type and rules | Added in |
|---|---|---|
| `user_id` | uuid primary key references auth.users (id) on delete cascade | 8100 |
| `phone` | text not null unique check (phone ~ '^9[678][0-9]{8}$') | 8100 |
| `pin_hash` | text not null | 8100 |
| `failed_count` | int not null default 0 | 8100 |
| `locked_until` | timestamptz | 8100 |
| `updated_at` | timestamptz not null default now() | 8100 |

#### `auth_email_codes`

Created in `8100` · RLS on · 0 policies

| Column | Type and rules | Added in |
|---|---|---|
| `email` | text primary key | 8100 |
| `purpose` | text not null | 8100 |
| `code_hash` | text not null | 8100 |
| `expires_at` | timestamptz not null | 8100 |
| `attempts` | int not null default 0 | 8100 |
| `last_sent_at` | timestamptz not null default now() | 8100 |
| `hour_start` | timestamptz not null default now() | 8100 |
| `hour_count` | int not null default 0 | 8100 |
| `day_start` | timestamptz not null default now() | 8100 |
| `day_failed` | int not null default 0 | 8100 |

Table rules: `constraint auth_email_codes_purpose_check check (purpose in ('signup', 'reset', 'pin_reset', 'confirm'))`

### Work

#### `work_engagements`

Created in `0000` · RLS on · 3 policies

| Column | Type and rules | Added in |
|---|---|---|
| `id` | uuid primary key default gen_random_uuid() | 0000 |
| `employer_profile_id` | uuid not null references public.profiles(id) on delete cascade | 0000 |
| `worker_profile_id` | uuid not null references public.profiles(id) on delete cascade | 0000 |
| `skill_id` | text references public.skills(id) on delete set null | 0000 |
| `title` | text not null check (char_length(trim(title)) between 3 and 120) | 0000 |
| `details` | text check (char_length(details) <= 800) | 0000 |
| `work_date` | date not null | 0000 |
| `location_text` | text not null check (char_length(trim(location_text)) between 2 and 160) | 0000 |
| `payment_amount` | numeric(10,2) check (payment_amount is null or payment_amount >= 0) | 0000 |
| `payment_note` | text check (char_length(payment_note) <= 120) | 0000 |
| `status` | text not null default 'pending' check (status in ('pending','accepted','declined','confirmed','completed','cancelled')) | 0000 |
| `cancelled_by` | uuid references public.profiles(id) on delete set null | 0000 |
| `completed_at` | timestamptz | 0000 |
| `created_at` | timestamptz not null default now() | 0000 |
| `updated_at` | timestamptz not null default now() | 0000 |
| `cancellation_reason` | text check (cancellation_reason in ('schedule_conflict','change_of_plans','price_disagreement', 'found_someone_else','no_longer_needed','other')) | 1000 |
| `cancellation_note` | text check (char_length(cancellation_note) <= 300) | 1000 |
| `done_reported_at` | timestamptz | 7700 |

Table rules: `constraint no_self_hire check (employer_profile_id <> worker_profile_id)`

Policies: `engagements_read_party` (select, authenticated) · `engagements_update_party` (update, authenticated) · `engagements_insert_employer` (insert, authenticated)

Triggers: `trg_engagements_touch` before update → `touch_updated_at()` · `trg_engagements_availability` after insert or update of status → `sync_availability()` · `trg_engagements_notify` after insert or update → `notify_on_engagement()` · `trg_engagements_guard` before update → `guard_engagement_transition()` · `trg_engagements_seed_bid` after insert → `seed_initial_bid()` · `trg_engagements_freeze_price` before update → `freeze_agreed_price()` · `trg_engagements_job_post` after update of status → `sync_job_post_from_engagement()` · `work_engagements_text_rules` before insert or update of title, details, location_text → `enforce_text_rules()`

#### `bids`

Created in `2100` · RLS on · 2 policies

| Column | Type and rules | Added in |
|---|---|---|
| `id` | uuid primary key default gen_random_uuid() | 2100 |
| `engagement_id` | uuid not null references public.work_engagements(id) on delete cascade | 2100 |
| `bidder_profile_id` | uuid not null references public.profiles(id) on delete cascade | 2100 |
| `amount` | numeric(10,2) not null check (amount > 0) | 2100 |
| `note` | text check (char_length(note) <= 200) | 2100 |
| `created_at` | timestamptz not null default now() | 2100 |

Policies: `bids_read_party` (select, authenticated) · `bids_insert_turn` (insert, authenticated)

Triggers: `trg_bids_sync_amount` after insert → `sync_bid_amount()`

#### `reviews`

Created in `0000` · RLS on · 3 policies

| Column | Type and rules | Added in |
|---|---|---|
| `id` | uuid primary key default gen_random_uuid() | 0000 |
| `engagement_id` | uuid not null references public.work_engagements(id) on delete cascade | 0000 |
| `reviewer_profile_id` | uuid not null references public.profiles(id) on delete cascade | 0000 |
| `reviewee_profile_id` | uuid not null references public.profiles(id) on delete cascade | 0000 |
| `rating` | integer not null check (rating between 1 and 5) | 0000 |
| `comment` | text check (char_length(comment) <= 500) | 0000 |
| `created_at` | timestamptz not null default now() | 0000 |
| `call_deal_id` | uuid references public.call_deals(id) on delete cascade | 6800 |

Table rules: `unique (engagement_id, reviewer_profile_id)` · `constraint no_self_review check (reviewer_profile_id <> reviewee_profile_id)` · `constraint reviews_one_source check (num_nonnulls(engagement_id, call_deal_id) = 1)`

Policies: `reviews_insert_party` (insert, authenticated) · `reviews_update_own` (update, authenticated) · `reviews_read` (select, authenticated, anon)

Triggers: `trg_reviews_recalculate` after insert or update or delete → `recalculate_rating()` · `trg_reviews_notify` after insert → `notify_on_review()` · `reviews_text_rules` before insert or update of comment → `enforce_text_rules()`

#### `job_posts`

Created in `5800` · RLS on · 2 policies

| Column | Type and rules | Added in |
|---|---|---|
| `id` | uuid primary key default gen_random_uuid() | 5800 |
| `employer_profile_id` | uuid not null references public.profiles(id) on delete cascade | 5800 |
| `skill_id` | text references public.skills(id) on delete set null | 5800 |
| `title` | text not null check (char_length(trim(title)) between 3 and 120) | 5800 |
| `details` | text check (details is null or char_length(details) <= 800) | 5800 |
| `district` | text not null check (char_length(trim(district)) between 2 and 60) | 5800 |
| `municipality` | text check (municipality is null or char_length(municipality) <= 80) | 5800 |
| `location_text` | text not null | 5800 |
| `work_date` | date not null | 5800 |
| `budget_min` | numeric(10,2) check (budget_min is null or budget_min > 0) | 5800 |
| `budget_max` | numeric(10,2) check (budget_max is null or budget_max > 0) | 5800 |
| `status` | text not null default 'open' check (status in ('open', 'assigned', 'closed')) | 5800 |
| `engagement_id` | uuid references public.work_engagements(id) on delete set null | 5800 |
| `offer_count` | integer not null default 0 | 5800 |
| `created_at` | timestamptz not null default now() | 5800 |
| `updated_at` | timestamptz not null default now() | 5800 |
| `lat` | double precision check (lat is null or lat between -90 and 90) | 5900 |
| `lng` | double precision check (lng is null or lng between -180 and 180) | 5900 |
| `kind` | text not null default 'hire' check (kind in ('hire', 'offer')) | 6700 |
| `price_unit` | text check (price_unit is null or price_unit in ('hour', 'day', 'month', 'km', 'litre', 'kg', 'piece', 'sqft')) | 8000 |

Table rules: `constraint job_posts_budget_order check (budget_min is null or budget_max is null or budget_min <= budget_max)`

Policies: `job_posts_read` (select, authenticated, anon) · `job_posts_insert_own` (insert, authenticated)

Triggers: `trg_job_posts_touch` before update → `touch_updated_at()` · `trg_job_posts_before_insert` before insert → `job_posts_before_insert()` · `trg_job_posts_fan_out` after insert → `fan_out_job_post()` · `trg_job_posts_place_private` before insert or update of lat, lng, location_text → `job_posts_keep_place_private()` · `job_posts_text_rules` before insert or update of title, details, location_text → `enforce_text_rules()`

#### `job_offers`

Created in `5800` · RLS on · 1 policies

| Column | Type and rules | Added in |
|---|---|---|
| `id` | uuid primary key default gen_random_uuid() | 5800 |
| `job_post_id` | uuid not null references public.job_posts(id) on delete cascade | 5800 |
| `worker_profile_id` | uuid not null references public.profiles(id) on delete cascade | 5800 |
| `amount` | numeric(10,2) not null check (amount > 0 and amount <= 10000000) | 5800 |
| `note` | text check (note is null or char_length(note) <= 300) | 5800 |
| `status` | text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'withdrawn')) | 5800 |
| `created_at` | timestamptz not null default now() | 5800 |
| `updated_at` | timestamptz not null default now() | 5800 |

Table rules: `unique (job_post_id, worker_profile_id)`

Policies: `job_offers_read` (select, authenticated)

Triggers: `trg_job_offers_touch` before update → `touch_updated_at()` · `trg_job_offers_count` after insert or update of status or delete → `sync_job_offer_count()` · `trg_job_offers_only_on_hiring` before insert → `job_offers_only_on_hiring()` · `job_offers_text_rules` before insert or update of note → `enforce_text_rules()`

#### `job_post_places`

Created in `6100` · RLS on · 1 policies

| Column | Type and rules | Added in |
|---|---|---|
| `job_post_id` | uuid primary key references public.job_posts(id) on delete cascade deferrable initially deferred | 6100 |
| `location_text` | text check (location_text is null or char_length(location_text) <= 120) | 6100 |
| `lat` | double precision check (lat is null or lat between -90 and 90) | 6100 |
| `lng` | double precision check (lng is null or lng between -180 and 180) | 6100 |

Policies: `job_post_places_poster` (select, authenticated)

#### `job_post_moderation`

Created in `7200` · RLS on · 1 policies

| Column | Type and rules | Added in |
|---|---|---|
| `id` | uuid primary key default gen_random_uuid() | 7200 |
| `job_post_id` | uuid not null | 7200 |
| `poster_profile_id` | uuid references public.profiles(id) on delete set null | 7200 |
| `staff_profile_id` | uuid references public.profiles(id) on delete set null | 7200 |
| `action` | text not null check (action in ('edit', 'close', 'delete')) | 7200 |
| `reason` | text not null check (char_length(reason) between 5 and 500) | 7200 |
| `before` | jsonb not null | 7200 |
| `after` | jsonb | 7200 |
| `created_at` | timestamptz not null default now() | 7200 |

Policies: `job_post_moderation_staff_read` (select, authenticated)

#### `contact_calls`

Created in `6800` · RLS on · 1 policies

| Column | Type and rules | Added in |
|---|---|---|
| `id` | uuid primary key default gen_random_uuid() | 6800 |
| `caller_profile_id` | uuid not null references public.profiles(id) on delete cascade | 6800 |
| `callee_profile_id` | uuid not null references public.profiles(id) on delete cascade | 6800 |
| `created_at` | timestamptz not null default now() | 6800 |
| `outcome` | text check (outcome in ('deal', 'discussing', 'no', 'short')) | 6800 |
| `answered_at` | timestamptz | 6800 |
| `ask_again_at` | timestamptz | 6800 |
| `counts_for_plan` | boolean not null default false | 9000 |

Table rules: `constraint contact_calls_not_self check (caller_profile_id <> callee_profile_id)`

Policies: `contact_calls_read` (select, authenticated)

#### `call_deals`

Created in `6800` · RLS on · 1 policies

| Column | Type and rules | Added in |
|---|---|---|
| `id` | uuid primary key default gen_random_uuid() | 6800 |
| `call_id` | uuid unique references public.contact_calls(id) on delete set null | 6800 |
| `hirer_profile_id` | uuid not null references public.profiles(id) on delete cascade | 6800 |
| `worker_profile_id` | uuid not null references public.profiles(id) on delete cascade | 6800 |
| `skill_id` | text references public.skills(id) on delete set null | 6800 |
| `amount` | numeric(10,2) check (amount is null or (amount > 0 and amount <= 500000)) | 6800 |
| `deal_date` | date not null | 6800 |
| `status` | text not null default 'reported' check (status in ('reported', 'confirmed', 'disputed', 'removed')) | 6800 |
| `confirm_by` | timestamptz not null default now() + interval '7 days' | 6800 |
| `worker_answered_at` | timestamptz | 6800 |
| `rating` | integer check (rating is null or rating between 1 and 5) | 6800 |
| `comment` | text check (comment is null or char_length(comment) <= 500) | 6800 |
| `removed_by` | uuid references public.profiles(id) on delete set null | 6800 |
| `created_at` | timestamptz not null default now() | 6800 |
| `updated_at` | timestamptz not null default now() | 6800 |
| `settled_by` | uuid references public.profiles(id) on delete set null | 8400 |
| `settled_at` | timestamptz | 8400 |
| `settlement` | text check (settlement in ('counted', 'no_deal')) | 8400 |
| `settle_note` | text check (settle_note is null or char_length(settle_note) <= 300) | 8400 |

Table rules: `constraint call_deals_not_self check (hirer_profile_id <> worker_profile_id)`

Policies: `call_deals_read` (select, authenticated)

Triggers: `trg_call_deals_touch` before update → `touch_updated_at()` · `trg_call_deals_dispute` after update of status → `notify_staff_of_dispute()`

### Social

#### `friendships`

Created in `0800` · RLS on · 4 policies

| Column | Type and rules | Added in |
|---|---|---|
| `id` | uuid primary key default gen_random_uuid() | 0800 |
| `requester_profile_id` | uuid not null references public.profiles(id) on delete cascade | 0800 |
| `addressee_profile_id` | uuid not null references public.profiles(id) on delete cascade | 0800 |
| `status` | text not null default 'pending' check (status in ('pending','accepted','declined')) | 0800 |
| `created_at` | timestamptz not null default now() | 0800 |
| `updated_at` | timestamptz not null default now() | 0800 |

Table rules: `unique (requester_profile_id, addressee_profile_id)` · `constraint no_self_friend check (requester_profile_id <> addressee_profile_id)`

Policies: `friendships_read` (select, authenticated) · `friendships_insert_requester` (insert, authenticated) · `friendships_update_party` (update, authenticated) · `friendships_delete_party` (delete, authenticated)

Triggers: `trg_friendships_touch` before update → `touch_updated_at()` · `trg_friendships_guard` before update → `guard_friendship_transition()` · `trg_friendships_notify` after insert or update → `notify_on_friendship()`

#### `messages`

Created in `1300` · RLS on · 3 policies

| Column | Type and rules | Added in |
|---|---|---|
| `id` | uuid primary key default gen_random_uuid() | 1300 |
| `profile_a` | uuid not null references public.profiles(id) on delete cascade | 1300 |
| `profile_b` | uuid not null references public.profiles(id) on delete cascade | 1300 |
| `sender_profile_id` | uuid not null references public.profiles(id) on delete cascade | 1300 |
| `body` | text not null | 1300 |
| `created_at` | timestamptz not null default now() | 1300 |
| `pair_key` | text generated always as (profile_a::text \|\| ':' \|\| profile_b::text) stored | 1300 |
| `read_at` | timestamptz | 1600 |
| `deleted_at` | timestamptz | 1600 |
| `reply_to_id` | uuid references public.messages(id) on delete set null | 2700 |
| `edited_at` | timestamptz | 2700 |

Table rules: `constraint no_self_message check (profile_a <> profile_b)` · `constraint profile_pair_ordered check (profile_a < profile_b)` · `constraint sender_is_party check (sender_profile_id in (profile_a, profile_b))` · `constraint messages_body_check check (deleted_at is not null or char_length(trim(body)) between 1 and 1000)`

Policies: `messages_update_party` (update, authenticated) · `messages_read` (select, authenticated) · `messages_insert` (insert, authenticated)

Triggers: `trg_messages_notify` after insert → `notify_on_message()` · `trg_messages_insert_guard` before insert → `guard_message_insert()` · `trg_messages_guard` before update → `guard_message_update()` · `messages_block_phone_numbers` before insert or update of body → `messages_block_phone_numbers()`

#### `message_reactions`

Created in `1600` · RLS on · 2 policies

| Column | Type and rules | Added in |
|---|---|---|
| `message_id` | uuid not null references public.messages(id) on delete cascade | 1600 |
| `profile_id` | uuid not null references public.profiles(id) on delete cascade | 1600 |
| `emoji` | text not null check (char_length(emoji) between 1 and 8) | 1600 |
| `created_at` | timestamptz not null default now() | 1600 |

Table rules: `primary key (message_id, profile_id)`

Policies: `message_reactions_read` (select, authenticated) · `message_reactions_write_own` (all, authenticated)

#### `presence`

Created in `2300` · RLS on · 2 policies

| Column | Type and rules | Added in |
|---|---|---|
| `profile_id` | uuid primary key references public.profiles(id) on delete cascade | 2300 |
| `last_seen_at` | timestamptz not null default now() | 2300 |

Policies: `presence_read` (select, authenticated, anon) · `presence_write_own` (all, authenticated)

#### `blocked_users`

Created in `0000` · RLS on · 2 policies

| Column | Type and rules | Added in |
|---|---|---|
| `blocker_profile_id` | uuid not null references public.profiles(id) on delete cascade | 0000 |
| `blocked_profile_id` | uuid not null references public.profiles(id) on delete cascade | 0000 |
| `created_at` | timestamptz not null default now() | 0000 |

Table rules: `primary key (blocker_profile_id, blocked_profile_id)` · `constraint no_self_block check (blocker_profile_id <> blocked_profile_id)`

Policies: `blocks_read_own` (select, authenticated) · `blocks_write_own` (all, authenticated)

### Alerts

#### `notifications`

Created in `0000` · RLS on · 3 policies

| Column | Type and rules | Added in |
|---|---|---|
| `id` | uuid primary key default gen_random_uuid() | 0000 |
| `profile_id` | uuid not null references public.profiles(id) on delete cascade | 0000 |
| `kind` | text not null | 0000 |
| `title_en` | text not null | 0000 |
| `title_ne` | text not null | 0000 |
| `body_en` | text | 0000 |
| `body_ne` | text | 0000 |
| `engagement_id` | uuid references public.work_engagements(id) on delete cascade | 0000 |
| `actor_name` | text | 0000 |
| `is_read` | boolean not null default false | 0000 |
| `created_at` | timestamptz not null default now() | 0000 |
| `related_profile_id` | uuid references public.profiles(id) on delete cascade | 1400 |
| `notice_id` | uuid references public.notices(id) on delete cascade | 5000 |
| `job_post_id` | uuid references public.job_posts(id) on delete cascade | 5800 |
| `call_deal_id` | uuid references public.call_deals(id) on delete cascade | 6800 |

Table rules: `constraint notifications_kind_check check (kind in ('request','accepted','declined','confirmed','completed','cancelled','review', 'friend_request','friend_accepted','message','welcome','verified','ve…`

Policies: `notifications_read_own` (select, authenticated) · `notifications_update_own` (update, authenticated) · `notifications_delete_own` (delete, authenticated)

Triggers: `trg_notifications_deliver` after insert → `enqueue_notification_delivery()`

#### `notification_deliveries`

Created in `2500` · RLS on · 0 policies

| Column | Type and rules | Added in |
|---|---|---|
| `id` | uuid primary key default gen_random_uuid() | 2500 |
| `notification_id` | uuid references public.notifications(id) on delete cascade | 2500 |
| `profile_id` | uuid not null references public.profiles(id) on delete cascade | 2500 |
| `related_profile_id` | uuid references public.profiles(id) on delete set null | 2500 |
| `kind` | text not null | 2500 |
| `channel` | text not null check (channel in ('email','sms')) | 2500 |
| `lang` | text not null default 'en' check (lang in ('en','ne')) | 2500 |
| `destination` | text not null | 2500 |
| `subject` | text not null | 2500 |
| `body` | text not null | 2500 |
| `status` | text not null default 'pending' | 2500 |
| `attempts` | integer not null default 0 | 2500 |
| `last_error` | text | 2500 |
| `created_at` | timestamptz not null default now() | 2500 |
| `sent_at` | timestamptz | 2500 |
| `image_url` | text | 5000 |
| `link_path` | text | 5000 |
| `reply_to` | text | 8500 |

Table rules: `constraint notification_deliveries_status_check check (status in ('pending','sending','sent','failed','skipped'))`

Triggers: `trg_notification_deliveries_notice` before insert → `decorate_notice_delivery()` · `trg_notification_deliveries_email_limit` before insert → `apply_email_daily_limit()` · `trg_notification_deliveries_job` before insert → `decorate_job_delivery()` · `trg_notification_deliveries_kyc` before insert → `decorate_kyc_delivery()` · `trg_notification_deliveries_profile` before insert → `decorate_profile_delivery()` · `trg_notification_deliveries_moderation` before insert → `decorate_moderation_delivery()` · `trg_notification_deliveries_deal_dispute` before insert → `decorate_deal_dispute_delivery()` · `trg_notification_deliveries_a_investor` before insert → `decorate_investor_delivery()` · `trg_notification_deliveries_pin_reset` before insert → `decorate_pin_reset_delivery()` · `trg_notification_deliveries_plan` before insert → `decorate_plan_delivery()` · `trg_notification_deliveries_profile_change` before insert → `decorate_profile_change_delivery()`

#### `notification_prefs`

Created in `2500` · RLS on · 1 policies

| Column | Type and rules | Added in |
|---|---|---|
| `profile_id` | uuid primary key references public.profiles(id) on delete cascade | 2500 |
| `email_enabled` | boolean not null default true | 2500 |
| `sms_enabled` | boolean not null default false | 2500 |
| `updated_at` | timestamptz not null default now() | 2500 |

Policies: `notification_prefs_own` (all, authenticated)

Triggers: `trg_notification_prefs_touch` before update → `touch_updated_at()`

#### `alert_devices`

Created in `5300` · RLS on · 0 policies

| Column | Type and rules | Added in |
|---|---|---|
| `key_hash` | text primary key | 5300 |
| `profile_id` | uuid not null references public.profiles(id) on delete cascade | 5300 |
| `checked_at` | timestamptz not null default now() | 5300 |
| `created_at` | timestamptz not null default now() | 5300 |
| `last_seen_at` | timestamptz not null default now() | 5300 |

#### `notices`

Created in `5000` · RLS on · 3 policies

| Column | Type and rules | Added in |
|---|---|---|
| `id` | uuid primary key default gen_random_uuid() | 5000 |
| `author_profile_id` | uuid references public.profiles(id) on delete set null | 5000 |
| `title` | text not null check (char_length(trim(title)) between 3 and 120) | 5000 |
| `body` | text check (body is null or char_length(body) <= 3000) | 5000 |
| `image_url` | text check (image_url is null or image_url like 'https://%') | 5000 |
| `created_at` | timestamptz not null default now() | 5000 |

Policies: `notices_read` (select, authenticated, anon) · `notices_insert_staff` (insert, authenticated) · `notices_delete_staff` (delete, authenticated)

Triggers: `trg_notices_fan_out` after insert → `fan_out_notice()`

#### `marketing_contact_syncs`

Created in `3400` · RLS on · 0 policies

| Column | Type and rules | Added in |
|---|---|---|
| `id` | uuid primary key default gen_random_uuid() | 3400 |
| `profile_id` | uuid not null unique references public.profiles(id) on delete cascade | 3400 |
| `status` | text not null default 'pending' check (status in ('pending','sending','sent','failed')) | 3400 |
| `attempts` | integer not null default 0 | 3400 |
| `last_error` | text | 3400 |
| `created_at` | timestamptz not null default now() | 3400 |
| `sent_at` | timestamptz | 3400 |

#### `welcome_senders`

Created in `3700` · RLS on · 0 policies

| Column | Type and rules | Added in |
|---|---|---|
| `profile_id` | uuid primary key references public.profiles(id) on delete cascade | 3700 |
| `message` | text not null check (char_length(message) <= 1000) | 3700 |
| `sort_order` | integer not null default 100 | 3700 |

### Money

#### `payment_methods`

Created in `5600` · RLS on · 4 policies

| Column | Type and rules | Added in |
|---|---|---|
| `id` | uuid primary key default gen_random_uuid() | 5600 |
| `profile_id` | uuid references public.profiles(id) on delete cascade | 5600 |
| `kind` | text not null check (kind in ('bank', 'esewa', 'khalti')) | 5600 |
| `bank_code` | text | 5600 |
| `bank_name` | text check (bank_name is null or char_length(trim(bank_name)) between 2 and 100) | 5600 |
| `branch` | text check (branch is null or char_length(branch) <= 80) | 5600 |
| `account_number` | text check (account_number is null or account_number ~ '^[0-9A-Za-z][0-9A-Za-z -]{3,39}$') | 5600 |
| `account_name` | text not null check (char_length(trim(account_name)) between 2 and 80) | 5600 |
| `wallet_id` | text check (wallet_id is null or wallet_id ~ '^9[678][0-9]{8}$') | 5600 |
| `qr_url` | text check (qr_url is null or qr_url like 'https://%') | 5600 |
| `is_primary` | boolean not null default false | 5600 |
| `created_at` | timestamptz not null default now() | 5600 |
| `updated_at` | timestamptz not null default now() | 5600 |

Table rules: `constraint payment_methods_shape check ( (kind = 'bank' and bank_code is not null and wallet_id is null and (bank_code <> 'other' or bank_name is not null) and (account_number is not null or qr_url i…` · `constraint payment_methods_bank_code_check check (bank_code is null or bank_code in ( 'nabil', 'nimb', 'gibl', 'nicasia', 'himalayan', 'everest', 'sbi', 'scb', 'nbl', 'rbb', 'adbl', 'kumari', 'laxmis…`

Policies: `payment_methods_read` (select, authenticated) · `payment_methods_insert` (insert, authenticated) · `payment_methods_update` (update, authenticated) · `payment_methods_delete` (delete, authenticated)

Triggers: `trg_payment_methods_before_write` before insert or update → `payment_methods_before_write()` · `trg_payment_methods_after_delete` after delete → `payment_methods_after_delete()`

#### `fee_charges`

Created in `5600` · RLS on · 1 policies

| Column | Type and rules | Added in |
|---|---|---|
| `id` | uuid primary key default gen_random_uuid() | 5600 |
| `engagement_id` | uuid unique references public.work_engagements(id) on delete set null | 5600 |
| `worker_profile_id` | uuid not null references public.profiles(id) on delete cascade | 5600 |
| `job_title` | text not null | 5600 |
| `price` | numeric(10,2) not null check (price >= 0) | 5600 |
| `amount` | integer not null check (amount >= 0) | 5600 |
| `welcome` | boolean not null default false | 5600 |
| `completed_on` | date not null | 5600 |
| `period` | text not null | 5600 |
| `created_at` | timestamptz not null default now() | 5600 |
| `waived` | integer not null default 0 | 9000 |

Table rules: `constraint fee_charges_waived_check check (waived >= 0 and waived <= amount)`

Policies: `fee_charges_read` (select, authenticated)

#### `fee_payments`

Created in `5600` · RLS on · 4 policies

| Column | Type and rules | Added in |
|---|---|---|
| `id` | uuid primary key default gen_random_uuid() | 5600 |
| `worker_profile_id` | uuid not null references public.profiles(id) on delete cascade | 5600 |
| `amount` | integer not null check (amount between 1 and 10000000) | 5600 |
| `method` | text not null check (method in ('bank', 'esewa', 'khalti', 'cash')) | 5600 |
| `paid_to_id` | uuid references public.payment_methods(id) on delete set null | 5600 |
| `paid_to_label` | text check (paid_to_label is null or char_length(paid_to_label) <= 160) | 5600 |
| `transaction_id` | text check (transaction_id is null or char_length(transaction_id) <= 60) | 5600 |
| `proof_url` | text check (proof_url is null or proof_url like 'https://%') | 5600 |
| `note` | text check (note is null or char_length(note) <= 300) | 5600 |
| `status` | text not null default 'reported' check (status in ('reported', 'confirmed', 'rejected')) | 5600 |
| `rejection_reason` | text check (rejection_reason is null or char_length(rejection_reason) <= 300) | 5600 |
| `reviewed_by` | uuid references public.profiles(id) on delete set null | 5600 |
| `reviewed_at` | timestamptz | 5600 |
| `created_at` | timestamptz not null default now() | 5600 |

Policies: `fee_payments_read` (select, authenticated) · `fee_payments_insert_own` (insert, authenticated) · `fee_payments_review` (update, authenticated) · `fee_payments_withdraw_own` (delete, authenticated)

Triggers: `trg_fee_payments_before_write` before insert or update → `fee_payments_before_write()` · `trg_fee_payments_notify` after insert or update of status → `notify_on_fee_payment()`

#### `bs_months`

Created in `5600` · RLS on · 1 policies

| Column | Type and rules | Added in |
|---|---|---|
| `period` | text primary key check (period ~ '^\d{4}-\d{2}$') | 5600 |
| `starts_on` | date not null unique | 5600 |
| `ends_on` | date not null | 5600 |

Policies: `bs_months_read` (select, authenticated, anon)

### Trust and staff

#### `staff_roles`

Created in `3500` · RLS on · 2 policies

| Column | Type and rules | Added in |
|---|---|---|
| `profile_id` | uuid primary key references public.profiles(id) on delete cascade | 3500 |
| `role` | text not null check (role in ('moderator','admin','technical_admin')) | 3500 |
| `granted_by` | uuid references public.profiles(id) on delete set null | 3500 |
| `granted_at` | timestamptz not null default now() | 3500 |
| `title_en` | text check (title_en is null or char_length(title_en) <= 60) | 8300 |
| `title_ne` | text check (title_ne is null or char_length(title_ne) <= 60) | 8300 |

Policies: `staff_roles_read` (select, authenticated, anon) · `staff_roles_write` (all, authenticated)

#### `profile_verifications`

Created in `3500` · RLS on · 2 policies

| Column | Type and rules | Added in |
|---|---|---|
| `profile_id` | uuid primary key references public.profiles(id) on delete cascade | 3500 |
| `verified_by` | uuid references public.profiles(id) on delete set null | 3500 |
| `verified_at` | timestamptz not null default now() | 3500 |

Policies: `profile_verifications_read` (select, authenticated, anon) · `profile_verifications_delete` (delete, authenticated)

Triggers: `trg_notify_on_verification` after insert → `notify_on_verification()`

#### `skill_verifications`

Created in `8300` · RLS on · 1 policies

| Column | Type and rules | Added in |
|---|---|---|
| `certificate_id` | uuid primary key references public.certificates(id) on delete cascade | 8300 |
| `profile_id` | uuid not null references public.profiles(id) on delete cascade | 8300 |
| `skill_id` | text not null references public.skills(id) on delete cascade | 8300 |
| `verified_by` | uuid references public.profiles(id) on delete set null | 8300 |
| `verified_at` | timestamptz not null default now() | 8300 |

Policies: `skill_verifications_read` (select, authenticated, anon)

#### `kyc_submissions`

Created in `6300` · RLS on · 1 policies

| Column | Type and rules | Added in |
|---|---|---|
| `id` | uuid primary key default gen_random_uuid() | 6300 |
| `profile_id` | uuid not null references public.profiles(id) on delete cascade | 6300 |
| `status` | text not null default 'pending' check (status in ('pending', 'approved', 'rejected')) | 6300 |
| `created_at` | timestamptz not null default now() | 6300 |
| `reviewed_by` | uuid references public.profiles(id) on delete set null | 6300 |
| `reviewed_at` | timestamptz | 6300 |
| `rejection_code` | text check (rejection_code in ('unclear', 'name_mismatch', 'incomplete', 'not_valid', 'other')) | 6300 |
| `rejection_note` | text check (rejection_note is null or char_length(rejection_note) <= 300) | 6300 |

Policies: `kyc_submissions_read` (select, authenticated)

#### `kyc_documents`

Created in `6300` · RLS on · 1 policies

| Column | Type and rules | Added in |
|---|---|---|
| `submission_id` | uuid not null references public.kyc_submissions(id) on delete cascade | 6300 |
| `doc_type` | text not null check (doc_type in ('citizenship', 'national_id', 'driving_license', 'passport')) | 6300 |
| `front_path` | text not null | 6300 |
| `back_path` | text | 6300 |

Table rules: `primary key (submission_id, doc_type)`

Policies: `kyc_documents_read` (select, authenticated)

#### `profile_suspensions`

Created in `3500` · RLS on · 2 policies

| Column | Type and rules | Added in |
|---|---|---|
| `profile_id` | uuid primary key references public.profiles(id) on delete cascade | 3500 |
| `suspended_by` | uuid references public.profiles(id) on delete set null | 3500 |
| `suspended_at` | timestamptz not null default now() | 3500 |
| `reason` | text check (reason is null or char_length(reason) <= 300) | 3500 |

Policies: `profile_suspensions_read` (select, authenticated) · `profile_suspensions_write` (all, authenticated)

#### `reports`

Created in `0000` · RLS on · 4 policies

| Column | Type and rules | Added in |
|---|---|---|
| `id` | uuid primary key default gen_random_uuid() | 0000 |
| `reporter_profile_id` | uuid not null references public.profiles(id) on delete cascade | 0000 |
| `reported_profile_id` | uuid not null references public.profiles(id) on delete cascade | 0000 |
| `reason` | text not null check (reason in ('spam','fake_profile','abusive','no_show','unsafe','other')) | 0000 |
| `details` | text check (char_length(details) <= 600) | 0000 |
| `status` | text not null default 'open' check (status in ('open','reviewed','dismissed')) | 0000 |
| `created_at` | timestamptz not null default now() | 0000 |
| `resolved_by` | uuid references public.profiles(id) on delete set null | 3500 |
| `resolved_at` | timestamptz | 3500 |

Table rules: `constraint no_self_report check (reporter_profile_id <> reported_profile_id)`

Policies: `reports_insert_own` (insert, authenticated) · `reports_read_own` (select, authenticated) · `reports_read_staff` (select, authenticated) · `reports_update_staff` (update, authenticated)

#### `investor_interests`

Created in `8500` · RLS on · 0 policies

| Column | Type and rules | Added in |
|---|---|---|
| `id` | uuid primary key default gen_random_uuid() | 8500 |
| `full_name` | text not null check (char_length(full_name) between 2 and 100) | 8500 |
| `email` | text not null check (char_length(email) between 5 and 200) | 8500 |
| `phone` | text not null check (phone ~ '^\+?[0-9]{7,15}$') | 8500 |
| `address` | text not null check (char_length(address) between 5 and 300) | 8500 |
| `message` | text not null check (char_length(message) between 10 and 2000) | 8500 |
| `lang` | text not null default 'en' check (lang in ('en', 'ne')) | 8500 |
| `profile_id` | uuid references public.profiles(id) on delete set null | 8500 |
| `replied_by` | uuid references public.profiles(id) on delete set null | 8500 |
| `replied_at` | timestamptz | 8500 |
| `created_at` | timestamptz not null default now() | 8500 |

### Settings

#### `app_settings`

Created in `2400` · RLS on · 0 policies

| Column | Type and rules | Added in |
|---|---|---|
| `key` | text primary key | 2400 |
| `value` | text not null | 2400 |
| `updated_at` | timestamptz not null default now() | 2400 |

Triggers: `trg_app_settings_touch` before update → `touch_updated_at()`

### Other

#### `pin_reset_requests`

Created in `8800` · RLS on · 0 policies

| Column | Type and rules | Added in |
|---|---|---|
| `id` | uuid primary key default gen_random_uuid() | 8800 |
| `user_id` | uuid not null references auth.users (id) on delete cascade | 8800 |
| `phone` | text not null check (phone ~ '^9[678][0-9]{8}$') | 8800 |
| `via` | text not null check (via in ('email', 'staff')) | 8800 |
| `key_hash` | text not null | 8800 |
| `status` | text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled', 'used')) | 8800 |
| `full_name` | text check (full_name is null or char_length(full_name) <= 100) | 8800 |
| `area` | text check (area is null or char_length(area) <= 100) | 8800 |
| `skill` | text check (skill is null or char_length(skill) <= 100) | 8800 |
| `coworker` | text check (coworker is null or char_length(coworker) <= 100) | 8800 |
| `id_photo_path` | text | 8800 |
| `lang` | text not null default 'en' check (lang in ('en', 'ne')) | 8800 |
| `created_at` | timestamptz not null default now() | 8800 |
| `decided_by` | uuid references public.profiles (id) on delete set null | 8800 |
| `decided_at` | timestamptz | 8800 |
| `reject_reason` | text check (reject_reason in ('details_wrong', 'id_mismatch', 'id_missing', 'suspicious', 'other')) | 8800 |
| `ready_at` | timestamptz | 8800 |
| `expires_at` | timestamptz | 8800 |
| `used_at` | timestamptz | 8800 |
| `cancelled_at` | timestamptz | 8800 |

#### `plan_prices`

Created in `9000` · RLS on · 1 policies

| Column | Type and rules | Added in |
|---|---|---|
| `plan` | text primary key check (plan in ('free', 'standard', 'premium')) | 9000 |
| `price` | integer not null check (price between 0 and 1000000) | 9000 |
| `calls_per_year` | integer check (calls_per_year is null or calls_per_year between 0 and 100000) | 9000 |
| `sort_order` | integer not null default 0 | 9000 |

Policies: `plan_prices_read` (select, anon, authenticated)

#### `plan_payments`

Created in `9000` · RLS on · 4 policies

| Column | Type and rules | Added in |
|---|---|---|
| `id` | uuid primary key default gen_random_uuid() | 9000 |
| `profile_id` | uuid not null references public.profiles(id) on delete cascade | 9000 |
| `plan` | text not null check (plan in ('standard', 'premium')) | 9000 |
| `amount` | integer not null check (amount between 0 and 1000000) | 9000 |
| `method` | text not null check (method in ('bank', 'esewa', 'khalti', 'cash')) | 9000 |
| `paid_to_id` | uuid references public.payment_methods(id) on delete set null | 9000 |
| `paid_to_label` | text check (paid_to_label is null or char_length(paid_to_label) <= 160) | 9000 |
| `transaction_id` | text check (transaction_id is null or char_length(transaction_id) <= 60) | 9000 |
| `proof_url` | text check (proof_url is null or proof_url like 'https://%') | 9000 |
| `note` | text check (note is null or char_length(note) <= 300) | 9000 |
| `status` | text not null default 'reported' check (status in ('reported', 'confirmed', 'rejected')) | 9000 |
| `rejection_reason` | text check (rejection_reason is null or char_length(rejection_reason) <= 300) | 9000 |
| `reviewed_by` | uuid references public.profiles(id) on delete set null | 9000 |
| `reviewed_at` | timestamptz | 9000 |
| `created_at` | timestamptz not null default now() | 9000 |

Policies: `plan_payments_read` (select, authenticated) · `plan_payments_insert_own` (insert, authenticated) · `plan_payments_review` (update, authenticated) · `plan_payments_withdraw_own` (delete, authenticated)

Triggers: `trg_plan_payments_before_write` before insert or update → `plan_payments_before_write()` · `trg_plan_payments_after_write` after insert or update of status → `plan_payments_after_write()` · `trg_plan_payments_not_from_staff` before insert → `plan_payments_not_from_staff()`

#### `worker_plans`

Created in `9000` · RLS on · 1 policies

| Column | Type and rules | Added in |
|---|---|---|
| `id` | uuid primary key default gen_random_uuid() | 9000 |
| `profile_id` | uuid not null references public.profiles(id) on delete cascade | 9000 |
| `plan` | text not null check (plan in ('standard', 'premium')) | 9000 |
| `starts_at` | timestamptz not null default now() | 9000 |
| `ends_at` | timestamptz not null | 9000 |
| `source` | text not null check (source in ('payment', 'staff')) | 9000 |
| `payment_id` | uuid references public.plan_payments(id) on delete set null | 9000 |
| `note` | text check (note is null or char_length(note) <= 300) | 9000 |
| `set_by` | uuid references public.profiles(id) on delete set null | 9000 |
| `ended_early_at` | timestamptz | 9000 |
| `ending_alert_at` | timestamptz | 9000 |
| `ended_alert_at` | timestamptz | 9000 |
| `created_at` | timestamptz not null default now() | 9000 |

Table rules: `constraint worker_plans_dates check (ends_at >= starts_at)`

Policies: `worker_plans_read` (select, authenticated)

#### `profile_change_requests`

Created in `9400` · RLS on · 1 policies

| Column | Type and rules | Added in |
|---|---|---|
| `id` | uuid primary key default gen_random_uuid() | 9400 |
| `profile_id` | uuid not null references public.profiles (id) on delete cascade | 9400 |
| `field` | text not null check (field in ('full_name', 'age')) | 9400 |
| `old_value` | text | 9400 |
| `new_value` | text not null check (char_length(new_value) between 1 and 80) | 9400 |
| `reason` | text not null check (reason in ('typo', 'marriage', 'legal_change', 'out_of_date', 'other')) | 9400 |
| `note` | text check (note is null or char_length(note) <= 300) | 9400 |
| `doc_type` | text not null check (doc_type in ('citizenship', 'national_id', 'driving_license', 'passport')) | 9400 |
| `front_path` | text not null | 9400 |
| `back_path` | text | 9400 |
| `confirmed_with` | text not null check (confirmed_with in ('pin', 'password', 'email_code')) | 9400 |
| `status` | text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')) | 9400 |
| `created_at` | timestamptz not null default now() | 9400 |
| `decided_by` | uuid references public.profiles (id) on delete set null | 9400 |
| `decided_at` | timestamptz | 9400 |
| `reject_reason` | text check (reject_reason in ('unclear', 'mismatch', 'not_valid', 'not_allowed', 'other')) | 9400 |
| `reject_note` | text check (reject_note is null or char_length(reject_note) <= 300) | 9400 |
| `cancelled_at` | timestamptz | 9400 |

Policies: `profile_change_requests_read` (select, authenticated)

#### `identity_checks`

Created in `9400` · RLS on · 0 policies

| Column | Type and rules | Added in |
|---|---|---|
| `user_id` | uuid primary key references auth.users (id) on delete cascade | 9400 |
| `confirmed_at` | timestamptz | 9400 |
| `method` | text check (method in ('pin', 'password', 'email_code')) | 9400 |
| `failed_count` | integer not null default 0 | 9400 |
| `locked_until` | timestamptz | 9400 |
| `updated_at` | timestamptz not null default now() | 9400 |

<!-- /GEN:tables -->

---

## Storage buckets

| Bucket | Public | Size limit | Holds | Created in |
|---|---|---|---|---|
| `avatars` | yes | 2 MB | Profile photos (WebP, resized on the phone), in the owner's folder | `0400` |
| `covers` | yes | 4 MB | Old uploaded covers; **unused since `8300`** and can be emptied | `1700` |
| `certificates` | yes | 5 MB | Certificate photos | `1900` |
| `notices` | yes | 5 MB | Notice images | `5000` |
| `payments` | yes | 5 MB | Payment QR images (`can_write_payment_file` checks the folder) | `5600` |
| `kyc` | **no** | 5 MB, JPEG/PNG/WebP | ID photos; owner and staff only, 10-minute signed links | `6300` |

Members write only inside a folder named after their own id. Files are removed by the app
through the Storage API (Supabase doesn't allow deleting storage rows from SQL).

---

## Scheduled jobs

Created by migrations:

<!-- GEN:cron -->
| Job | Schedule (UTC) | Set up in |
|---|---|---|
| `confirm-call-deals` | `17 * * * *` | 6800 |
| `complete-reported-jobs` | `41 * * * *` | 7700 |
| `plan-reminders` | `17 3 * * *` | 9000 |
<!-- /GEN:cron -->

Set up by hand once (the SQL is in the comment blocks of `2500` and `3400`, and in
[Setup](06-setup-and-config.md#vault-and-cron)):

| Job | Schedule | Does |
|---|---|---|
| `drain-notification-outbox` | every minute | `requeue_stuck_deliveries()`, then `net.http_post` to `send-notifications` |
| `drain-marketing-contact-syncs` | every minute | `requeue_stuck_contact_syncs()`, then `net.http_post` to `sync-brevo-contacts` |

| Hourly job | What it does |
|---|---|
| `confirm-call-deals` (:17) | A call deal the worker didn't answer in 7 days counts, and its review is posted |
| `complete-reported-jobs` (:41) | A job reported done 3+ days ago with no answer from the hirer completes |

Check them with `select jobname, schedule, active from cron.job;` and recent runs with
`select * from cron.job_run_details order by start_time desc limit 20;`.

---

## Settings (`app_settings`)

Key/value rows you can change in the table editor with no deploy.

| Key | Value today | Used by |
|---|---|---|
| `email_daily_limit` | `280` | The outbox stops emailing for the day after this many (Brevo free = 300) |
| `sms_kinds` | `request,confirmed,friend_request` | Which alert kinds may go by SMS (when SMS is on) |
| `site_url` | `https://www.duleko.com` | Links inside emails |
| `welcome_message_en`, `welcome_message_ne` | Text with `{first_name}` | The welcome alert / email |
| `fee_start_date` | `2026-11-17` | Jobs requested from this Nepal day carry a fee |
| `fee_welcome_jobs` | `5` | Free jobs per worker before fees apply |
| `public_stats_visible` | off | Whether the website shows activity numbers (`set_public_stats`) |
| `official_email` | Duleko's inbox | Where investor messages are emailed |

---

## Alert kinds

`notifications.kind` must be one of these 29 (constraint `notifications_kind_check`, latest in
`8500`, added `NOT VALID` so old rows aren't re-checked):

| Group | Kind | Sent when | Goes to |
|---|---|---|---|
| Work | `request` | A work request is sent (or a board offer chosen) | Worker |
| | `accepted` / `declined` | The worker answers | Hirer |
| | `confirmed` | The hirer confirms | Worker |
| | `completed` | The job completes | Both |
| | `cancelled` | Either side cancels | The other |
| | `done_check` | The worker reports the job done | Hirer |
| | `done_not_yet` | The hirer says it isn't finished | Worker |
| | `review` | A review is left | The one reviewed |
| Board | `job_post` | A hiring post goes up | Up to 30 matching workers |
| | `job_offer` | A worker offers or changes a price | Poster |
| | `job_closed` | A post is assigned, closed, taken down or deleted | Workers with waiting offers |
| | `post_moderated` | Staff edit, take down or delete a post | Poster |
| People | `friend_request` / `friend_accepted` | Friendships | The other person |
| | `message` | A chat message | Recipient |
| | `referral` | Someone joins with your code (or you join with one) | Both |
| Duleko | `welcome` | A new profile | New member |
| | `verified` | An ID or certificate is approved | Member |
| | `verify_reminder` | One-time broadcast (`3600`) | Members |
| | `announcement` | One-time broadcasts | Members |
| | `notice` | A notice is published | Everyone |
| Fees | `fee_review` | A worker records a payment that needs checking | Staff |
| | `fee_payment` | Staff confirm or reject the payment | Worker |
| Checks | `kyc_review` | An ID or certificate is sent | Staff |
| | `kyc_result` | An ID or certificate is turned down | Member |
| Calls | `call_deal` | A deal is reported, confirmed, disputed or settled | Worker / both |
| | `deal_dispute` | A worker says a deal didn't happen | Staff |
| Staff | `investor_interest` | Someone sends the `/invest` form | Staff |

Adding a kind: re-create `notifications_kind_check` in a new migration with the full list, and
add its text and target in `src/lib/i18n*.ts` and `src/lib/notification-target.ts`.

---

## Every trigger

<!-- GEN:triggers -->
| Trigger | On | When | Runs | Latest |
|---|---|---|---|---|
| `trg_app_settings_touch` | `app_settings` | before update | `touch_updated_at()` | 0100 |
| `trg_bids_sync_amount` | `bids` | after insert | `sync_bid_amount()` | 2100 |
| `trg_call_deals_dispute` | `call_deals` | after update of status | `notify_staff_of_dispute()` | 8400 |
| `trg_call_deals_touch` | `call_deals` | before update | `touch_updated_at()` | 0100 |
| `trg_certificates_limit` | `certificates` | before insert | `limit_certificates()` | 8600 |
| `trg_certificates_notify` | `certificates` | after insert | `notify_certificate_to_check()` | 8300 |
| `trg_certificates_prepare` | `certificates` | before insert | `prepare_certificate()` | 8300 |
| `trg_fee_payments_before_write` | `fee_payments` | before insert or update | `fee_payments_before_write()` | 5600 |
| `trg_fee_payments_notify` | `fee_payments` | after insert or update of status | `notify_on_fee_payment()` | 5600 |
| `trg_friendships_guard` | `friendships` | before update | `guard_friendship_transition()` | 0800 |
| `trg_friendships_notify` | `friendships` | after insert or update | `notify_on_friendship()` | 7000 |
| `trg_friendships_touch` | `friendships` | before update | `touch_updated_at()` | 0100 |
| `job_offers_text_rules` | `job_offers` | before insert or update of note | `enforce_text_rules()` | 8200 |
| `trg_job_offers_count` | `job_offers` | after insert or update of status or delete | `sync_job_offer_count()` | 5800 |
| `trg_job_offers_only_on_hiring` | `job_offers` | before insert | `job_offers_only_on_hiring()` | 6700 |
| `trg_job_offers_touch` | `job_offers` | before update | `touch_updated_at()` | 0100 |
| `job_posts_text_rules` | `job_posts` | before insert or update of title, details, location_text | `enforce_text_rules()` | 8200 |
| `trg_job_posts_before_insert` | `job_posts` | before insert | `job_posts_before_insert()` | 6700 |
| `trg_job_posts_fan_out` | `job_posts` | after insert | `fan_out_job_post()` | 8900 |
| `trg_job_posts_place_private` | `job_posts` | before insert or update of lat, lng, location_text | `job_posts_keep_place_private()` | 6100 |
| `trg_job_posts_touch` | `job_posts` | before update | `touch_updated_at()` | 0100 |
| `messages_block_phone_numbers` | `messages` | before insert or update of body | `messages_block_phone_numbers()` | 4300 |
| `trg_messages_guard` | `messages` | before update | `guard_message_update()` | 2700 |
| `trg_messages_insert_guard` | `messages` | before insert | `guard_message_insert()` | 2700 |
| `trg_messages_notify` | `messages` | after insert | `notify_on_message()` | 1400 |
| `trg_notices_fan_out` | `notices` | after insert | `fan_out_notice()` | 5000 |
| `trg_notification_deliveries_a_investor` | `notification_deliveries` | before insert | `decorate_investor_delivery()` | 8500 |
| `trg_notification_deliveries_deal_dispute` | `notification_deliveries` | before insert | `decorate_deal_dispute_delivery()` | 8400 |
| `trg_notification_deliveries_email_limit` | `notification_deliveries` | before insert | `apply_email_daily_limit()` | 5200 |
| `trg_notification_deliveries_job` | `notification_deliveries` | before insert | `decorate_job_delivery()` | 5800 |
| `trg_notification_deliveries_kyc` | `notification_deliveries` | before insert | `decorate_kyc_delivery()` | 6300 |
| `trg_notification_deliveries_moderation` | `notification_deliveries` | before insert | `decorate_moderation_delivery()` | 7400 |
| `trg_notification_deliveries_notice` | `notification_deliveries` | before insert | `decorate_notice_delivery()` | 5000 |
| `trg_notification_deliveries_pin_reset` | `notification_deliveries` | before insert | `decorate_pin_reset_delivery()` | 8800 |
| `trg_notification_deliveries_plan` | `notification_deliveries` | before insert | `decorate_plan_delivery()` | 9000 |
| `trg_notification_deliveries_profile` | `notification_deliveries` | before insert | `decorate_profile_delivery()` | 6400 |
| `trg_notification_deliveries_profile_change` | `notification_deliveries` | before insert | `decorate_profile_change_delivery()` | 9400 |
| `trg_notification_prefs_touch` | `notification_prefs` | before update | `touch_updated_at()` | 0100 |
| `trg_notifications_deliver` | `notifications` | after insert | `enqueue_notification_delivery()` | 2500 |
| `trg_payment_methods_after_delete` | `payment_methods` | after delete | `payment_methods_after_delete()` | 5600 |
| `trg_payment_methods_before_write` | `payment_methods` | before insert or update | `payment_methods_before_write()` | 5600 |
| `trg_plan_payments_after_write` | `plan_payments` | after insert or update of status | `plan_payments_after_write()` | 9100 |
| `trg_plan_payments_before_write` | `plan_payments` | before insert or update | `plan_payments_before_write()` | 9000 |
| `trg_plan_payments_not_from_staff` | `plan_payments` | before insert | `plan_payments_not_from_staff()` | 9300 |
| `trg_contacts_touch` | `profile_contacts` | before update | `touch_updated_at()` | 0100 |
| `trg_profile_locations_shared_at` | `profile_locations` | after insert or update or delete | `sync_location_shared_at()` | 5900 |
| `trg_notify_on_verification` | `profile_verifications` | after insert | `notify_on_verification()` | 7000 |
| `profiles_text_rules` | `profiles` | before insert or update of full_name, about, bio, education | `enforce_text_rules()` | 8200 |
| `trg_profiles_cover_guard` | `profiles` | before insert or update of cover_url | `guard_cover_url()` | 8300 |
| `trg_profiles_guard_identity` | `profiles` | before update of full_name, age | `guard_identity_fields()` | 9400 |
| `trg_profiles_location_private` | `profiles` | before insert or update of lat, lng, location_shared_at | `profiles_keep_location_private()` | 6100 |
| `trg_profiles_marketing_sync` | `profiles` | after insert | `enqueue_marketing_contact_sync()` | 3400 |
| `trg_profiles_member_no` | `profiles` | before insert | `assign_member_no()` | 4900 |
| `trg_profiles_member_no_guard` | `profiles` | before update | `guard_member_no()` | 4900 |
| `trg_profiles_referral_code` | `profiles` | before insert | `assign_referral_code()` | 7900 |
| `trg_profiles_referral_code_guard` | `profiles` | before update | `guard_referral_code()` | 7900 |
| `trg_profiles_slug_guard` | `profiles` | before update | `guard_profile_slug()` | 3000 |
| `trg_profiles_touch` | `profiles` | before update | `touch_updated_at()` | 0100 |
| `trg_profiles_welcome` | `profiles` | after insert | `welcome_new_profile()` | 2400 |
| `reviews_text_rules` | `reviews` | before insert or update of comment | `enforce_text_rules()` | 8200 |
| `trg_reviews_notify` | `reviews` | after insert | `notify_on_review()` | 7000 |
| `trg_reviews_recalculate` | `reviews` | after insert or update or delete | `recalculate_rating()` | 0100 |
| `trg_user_skills_drop_verification` | `user_skills` | after delete | `drop_skill_verification()` | 8300 |
| `user_skills_text_rules` | `user_skills` | before insert or update of custom_label, custom_note | `enforce_text_rules()` | 8200 |
| `trg_engagements_availability` | `work_engagements` | after insert or update of status | `sync_availability()` | 2000 |
| `trg_engagements_freeze_price` | `work_engagements` | before update | `freeze_agreed_price()` | 5600 |
| `trg_engagements_guard` | `work_engagements` | before update | `guard_engagement_transition()` | 7700 |
| `trg_engagements_job_post` | `work_engagements` | after update of status | `sync_job_post_from_engagement()` | 5800 |
| `trg_engagements_notify` | `work_engagements` | after insert or update | `notify_on_engagement()` | 7700 |
| `trg_engagements_seed_bid` | `work_engagements` | after insert | `seed_initial_bid()` | 2100 |
| `trg_engagements_touch` | `work_engagements` | before update | `touch_updated_at()` | 0100 |
| `work_engagements_text_rules` | `work_engagements` | before insert or update of title, details, location_text | `enforce_text_rules()` | 8200 |
<!-- /GEN:triggers -->

---

## Extensions and Vault

| Extension | Used for |
|---|---|
| `pgcrypto` (`extensions.crypt`, `gen_salt`) | Old 6-digit PIN checks, random tokens |
| `pg_trgm` | Fuzzy search (`1100`) |
| `pg_cron` | The four scheduled jobs |
| `pg_net` | Calling edge functions from cron |
| Vault | `notify_function_url`, `notify_service_key`, `brevo_sync_function_url` |

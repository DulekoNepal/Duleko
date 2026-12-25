# 5 · Changelog

Every update so far: the Android releases, the build timeline, all 87 database migrations with
what each one added, and every commit by date.

[← Contents](README.md)

---

## Contents

1. [Android releases](#android-releases)
2. [Timeline](#timeline)
3. [Database migrations](#database-migrations)
4. [Every commit](#every-commit)

---

## Android releases

All builds are in `release-builds/` (gitignored) as `duleko-v<version>-code<code>.aab/.apk`.

| Version | Code | Date | Highlights |
|---|---|---|---|
| **1.9** | 13 | 25 Dec 2026 | Name and age change requests the team approves (a document, then PIN, password or email code); profile redrawn as plain cards: plain photo border, level under the name, top skill small in the cover's corner, other people's profiles laid out like your own |
| 1.8 | 12 | 20 Dec 2026 | Worker plans replace the fee (shown in the app, bought on the website); "Show me as a worker" switch; Community tab; Call on search results and Home cards; staff always Premium; covers with real photos of nearby places; redrawn calendar, payment cards and profile |
| 1.7 | 11 | 4 Nov 2026 | Forgot PIN by email code or a team-approved request (no call); staff PIN resets; Google Play's update screen as soon as a new version is out |
| 1.6 | 10 | 31 Oct 2026 | Email sign-up with a 4-digit code; 4-digit PINs; new sign-in and Home; Duleko-made covers that follow the time of day; green/orange badge from ID and certificate checks; Get verified in two steps; account setup in three steps; new "Who can call me" choices; investor form; staff settle disputed deals |
| 1.5 | 9 | 20 Oct 2026 | Vet skill; the hirer confirms a job is done; remembered login; referral codes; price per hour/day/km; full-screen profile photos; Staff tab; faster chat; keyboard kept out of the way |
| 1.4 | 8 | 18 Oct 2026 | Skills as open cards; skill taps show everyone nearest first; call setting when adding a phone; hiring vs offering posts; "Did you have a deal?" after a call; verified names locked |
| 1.3 | 7 | 11 Oct 2026 | Mobile number + PIN sign-in; calmer first screen; Google sign-in in the app; job board and My Work; real map with private locations; payment details; Nepali (BS) dates |
| 1.2 | 6 | 3 Oct 2026 | Phone alerts and an unread count on the app icon (no push service); membership IDs; notice board |
| 1.1 | 5 | 2 Oct 2026 | Light/dark mode; more compact app; redesigned profiles; faster photos and pages |
| 1.0 | 4 | 20 Sep 2026 | Compact header and tab bar; fixed system-bar overlap |
| 1.0 | 3 | 19 Sep 2026 | First release build |

Next release: **2.0, code 14**.

---

## Timeline

| Dates | Work | Migrations |
|---|---|---|
| 4–7 Sep | Project start; core schema, RLS, search, storage, skills, status rules, friends, location, fuzzy search, chat and chat alerts, covers, about fields, certificates, bidding, guest browsing, presence, welcome message, email/SMS outbox | `0000`–`2500` |
| 8–17 Sep | Open chat and call, replies and edits, delete account, share slugs, skill categories, Brevo contact sync, staff roles and verification, welcome + verification merge, location consent, "Who can call me" | `2600`–`4500` |
| 19–20 Sep | Phone-number guard, launcher badge, **Android 1.0** | |
| 26–28 Sep | Website and Play Store announcements, polish, Vercel config | `4600`–`4800` |
| 2–3 Oct | Light/dark mode, **Android 1.1**; membership IDs, notice board, email limit, phone alerts, **Android 1.2** | `4900`–`5500` |
| 10–11 Oct | Payment details and monthly fees, development banks, job board, map with private locations, mobile + PIN sign-in, map privacy, area names, **Android 1.3** | `5600`–`6200` |
| 13 Oct | ID checks (KYC); badges only from IDs; welcome by alert only | `6300`–`6400` |
| 18 Oct | Sunil's first-release feedback: nearest-first skills, locked verified details, hiring vs offering posts, call deals, activity numbers. **Android 1.4** | `6500`–`6900` |
| 20 Oct | Nepali alert text, district names, staff post moderation (+ repair), activity details, Vet skill, hirer confirms done, verified count, referral codes, price units; chat, keyboard, profile and board polish. **Android 1.5** | `7000`–`8000` |
| 27–28 Oct | Email-first sign-up with 4-digit codes, 4-digit PINs with lockout; sign-in, navbar and Home redesign; no phone numbers or emojis in posts | `8100`–`8200` |
| 30 Oct | Duleko covers and two-level badge; staff settle disputed deals; social links; three-step setup; investor form; Get verified with two buttons; five certificates | `8300`–`8600` |
| 31 Oct | Who can call me: Everyone by default; new skill icons; emergency contacts card; time-of-day covers; **Android 1.6** | `8700` |

---

## Database migrations

All 94 files in `supabase/migrations/`, in the order they must run. For each: the new tables,
columns, functions, triggers, policies and cron jobs it adds (generated), and the file's own
explanation. Older files number their title by position (`0001`, `0018`…); the filename's
`NNNN00` is the real order.

**The next migration is `9500`.**

<!-- GEN:migrations -->
### 0001 :: Core schema

`20260101000000_init_schema.sql`

- **New tables:** `profiles`, `skills`, `user_skills`, `availability`, `work_engagements`, `reviews`, `notifications`, `profile_contacts`, `blocked_users`, `reports`

### 0002 :: Helper functions, triggers, automation

`20260101000100_functions_triggers.sql`

- **New functions:** `current_profile_id`, `is_blocked`, `can_view_contact`, `is_engagement_party`, `touch_updated_at`, `recalculate_rating`, `guard_engagement_transition`, `sync_availability`, `notify_on_engagement`, `notify_on_review`
- **Triggers:** `trg_profiles_touch on profiles`, `trg_engagements_touch on work_engagements`, `trg_contacts_touch on profile_contacts`, `trg_reviews_recalculate on reviews`, `trg_engagements_guard on work_engagements`, `trg_engagements_availability on work_engagements`, `trg_engagements_notify on work_engagements`, `trg_reviews_notify on reviews`

### 0003 :: Row Level Security

`20260101000200_rls.sql`

- **Policies written:** 24

<details><summary>What the file says about itself</summary>

```text
Every table is locked down; access flows through current_profile_id().
```
</details>

### 0004 :: Discovery RPC

`20260101000300_search_rpc.sql`

- **New functions:** `search_workers`, `skill_counts`

<details><summary>What the file says about itself</summary>

```text
SECURITY INVOKER on purpose: RLS (including blocking) still applies.
```
</details>

### 0005 :: Avatar storage bucket

`20260101000400_storage.sql`

- Data or text only, no schema change

<details><summary>What the file says about itself</summary>

```text
Path convention: avatars/<auth.uid()>/<filename>
```
</details>

### 0006 :: Skill catalogue (bilingual, safe to re-run)

`20260101000500_seed_skills.sql`

- Data or text only, no schema change

### 0007 :: Who may make which status change, plus realtime

`20260101000600_transition_roles_realtime.sql`

- **Replaced functions:** `guard_engagement_transition`
- **Triggers:** `trg_engagements_guard on work_engagements`

### 0008 :: More skills + "Others" custom entry + per-skill rate

`20260101000700_skills_and_custom.sql`

- **New columns:** `user_skills.custom_label`, `user_skills.custom_note`, `user_skills.rate_amount`, `user_skills.rate_unit`

### 0009 :: Friends (replaces Block) + notifications

`20260101000800_friends.sql`

- **New tables:** `friendships`
- **New functions:** `guard_friendship_transition`, `notify_on_friendship`
- **Triggers:** `trg_friendships_touch on friendships`, `trg_friendships_guard on friendships`, `trg_friendships_notify on friendships`
- **Policies written:** 9

### 0010 :: Optional live location sharing

`20260101000900_location_sharing.sql`

- **New columns:** `profiles.lat`, `profiles.lng`, `profiles.location_shared_at`

<details><summary>What the file says about itself</summary>

```text
A one-tap GPS snapshot, separate from the typed address fields. Useful
for "who's nearby right now" - drivers, auto-rickshaws, delivery.
```
</details>

### 0011 :: Cancellation requires a reason

`20260101001000_cancellation_reason.sql`

- **New columns:** `work_engagements.cancellation_reason`, `work_engagements.cancellation_note`
- **Replaced functions:** `guard_engagement_transition`
- **Triggers:** `trg_engagements_guard on work_engagements`

### 0012 :: Fuzzy, skill-aware search + distance sort

`20260101001100_fuzzy_search.sql`

- **Replaced functions:** `search_workers`

<details><summary>What the file says about itself</summary>

```text
Fixes the real bug behind "searching plumber shows nothing useful":
search_workers never looked at skill names at all, only name/about/
locality. It also could not tolerate a typo ("plumbr"). pg_trgm gives
us typo-tolerant matching via similarity(), on top of a plain ILIKE
substring match (cheap and catches the common case).
```
</details>

### 1200 :: One phone number, one account

`20260101001200_unique_phone.sql`

- Data or text only, no schema change

<details><summary>What the file says about itself</summary>

```text
Prevents the same phone number from being saved on more than one
profile. If this fails to apply because two existing profiles
already share a number, resolve that duplicate data first (e.g.
merge or clear one of the conflicting profile_contacts rows), then
re-run the migration.
```
</details>

### 1300 :: Simple direct chat

`20260101001300_messages.sql`

- **New tables:** `messages`
- **New columns:** `messages.pair_key`
- **Policies written:** 2

<details><summary>What the file says about itself</summary>

```text
One thread per profile pair, gated by the same rule as phone contacts
(can_view_contact): you can only message someone once you have an
accepted/confirmed/completed work_engagement with them, or it's you.
No group chats, no read receipts - deliberately minimal.
```
</details>

### 1400 :: Notify on new chat message

`20260101001400_message_notifications.sql`

- **New columns:** `notifications.related_profile_id`
- **New functions:** `notify_on_message`
- **Triggers:** `trg_messages_notify on messages`

### 1500 :: Friends can see contact + chat too

`20260101001500_friends_can_chat.sql`

- **Replaced functions:** `can_view_contact`

<details><summary>What the file says about itself</summary>

```text
can_view_contact gates both profile_contacts (the Call button) and
messages (the Chat button) - it originally only allowed this once a
work_engagement existed between the two people. The Friends list lets
you message a friend directly with no engagement in between, so widen
the same gate to also allow accepted friendships.
```
</details>

### 1600 :: Read receipts, unsend, and reactions for chat

`20260101001600_chat_rich_features.sql`

- **New tables:** `message_reactions`
- **New columns:** `messages.read_at`, `messages.deleted_at`
- **New functions:** `guard_message_update`
- **Triggers:** `trg_messages_guard on messages`
- **Policies written:** 3

<details><summary>What the file says about itself</summary>

```text
Typing indicators are realtime broadcast only (no rows), so nothing
here for those - this migration covers the three that need storage.
```
</details>

### 0018 :: Profile cover photo

`20260101001700_profile_cover_photo.sql`

- **New columns:** `profiles.cover_url`

<details><summary>What the file says about itself</summary>

```text
Lets a worker show a work-site / professional photo behind their
avatar, the same way a cover photo sits behind a profile picture on
other social apps.
Path convention: covers/<auth.uid()>/<filename>
```
</details>

### 0018 :: More About-section fields

`20260101001800_profile_extra_fields.sql`

- **New columns:** `profiles.age`, `profiles.education`, `profiles.bio`, `profile_contacts.alt_phone`

<details><summary>What the file says about itself</summary>

```text
Public, low-sensitivity extras shown in the About section: age, highest
education, and a short one-line bio (kept separate from the longer
"about" text - a LinkedIn-style headline, not a replacement for it).
```
</details>

### 0019 :: Optional training-certificate uploads

`20260101001900_certificates.sql`

- **New tables:** `certificates`
- **Policies written:** 2

<details><summary>What the file says about itself</summary>

```text
Path convention: certificates/<auth.uid()>/<filename>
```
</details>

### 0020 :: Free the rest of the day on an early finish

`20260101002000_free_schedule_early_completion.sql`

- **Replaced functions:** `sync_availability`

<details><summary>What the file says about itself</summary>

```text
A confirmed job books the worker's whole day (public.sync_availability).
If the work actually wraps up before 10 AM Nepal time, that's most of
the day still free - re-open the day so the worker can be booked again,
rather than staying locked out until midnight over one morning job.
```
</details>

### 0021 :: Price negotiation (bidding) on a work request

`20260101002100_bidding.sql`

- **New tables:** `bids`
- **New functions:** `sync_bid_amount`, `seed_initial_bid`
- **Triggers:** `trg_bids_sync_amount on bids`, `trg_engagements_seed_bid on work_engagements`
- **Policies written:** 2

<details><summary>What the file says about itself</summary>

```text
Both sides can go back and forth on price while a request is still
'pending': the employer opens with an offer, the worker can counter or
accept, the employer can counter back, and so on. Whoever did NOT make
the most recent offer is the one who can accept it or counter it -
enforced below so the same person can't bid twice in a row.

work_engagements.payment_amount always mirrors the latest offer, so the
existing UI that already shows payment_amount keeps working unchanged;
accepting the job (the existing pending -> accepted transition) simply
locks in whatever that current amount is.
```
</details>

### 0022 :: Fix "infinite recursion" on the bids insert policy

`20260101002200_fix_bids_recursion.sql`

- **New functions:** `last_bidder`
- **Policies written:** 1

<details><summary>What the file says about itself</summary>

```text
bids_insert_turn's WITH CHECK queried public.bids from inside a policy
ON public.bids - Postgres re-applies RLS to that inner query too, which
re-triggers the same policy, forever (error 42P17). The fix used
elsewhere in this schema (current_profile_id, can_view_contact, ...):
do the lookup in a SECURITY DEFINER function, which runs with the
function owner's privileges and so doesn't re-invoke RLS on bids.
```
</details>

### 0023 :: Guest browsing (anon read access) + online presence

`20260101002300_guest_browsing_and_presence.sql`

- **New tables:** `presence`
- **Policies written:** 8

<details><summary>What the file says about itself</summary>

```text
Guests (Supabase's built-in `anon` role, i.e. no session at all) can now
browse the public directory - skills, worker profiles, their skills,
reviews and certificates - exactly like a signed-in user, minus anything
private. Nothing that was gated stays gated: profile_contacts (phone
numbers), notifications, work_engagements, friendships, bids and
messages are untouched and still `to authenticated` only, so a guest
can look but the moment they try to call, message, friend, request work
or review someone, the app asks them to sign in first.
```
</details>

### 2400 :: Official account + automatic welcome

`20260101002400_welcome_message.sql`

- **New tables:** `app_settings`
- **New columns:** `profiles.is_official`
- **New functions:** `can_chat_with`, `deliver_welcome`, `welcome_new_profile`
- **Triggers:** `trg_app_settings_touch on app_settings`, `trg_profiles_welcome on profiles`
- **Policies written:** 2

<details><summary>What the file says about itself</summary>

```text
Every brand new profile gets two things the moment it is created:
  1. a 'welcome' notification in the Alerts tab, and
  2. a real chat message from the official Duleko account, so the
     founder's note is sitting in their Chats tab and they can just
     reply to it if something is broken.

The message text lives in app_settings (editable from the Supabase
table editor, no migration needed) with a {first_name} placeholder.
```
</details>

### 2500 :: Email + SMS delivery for notifications

`20260101002500_notification_delivery.sql`

- **New tables:** `notification_prefs`, `notification_deliveries`
- **New functions:** `enqueue_notification_delivery`, `claim_notification_deliveries`, `requeue_stuck_deliveries`
- **Triggers:** `trg_notification_prefs_touch on notification_prefs`, `trg_notifications_deliver on notifications`
- **Policies written:** 1

<details><summary>What the file says about itself</summary>

```text
Every in-app notification already lands in public.notifications. This
adds a delivery layer on top of that single source of truth:

  notifications  --trigger-->  notification_deliveries (outbox)
                                       |
                       pg_cron (1/min) | pg_net
                                       v
                         edge function `send-notifications`
                                       |
                            Brevo (email) / SMS provider

The outbox exists so a failed send is retried instead of lost, and so
nothing user-facing ever blocks on an external HTTP call.
```
</details>

### 2600 :: Chat and call open to every signed-in user

`20260101002600_open_chat_and_call.sql`

- **Replaced functions:** `can_view_contact`, `can_chat_with`

<details><summary>What the file says about itself</summary>

```text
For the beta: anyone with an account can message and call anyone else.
The old rule (an accepted/confirmed/completed work engagement, or an
accepted friendship) turned out to be a chicken-and-egg problem - you
could not talk to someone to arrange the work that would let you talk
to them.

Guests are still shut out. can_view_contact() is only ever reached
through policies that are `to authenticated`, and it now additionally
requires the caller to have finished their own profile - so browsing
without an account still shows no numbers and no chat, which is what
the published privacy policy says.

Nothing else changes: the RLS policies on profile_contacts and
messages are untouched, only the two functions they call.
```
</details>

### 2700 :: Quoted replies and message editing

`20260101002700_chat_replies_and_edits.sql`

- **New columns:** `messages.reply_to_id`, `messages.edited_at`
- **New functions:** `guard_message_insert`
- **Replaced functions:** `guard_message_update`
- **Triggers:** `trg_messages_insert_guard on messages`, `trg_messages_guard on messages`

<details><summary>What the file says about itself</summary>

```text
Two new columns on messages and a much stricter update guard.

Worth calling out: until now the guard only pinned `body` when a
message was being unsent, and messages_update_party lets either side
of a thread update a row - so the *recipient* could quietly rewrite
what the sender had said. That is closed here: only the sender can
change body, only within 15 minutes, and never after an unsend.
```
</details>

### 2800 :: Let someone delete their own account

`20260101002800_delete_account.sql`

- **New functions:** `delete_my_account`

<details><summary>What the file says about itself</summary>

```text
One call, and the account and everything hanging off it goes. The
browser cannot delete an auth user with the anon key, so this runs as
the definer - but it only ever deletes auth.uid(), so it can be handed
to `authenticated` without letting anyone touch someone else's row.

Uploaded files are the one thing no foreign key reaches, so they are
cleared explicitly first. Everything else follows auth.users by
cascade: the profile, its skills, availability, certificates,
contacts, engagements and bids, messages and reactions, friendships,
reviews, notifications, delivery rows and presence.

Reviews the person *wrote* about others go too, and that is handled:
trg_reviews_recalculate already fires on delete, so everyone they
rated has their average recomputed on the way out.
```
</details>

### 2900 :: delete_my_account without touching storage

`20260101002900_delete_account_storage_fix.sql`

- **Replaced functions:** `delete_my_account`

<details><summary>What the file says about itself</summary>

```text
Migration 2800 tried to clear the person's uploads with a plain
`delete from storage.objects`. Supabase blocks that outright:

  Direct deletion from storage tables is not allowed.
  Use the Storage API instead.

So the files are now removed by the browser through the Storage API
first (the "users delete own avatar" style policies already allow
exactly that, and only inside the person's own folder), and this
function is left to do the one thing the browser cannot: delete the
auth user. Everything in public.* still follows by cascade.

File cleanup is best-effort on the client. An orphaned image in a
bucket is untidy, but it must never be the reason someone cannot
close their account.
```
</details>

### 3000 :: An opaque handle for shared profile links

`20260101003000_profile_share_slug.sql`

- **New columns:** `profiles.public_slug`
- **New functions:** `new_profile_slug`, `guard_profile_slug`
- **Triggers:** `trg_profiles_slug_guard on profiles`

<details><summary>What the file says about itself</summary>

```text
Sharing a profile meant handing out its database id. This gives every
profile a random public_slug to share instead, so a link carries
nothing internal and nothing guessable - you cannot walk the
directory by incrementing anything, and the id behind it stays put.

The old /worker/<uuid> links keep working: the app resolves a handle
as an id first and falls back to the slug, so nothing already shared
or bookmarked breaks.
```
</details>

### 3100 :: Skill categories, and the skills we were missing

`20260101003100_skill_categories.sql`

- **New columns:** `skills.category`

<details><summary>What the file says about itself</summary>

```text
Fourteen trades in one flat grid was already a wall on a phone, and
Duleko is not only trades - people also look for a tutor, an
accountant, a barber. Skills now belong to one of three groups, and
the home screen shows the first few of each with the rest behind a
"view all".

Nothing existing is renamed or removed: every skill already on a
profile keeps its id, so no user_skills row is orphaned.
```
</details>

### 3200 :: Auto rickshaw as a trade & local service

`20260101003200_auto_rickshaw_skill.sql`

- Data or text only, no schema change

<details><summary>What the file says about itself</summary>

```text
Rickshaw/auto drivers are a distinct, commonly-searched-for trade from
the general 'driver' skill, so they get their own entry rather than
being folded into it. Slotted right after 'driver' (sort_order 80).
```
</details>

### 3300 :: Correct the Nepali brand spelling

`20260101003300_fix_nepali_brand_spelling.sql`

- **Replaced functions:** `deliver_welcome`

<details><summary>What the file says about itself</summary>

```text
The Nepali name is डुलेको (ड / ḍa), not दुलेको (द / da). The wrong
spelling shipped in 2400 and is baked into three places the frontend
cannot reach:

  1. app_settings.welcome_message_ne  - the founder's welcome chat
  2. deliver_welcome()                - the 'welcome' notification title
  3. notifications rows already delivered to existing users

2400 is left untouched on purpose: it has already run everywhere, so
editing it would change nothing on a live database.
```
</details>

### 3400 :: Sync new profiles into a Brevo marketing list

`20260101003400_brevo_contact_sync.sql`

- **New tables:** `marketing_contact_syncs`
- **New functions:** `enqueue_marketing_contact_sync`, `claim_marketing_contact_syncs`, `requeue_stuck_contact_syncs`
- **Triggers:** `trg_profiles_marketing_sync on profiles`

<details><summary>What the file says about itself</summary>

```text
Mirrors the notification_deliveries outbox pattern from migration 2500,
for a different purpose: every profile that finishes onboarding gets
queued for Brevo's Contacts API, so hello@duleko.com's Campaigns tool
(sent by hand from Brevo's own dashboard - no code involved there) has
someone real to send to.

  profiles  --trigger-->  marketing_contact_syncs (outbox)
                                   |
                   pg_cron (1/min) | pg_net
                                   v
               edge function `sync-brevo-contacts`
                                   |
                         Brevo Contacts API

Deliberately its own outbox rather than piggybacking on
notification_deliveries: this is a contact-list sync, not a message
with a subject/body, and a stuck or failing Brevo call should never be
able to block a real work-request email from going out.
```
</details>

### 3500 :: Staff roles, profile verification, suspension

`20260101003500_staff_roles_and_verification.sql`

- **New tables:** `staff_roles`, `profile_verifications`, `profile_suspensions`
- **New columns:** `reports.resolved_by`, `reports.resolved_at`
- **New functions:** `current_staff_role`, `is_staff`, `is_admin_or_above`, `is_technical_admin`, `suspend_profile`, `unsuspend_profile`, `notify_on_verification`
- **Replaced functions:** `search_workers`
- **Triggers:** `trg_notify_on_verification on profile_verifications`
- **Policies written:** 9

<details><summary>What the file says about itself</summary>

```text
Three new small tables, kept separate from `profiles` on purpose:
  staff_roles           - who is moderator/admin/technical_admin
  profile_verifications  - who has the verified badge, and who granted it
  profile_suspensions    - who is currently suspended, and by whom
Keeping these off the profiles row means a person can never grant
themselves a badge or a role through the ordinary "update my own
profile" path - the existing profiles_update_own policy still only
lets someone touch their own name/bio/location/etc, never these.

Role tiers (checked with public.is_staff() / is_admin_or_above() /
is_technical_admin(), same SECURITY DEFINER pattern as current_profile_id()):
  moderator         - verify/unverify any profile, read + resolve reports
  admin             - all of the above, plus suspend/unsuspend a user
  technical_admin   - all of the above, plus grant/revoke staff roles
```
</details>

### 3600 :: "Get verified" broadcast

`20260101003600_verify_reminder_broadcast.sql`

- Data or text only, no schema change

<details><summary>What the file says about itself</summary>

```text
A new notification kind for staff-initiated broadcasts about profile
verification, plus a one-time send: every current profile except the
three staff members gets the notification (and, since email defaults
on in notification_prefs, a matching email via the existing delivery
pipeline - see 2500_notification_delivery.sql's trigger, which fires
on insert into public.notifications same as any other kind).
```
</details>

### 3700 :: Welcome + verification merged, two-founder welcome

`20260101003700_welcome_verification_merge.sql`

- **New tables:** `welcome_senders`
- **Replaced functions:** `can_chat_with`, `deliver_welcome`

<details><summary>What the file says about itself</summary>

```text
Two changes to what happens the instant a new profile is created:

  1. The one 'welcome' notification (and its one email) now also
     introduces the verified badge, instead of that being a second,
     separate email.

  2. Both Sunil (founder) and Sanjay (co-founder, tech) send their own
     personal chat message - English only - to every new signup, not
     just the single is_official account as before. welcome_senders
     replaces is_official as the source of truth for "who auto-
     messages a new signup"; is_official itself is left untouched,
     in case anything else ever wants it.
```
</details>

### 4000 :: Location sharing - ask once, remember the answer

`20260101004000_location_consent.sql`

- **New columns:** `profiles.location_consent`

<details><summary>What the file says about itself</summary>

```text
Previously: a manual "Share location" button on Profile, asked with
Duleko's own explanation dialog every time someone hadn't shared yet.
Now: the explanation is shown once, ever, the moment a profile first
exists with no decision on file. Whatever they choose is recorded
here - 'granted' silently re-shares a fresh location on every future
login (no dialog, no button), 'declined' means never ask again.

The browser's own native permission prompt is a separate, one-time
thing it handles itself - nothing server-side can affect that, and
this column only ever gates whether the app *attempts* to read a
location, not whether the browser allows it.
```
</details>

### 4100 :: A generic staff-broadcast notification kind

`20260101004100_announcement_kind.sql`

- Data or text only, no schema change

<details><summary>What the file says about itself</summary>

```text
Distinct from 'verify_reminder' (that one is specifically about the
verified badge) - this one is for feature announcements and other
general broadcasts to everyone, present and future.
```
</details>

### 4200 :: Sanjay welcome chat copy

`20260101004200_sanjay_welcome_message.sql`

- Data or text only, no schema change

<details><summary>What the file says about itself</summary>

```text
Updates the automated signup message sent from Sanjay's account.
English only, same {first_name} placeholder as before.
```
</details>

### 4300 :: "Who can call me" + no phone numbers in chat

`20260101004300_call_permission_and_phone_guard.sql`

- **New columns:** `profiles.call_permission`
- **New functions:** `can_call`, `text_has_phone_number`, `messages_block_phone_numbers`
- **Triggers:** `messages_block_phone_numbers on messages`
- **Policies written:** 1

<details><summary>What the file says about itself</summary>

```text
1. profiles.call_permission decides who may see a person's phone
   number (and so who gets a working Call button):
     everyone       - any signed-in user
     accepted_work  - only after a work request between the two was
                      accepted / confirmed / completed   (default)
     friends        - accepted friends only
     nobody         - no one
   The owner always sees their own number.
2. Chat stays open to everybody, but a message that contains a phone
   number is rejected, so numbers are not shared around the call rule.
```
</details>

### 4400 :: Friends can always call and chat

`20260101004400_friends_always_can_call.sql`

- **Replaced functions:** `can_call`

<details><summary>What the file says about itself</summary>

```text
Accepted friends are exempt from the "who can call me" setting - even
'nobody' - so no rule applies between friends. Chat is already open to
every signed-in user. The 'friends' option is now redundant, so anyone
who had it moves to 'accepted_work' (friends still get through).
```
</details>

### 4400 :: Sanjay welcome chat copy, polished

`20260101004400_sanjay_welcome_message_polish.sql`

- Data or text only, no schema change

<details><summary>What the file says about itself</summary>

```text
Tidier wording and signature for the automated signup message sent
from Sanjay's account. Same {first_name} placeholder. The phone number
now appears once, in the body, not repeated under the signature.
```
</details>

### 4500 :: Sanjay welcome chat copy, trimmed

`20260101004500_sanjay_welcome_message_trim.sql`

- Data or text only, no schema change

<details><summary>What the file says about itself</summary>

```text
Drops the "I hold myself to one standard..." paragraph from the
automated signup message sent from Sanjay's account. Everything else
is unchanged from 4400. Same {first_name} placeholder.
```
</details>

### 4600 :: "Use Duleko on the website" note

`20260101004600_website_playstore_announcement.sql`

- Data or text only, no schema change

<details><summary>What the file says about itself</summary>

```text
One-time send: every profile except staff gets a short, plain note
(in-app alert + matching email via the 2500 trigger for everyone with
email on). Kind stays 'announcement' only because that is the one kind
whose https:// link is tappable in the Alerts tab.
```
</details>

### 4700 :: "Use Duleko on the website" chat from founders

`20260101004700_website_playstore_chat.sql`

- Data or text only, no schema change

<details><summary>What the file says about itself</summary>

```text
One-time send: Sunil and Sanjay (every row in welcome_senders) each
send the same short chat message to every non-staff profile. English
only, like the welcome chats. trg_messages_notify fires as usual, so
people get the unread badge (and the usual throttled chat email).
```
</details>

### 4800 :: "Complete your profile on the website" note

`20260101004800_complete_profile_note.sql`

- Data or text only, no schema change

<details><summary>What the file says about itself</summary>

```text
One-time send: every profile except staff gets a short note (in-app
alert + matching email via the 2500 trigger for everyone with email
on). Kind is 'announcement' so the https:// link is tappable.
```
</details>

### 4900 :: Duleko Membership ID number

`20260101004900_membership_id.sql`

- **New columns:** `profiles.member_no`
- **New functions:** `new_member_no`, `assign_member_no`, `guard_member_no`
- **Triggers:** `trg_profiles_member_no on profiles`, `trg_profiles_member_no_guard on profiles`

<details><summary>What the file says about itself</summary>

```text
NOTE: the format below was replaced by DLK-26AA0001 in 5100, which also
renumbers everyone. This file is kept exactly as it was run.

Every member gets one permanent, unique membership number, shown on
their profile and printed on their Professional ID card:

    DLK-2026-00042
     |    |     '--- running number, in the order people joined
     |    '--------- the year they joined (Nepal time)
     '-------------- Duleko

The running number never restarts, so it alone is already unique; the
year is there to read, not to tell two members apart. The number is
not a secret and nothing looks anyone up by it - shared links keep
using the opaque public_slug (3000) - so counting up in join order
gives away nothing "member since" on the same profile doesn't.

Safe to run more than once.
```
</details>

### 5000 :: Duleko notice board

`20260101005000_notice_board.sql`

- **New tables:** `notices`
- **New columns:** `notifications.notice_id`, `notification_deliveries.image_url`, `notification_deliveries.link_path`
- **New functions:** `fan_out_notice`, `decorate_notice_delivery`
- **Triggers:** `trg_notices_fan_out on notices`, `trg_notification_deliveries_notice on notification_deliveries`
- **Policies written:** 3

<details><summary>What the file says about itself</summary>

```text
Staff (Sanjay, Sunil, Dipendra - see 3500) publish a notice: a title,
and text, a JPEG/PNG image, or both. Publishing it

  notices --trigger--> one 'notice' alert per member (Alerts tab)
                             |
                             '--> 2500 outbox --> email, carrying the
                                  image and a link to the notice

and the board itself (/notices) is readable by everyone, guests too.
Safe to run more than once.
```
</details>

### 5100 :: Membership ID as DLK-26-00001, admins first

`20260101005100_membership_id_format.sql`

- **New tables:** `member_number_counters`
- **Replaced functions:** `new_member_no`
- **Triggers:** `trg_profiles_member_no_guard on profiles`

<details><summary>What the file says about itself</summary>

```text
4900 gave every member a DLK-2026-00001-style number in plain join
order. This file replaces that, before any card was handed out:

    DLK-26-00001
        |   '--- counting up in the order people sign up
        '------- the year they signed up (Nepal time); each year
                 starts again at 00001

99,999 members a year at this length; past that the number just
grows a digit (DLK-26-100000), so it never runs out. The two-digit
year only repeats in 2126.

It also removes the test accounts made while building Duleko, then
renumbers everyone: the three admins first - Sanjay DLK-26-00001,
Sunil DLK-26-00002, Dipendra DLK-26-00003 - then everyone else in
the order they first signed in.

Safe to run more than once: a number already in this format is never
changed again.
```
</details>

### 5200 :: Stop emailing when the day's email limit is used

`20260101005200_email_daily_limit.sql`

- **New functions:** `apply_email_daily_limit`
- **Triggers:** `trg_notification_deliveries_email_limit on notification_deliveries`

<details><summary>What the file says about itself</summary>

```text
Brevo's free plan sends 300 emails a day, counted from 00:00 UTC
(5:45 am in Nepal). Every in-app alert is created no matter what; only
its email copy is held back once the day's allowance is spent:

  notifications --2500--> notification_deliveries (email)
                                 |
                                 '-- today's emails >= email_daily_limit?
                                       yes -> status 'skipped', never sent

The limit lives in app_settings, editable from the table editor with
no deploy. It starts at 280, not 300: sign-up and password-reset codes
may go out through the same Brevo account, and they must never be the
ones that miss out. Raise it to match a paid plan, or delete the row to
turn the limit off.

send-notifications also treats Brevo's own "not enough credits" (402)
the same way, in case the count here and Brevo's ever disagree.

Safe to run more than once.
```
</details>

### 5300 :: Phone alerts for the Android app (no Firebase)

`20260101005300_phone_alerts.sql`

- **New tables:** `alert_devices`
- **New functions:** `alert_key_hash`, `register_alert_device`, `unregister_alert_device`, `unread_badge_count`, `device_alerts`

<details><summary>What the file says about itself</summary>

```text
New chat messages, work requests, friend requests and notices show in
the phone's notification bar with the app closed, and the launcher icon
shows the unread total. Without a push service the phone asks instead
of being told: the app's background job (PhoneAlertsWorker.java) calls
device_alerts() every 15 minutes - Android's shortest interval - and a
few minutes after the app is left:

  app signs in --register_alert_device(key)--> alert_devices
  background job --device_alerts(key)--> unread alerts since last ask
                                          + the unread total

The job has no sign-in session (the app's own would expire or clash),
so each phone gets its own random key, made on the phone and handed
over while signed in. Only its hash is stored; it can read nothing but
that member's unread alert titles. Safe to run more than once.
```
</details>

### 5400 :: Auto Rickshaw under Personal & Everyday Services

`20260101005400_auto_rickshaw_personal.sql`

- Data or text only, no schema change

<details><summary>What the file says about itself</summary>

```text
Migration 3200 put it under Trades & Local Services; the team wants it
with the everyday services (tracker item #40). Placed right after
Delivery (350). Nothing else changes: the skill keeps its id, so every
profile that already lists it is untouched. Safe to run more than once.
```
</details>

### 5500 :: "Update Duleko from the Play Store" note

`20260101005500_playstore_update_announcement.sql`

- Data or text only, no schema change

<details><summary>What the file says about itself</summary>

```text
One-time send from Sanjay to every other profile, Sunil and Dipendra
included: an in-app alert, the matching email via the 2500 trigger for
everyone with email on, and a phone alert on 1.2+ installs (5300).

Kind is 'announcement', not a notice-board 'notice': most people are
still on the 1.0 app, which opens a tapped alert's link only for
'announcement' - exactly the people who need to reach the Play Store.
The text is signed "Tech Lead, Duleko", and actor_name/related_profile_id
point at Sanjay; the email still comes from the usual Duleko address.

Safe to run more than once: anyone who already has it is skipped.
```
</details>

### 5600 :: Payment details, Duleko's accounts, monthly fees

`20260101005600_payment_details_and_fees.sql`

- **New tables:** `payment_methods`, `bs_months`, `fee_charges`, `fee_payments`
- **New functions:** `can_see_payment_methods`, `can_edit_payment_methods`, `payment_methods_before_write`, `payment_methods_after_delete`, `can_write_payment_file`, `nepal_today`, `bs_period_of`, `fee_due_on`, `fee_start_date`, `fee_welcome_jobs`, `duleko_fee_for`, `fee_rules`, `charge_fee_on_completion`, `freeze_agreed_price`, `fee_summary_for`, `fee_account`, `fee_overview`, `bank_name_of`, `fee_payments_before_write`, `block_accept_when_fees_overdue`, `notify_on_fee_payment`
- **Triggers:** `trg_payment_methods_before_write on payment_methods`, `trg_payment_methods_after_delete on payment_methods`, `trg_engagements_charge_fee on work_engagements`, `trg_engagements_freeze_price on work_engagements`, `trg_fee_payments_before_write on fee_payments`, `trg_engagements_fee_block on work_engagements`, `trg_fee_payments_notify on fee_payments`
- **Policies written:** 10

<details><summary>What the file says about itself</summary>

```text
Duleko still never moves money. This adds three things, the same way
FLITO does them:

1. payment_methods: how a member takes payment - a bank account (one of
   Nepal's commercial banks, or another bank typed in) with its number,
   its payment QR, or both; or an eSewa / Khalti wallet with its number
   and optional QR. Up to five, one primary. A row with no profile_id is
   one of Duleko's own official accounts, which only admins manage.
   Who sees a member's accounts: the other side of an accepted,
   confirmed or completed job with them, and anyone who may see their
   phone number (public.can_call - their "Who can call me" choice, and
   friends always).

2. fee_charges: Duleko's fee on each completed job, paid by the worker,
   on the agreed price:
     5% of the first Rs 5,000, 4% of Rs 5,000-20,000, 3% above
   (Rs 1,000 -> Rs 50, Rs 10,000 -> Rs 450, Rs 50,000 -> Rs 1,750; the
   fee never falls as the price rises). Only jobs requested on or after
   the 'fee_start_date' setting (1 Mangsir 2083) carry a fee, and each
   worker's first 'fee_welcome_jobs' (5) of those are free.

3. fee_payments: jobs are billed by Nepali month; a month's fees are due
   by the 15th of the next. The worker pays into one of Duleko's
   accounts and records it here; an admin confirms it (or says it never
   arrived). Confirmed payments pay off the oldest month first. A worker
   with fees past due can't accept new work requests until they pay or
   record a payment; jobs already accepted carry on.

Safe to run more than once.
```
</details>

### 5700 :: Development banks in payment details

`20260101005700_development_banks.sql`

- **Replaced functions:** `bank_name_of`

<details><summary>What the file says about itself</summary>

```text
5600 listed Nepal's 20 commercial banks; anything else was typed in as
"other". This adds the 16 development ("B" class) banks Nepal Rastra
Bank lists as operating in 2026, each with its own logo in the app
(src/lib/banks.ts has the same codes). Karnali Development Bank, under
NRB resolution, stays an "other" bank. Run after 5600. Safe to run more
than once.
```
</details>

### 5800 :: Job board - "Need work done? Post a job"

`20260101005800_job_board.sql`

- **New tables:** `job_posts`, `job_offers`
- **New columns:** `notifications.job_post_id`
- **New functions:** `is_profile_suspended`, `job_posts_before_insert`, `sync_job_offer_count`, `job_budget_text`, `fan_out_job_post`, `decorate_job_delivery`, `make_job_offer`, `withdraw_job_offer`, `decline_other_job_offers`, `choose_job_offer`, `close_job_post`, `sync_job_post_from_engagement`
- **Triggers:** `trg_job_posts_touch on job_posts`, `trg_job_posts_before_insert on job_posts`, `trg_job_offers_touch on job_offers`, `trg_job_offers_count on job_offers`, `trg_job_posts_fan_out on job_posts`, `trg_notification_deliveries_job on notification_deliveries`, `trg_engagements_job_post on work_engagements`
- **Policies written:** 3

<details><summary>What the file says about itself</summary>

```text
Until now work only started one way: a hirer found a worker and sent
them a request. This adds the other way round:

  job_posts   a member posts what they need done - the skill, a title,
              where (district + place), the day, an optional budget.
              Open posts are public, guests included (Home's "Recent
              work requests" and /jobs).
     |
     '--> up to 30 available workers with that skill in that district
          get a 'job_post' alert (and its email, through the 2500 outbox)

  job_offers  a worker answers with their price and a note - one offer
              per worker per post, which they can change or withdraw
              while the post is open. The poster gets a 'job_offer' alert.

  choose      the poster picks one offer. That becomes an ordinary work
              request (work_engagements, status 'pending') to that worker
              at the offered price, so everything after - accept, confirm,
              phone numbers, the fee, reviews - is the existing flow,
              unchanged. The post is marked assigned; every other offer
              is declined and its worker told ('job_closed').

If the chosen worker then declines the request (or cancels it), the post
opens again for new offers. If the poster cancels it, the post closes.

Every write except creating a post goes through the functions below,
so job_offers has no insert/update policies at all.
Run after 5600 (it uses nepal_today() and fee_summary_for()).
Safe to run more than once.
```
</details>

### 5900 :: The map, and keeping exact locations private

`20260101005900_map_and_private_location.sql`

- **New tables:** `profile_locations`
- **New columns:** `job_posts.lat`, `job_posts.lng`
- **New functions:** `snap_coord`, `profiles_keep_location_private`, `sync_location_shared_at`, `public_point`, `km_between`, `map_people`, `job_posts_snap_point`
- **Replaced functions:** `search_workers`
- **Triggers:** `trg_profiles_location_private on profiles`, `trg_profile_locations_shared_at on profile_locations`, `trg_job_posts_snap_point on job_posts`
- **Policies written:** 1

<details><summary>What the file says about itself</summary>

```text
Members agreed to share their location on the promise that others see
"roughly how far away you are" and that a precise location "will not be
publicly displayed unless you choose to share it". Until now the exact
point sat on profiles.lat/lng, which anyone (guests too) could read.

  profile_locations   the exact point, readable and writable only by
                      its owner. show_exact is the member's own choice
                      ("Show my exact spot on the map"), off by default.

  profiles.lat/lng    no longer hold anything: a trigger moves whatever
                      an older app writes there into profile_locations
                      and blanks the columns, so the leak closes the
                      moment this runs, even before the new app ships.

  map_people()        workers on the map within a box: their point
                      snapped to a ~300 m grid unless they chose exact.
  search_workers()    distances now come from the same snapped point.
  job_posts.lat/lng   a post's map pin, stored already snapped.

Run after 5800 (it uses is_profile_suspended()). Safe to run more than once.
```
</details>

### 6000 :: Create an account with a phone number and a PIN

`20260101006000_phone_pin_sign_in.sql`

- **New functions:** `phone_account_exists`, `send_sms_hook`

<details><summary>What the file says about itself</summary>

```text
New members can join and sign in with a Nepali mobile number and a
6-digit PIN instead of an email. Supabase Auth's own phone provider does
the work (signUp / signInWithPassword with `phone`), with "Enable phone
confirmations" OFF: no SMS code is sent, the account works right away.
Email + password and Google sign-in carry on unchanged.

  phone_account_exists()  sign-up asks this first, so a number that is
                          already on an account (a phone sign-in, or the
                          contact number of an email/Google account)
                          gets "sign in instead", not a half-made account
                          that then fails at the phone step of
                          onboarding (profile_contacts_phone_unique).

  send_sms_hook()         Supabase's dashboard only lets the Phone
                          provider be switched on once an SMS provider is
                          set up, unless the "Send SMS" auth hook is on.
                          This hook sends nothing and says so. With phone
                          confirmations off nothing ever calls it; it is
                          also where SMS codes (Sparrow SMS) go later.

Dashboard steps, in this order, after running this file:
  1. Authentication > Auth Hooks > Add hook > "Send SMS hook",
     type Postgres, schema public, function send_sms_hook.
  2. Authentication > Sign In / Providers > Phone: Enable Phone provider,
     turn OFF "Enable phone confirmations", save.

The PIN is the account's Supabase password, wrapped as 'Duleko-PIN-'
followed by the 6 digits (src/lib/phone-auth.ts), so it meets any
password-strength rule set for email accounts. There is no SMS, so a
forgotten PIN is reset by staff, here in the SQL editor:

  update auth.users
     set encrypted_password = extensions.crypt('Duleko-PIN-' || '<new 6 digits>', extensions.gen_salt('bf'))
   where phone = '977<10-digit number>';

Safe to run more than once.
```
</details>

### 6100 :: Map privacy - areas, not positions

`20260101006100_map_privacy.sql`

- **New tables:** `job_post_places`
- **New columns:** `profile_locations.is_shop`
- **New functions:** `area_coord`, `wide_area_coord`, `map_area_counts`, `job_posts_keep_place_private`, `engagement_places`
- **Replaced functions:** `profiles_keep_location_private`, `public_point`, `map_people`, `search_workers`, `choose_job_offer`
- **Triggers:** `trg_job_posts_place_private on job_posts`
- **Policies written:** 1

<details><summary>What the file says about itself</summary>

```text
5900 hid exact points but still left a lot findable: anyone with the
public key could list every worker's name, photo and ~300 m square, a
300 m square in a village is close to a house, the point was the phone's
GPS at its last login (so it followed people), and "Show my exact spot"
put live GPS on the open internet. This changes all of that:

  1. Signed in to see people. map_people() answers members only. Guests
     get map_area_counts(): how many people are in each ~5 km square,
     named after the place most of them are in - no names, no pins.
     The search list stays public, but distances there are for members.

  2. A work area, picked once. profile_locations now holds a place the
     person chose on a map (the app stops re-sharing GPS on every
     login), so the 60-day "it's old, hide it" rule goes too.

  3. Coarser: public pins sit in the middle of a ~1 km square
     (area_coord), and distances are whole kilometres.

  4. Exact only for a shop or workshop (profile_locations.is_shop), a
     business place the owner pinned on purpose. Otherwise the other
     side of an accepted job can open your saved place while the job
     is active (engagement_places()).

  5. A job post's exact place is private. The "Place" text and the
     exact pin move to job_post_places (the poster only); the post
     shows its municipality and district, and a ~1 km pin. The chosen
     worker gets the place on their work request, as before, and the
     pin through engagement_places() while the request is live.

Run after 5900. Safe to run more than once.
```
</details>

### 6200 :: Name each guest map area after one real place

`20260101006200_map_area_names.sql`

- **Replaced functions:** `map_area_counts`

<details><summary>What the file says about itself</summary>

```text
map_area_counts (6100) named an area by its most common district and,
separately, its most common municipality. Where people from two places
share a ~5 km square the two could come from different people: the
square at Butwal came out as "Butwal Sub-Metropolitan City" in
Kapilvastu, and its "See the list" opened Kapilvastu's list.

Now the name is the most common district + municipality pair, as people
actually gave it. On a tie, a pair with a municipality wins (it makes a
better name), then alphabetical, so the same square always gets the
same name. Counts and squares are unchanged.

Run after 6100. Safe to run more than once.
```
</details>

### 6300 :: ID checks (KYC) before the verified badge

`20260101006300_kyc_verification.sql`

- **New tables:** `kyc_submissions`, `kyc_documents`
- **New functions:** `kyc_reason_text`, `decorate_kyc_delivery`, `submit_kyc`, `review_kyc`, `unverify_on_name_change`
- **Replaced functions:** `notify_on_verification`, `deliver_welcome`
- **Triggers:** `trg_notification_deliveries_kyc on notification_deliveries`, `trg_profiles_unverify_on_name on profiles`
- **Policies written:** 3

<details><summary>What the file says about itself</summary>

```text
Until now any staff member could hand out the verified badge from a
profile's menu. From here on the badge means "Duleko has seen this
person's ID": a member sends a photo of at least one of

  citizenship certificate   national ID card
  driving licence           passport

(one is required; once one is in, the rest are optional), and staff
(all three tiers) check it in the ID checks queue (/staff/verify).
Approving gives the badge; rejecting tells the member why.

  kyc_submissions - one row per attempt: pending, approved or rejected
  kyc_documents   - the documents in an attempt, one row per kind
  storage 'kyc'   - the photos. PRIVATE: no public URL. The owner and
                    staff read them through short-lived signed URLs.

Staff never need an ID check: their staff badge already says they
speak for Duleko, so submit_kyc turns them away.

profile_verifications can no longer be written from the app. Staff
may still remove a badge (delete), but the only way to add one is
review_kyc() approving an ID. The 12 badges given by hand before this
migration stay as they are.

Changing your name after you're verified removes the badge: the badge
vouches for the name on the ID, not whatever the profile says later.
```
</details>

### 6400 :: Every badge by ID check; welcome by alert only

`20260101006400_badges_by_id_and_welcome_alert.sql`

- **New functions:** `decorate_profile_delivery`
- **Replaced functions:** `deliver_welcome`
- **Triggers:** `trg_notification_deliveries_profile on notification_deliveries`

<details><summary>What the file says about itself</summary>

```text
Run after 6300 (this replaces its deliver_welcome).

1. The verified badges given by hand before ID checks (6300) are
   removed, so every badge from now on stands for an ID that staff
   have seen. The three staff keep theirs: the staff badge comes from
   staff_roles, which this doesn't touch (and none of them has a row in
   profile_verifications - the guard below makes sure of that anyway).

2. A new member no longer gets welcome chats from Sunil and Sanjay -
   only the welcome alert, and its email if they signed up with an
   email address. The alert now covers all three: welcome, complete
   your profile, get verified.
   welcome_senders stays as it is: it is also what lets members chat
   with Sunil and Sanjay (can_chat_with, 3700) and reply to them. The
   welcome chats people already have are left in their inboxes.

3. The welcome email's button, and the "you're verified" email's,
   open your profile, where both the finish-your-profile steps and
   Get verified are.
```
</details>

### 6500 :: "Nearest" that never filters anyone out

`20260101006500_nearest_without_filter.sql`

- **Replaced functions:** `search_workers`

<details><summary>What the file says about itself</summary>

```text
Run after 6100 (this replaces its search_workers).

Tapping a skill on Home now shows everyone with that skill, anywhere
in Nepal, closest first (first-release feedback, item 6). Home used to
pass the Home area as a district filter, which hid everyone else.

search_workers takes two new, optional arguments: the searcher's
district and province. They only order "nearest": people with a
distance come first by distance (signed-in members only, as in 6100),
then everyone else from the same district, then the same province,
then the rest. A guest has no distances, so a guest gets just the
district/province order - nothing about anyone's square is given away.

The old 12-argument version is dropped first: two versions side by
side would make every call ambiguous. Old app builds keep working -
they simply don't send the two new arguments.
```
</details>

### 6600 :: A verified name and age stay as the ID says

`20260101006600_lock_verified_id.sql`

- **New functions:** `lock_verified_identity`
- **Triggers:** `trg_profiles_lock_verified_identity on profiles`

<details><summary>What the file says about itself</summary>

```text
Run after 6300 (this replaces its name-change trigger).

First-release feedback, item 7: once staff have checked someone's ID,
the details it vouches for can't be edited any more.

  * Name - 6300 let a verified member change it and quietly took the
    badge away. Now the change is refused instead (NAME_LOCKED_VERIFIED).
    Spacing and capital letters still don't count, so tidying
    "ram  bahadur" to "Ram Bahadur" is fine.
  * Age  - refused too once set (AGE_LOCKED_VERIFIED). An age left
    empty may still be filled in once.

Someone who really must change them (a new name after marriage, a
typo staff missed) asks Duleko: staff remove the badge from the
profile's menu, the member edits, and sends their ID again.

Staff were never verified through profile_verifications, so their own
profiles aren't affected. Staff can already see every ID - pending,
approved or rejected - through 6300's policies; the app now shows the
approved ones too (ID checks > Recently checked, and a profile's menu).
```
</details>

### 6700 :: Two kinds of post - hiring and offering

`20260101006700_service_offer_posts.sql`

- **New columns:** `job_posts.kind`
- **New functions:** `job_offers_only_on_hiring`
- **Replaced functions:** `job_posts_before_insert`, `fan_out_job_post`
- **Triggers:** `trg_job_offers_only_on_hiring on job_offers`

<details><summary>What the file says about itself</summary>

```text
Run after 6100 (it keeps 6100's place trigger as it is).

First-release feedback, item 3: the board read as one kind of post, so
a member who wanted to advertise what they do (Sunil's video editing)
posted it as if hiring. Posts now say which they are:

  kind 'hire'   "I need someone" - as before (5800): workers nearby
                with the skill are told, and send offers with a price.
  kind 'offer'  "I offer a service" - an advert for the poster's own
                skill: what they do, where, and an optional rate.
                People who need it message or call the poster; there
                are no price offers on it and nobody is alerted.

An offer post's skill has to be one on the poster's profile, and it
stays on the board for 30 days (work_date is set to that last day, so
the board's "day not passed yet" filter takes it off by itself). The
same limits apply to both kinds: 5 open posts, 10 a day.
Every post already on the board is a 'hire' post.
```
</details>

### 6800 :: Work agreed over a phone call

`20260101006800_call_deals.sql`

- **New tables:** `contact_calls`, `call_deals`
- **New columns:** `reviews.call_deal_id`, `notifications.call_deal_id`
- **New functions:** `post_call_deal_review`, `log_call`, `call_to_ask_about`, `answer_call`, `respond_call_deal`, `auto_confirm_call_deals`, `my_call_deals_to_confirm`
- **Triggers:** `trg_call_deals_touch on call_deals`
- **Policies written:** 2
- **Cron jobs:** `confirm-call-deals`

<details><summary>What the file says about itself</summary>

```text
Run after 6400 (it adds an alert kind to 6300's list) and 5600.

First-release feedback, item 4. Many people would rather just call
than send a work request. Duleko keeps both ways open, and now also
learns what happens after a call:

  contact_calls  one row per tap on Call (a profile's Call button).
                 It measures interest, not work done. Only someone
                 who may call that person (can_call, 4400) can log one.
     |
     '--> back in the app, the caller is asked about their newest
          call: "Did you have a deal with <name>?"
            deal        -> a call_deals row (below)
            discussing  -> asked again in 2 days
            no          -> done
          (A return within a few seconds - a mis-tap - is 'short'
          and never asked about.)

  call_deals     a deal the caller reported: who, which skill, the
                 agreed amount (optional, at most Rs 5,00,000 so one
                 silly number can't skew the totals) and the day. The
                 worker is asked to confirm it; if they don't answer in
                 7 days it counts anyway. If they say it didn't happen,
                 it's 'disputed' and doesn't count. Staff can remove one
                 ('removed').

  reviews        a deal's rating and comment wait on the deal, and are
                 posted as an ordinary review (call_deal_id instead of
                 engagement_id) once it counts - so nobody can rate a
                 stranger just by tapping Call.

No Duleko fee is ever charged on a call deal: fees stay on work done
through Duleko's own requests (5600), which this doesn't touch.
```
</details>

### 6900 :: Activity numbers - for staff, and the website

`20260101006900_activity_stats.sql`

- **New functions:** `activity_numbers`, `activity_stats`, `round_down_nicely`, `public_activity_stats`, `set_public_stats`, `recent_call_deals`, `remove_call_deal`

<details><summary>What the file says about itself</summary>

```text
Run after 6800.

First-release feedback, item 4 (part 2). One set of numbers, two
audiences:

  activity_stats()         staff: exact numbers, all-time and for the
                           last 30 days.
  public_activity_stats()  anyone (the website): the same numbers,
                           rounded down ("120+"), and only while an
                           admin has switched them on - they start off,
                           so small early numbers aren't on show.
  set_public_stats(bool)   admins: the switch (app_settings key
                           'public_stats_visible').
  remove_call_deal(uuid)   staff: take a made-up deal out of every count
                           (and its review with it).

What counts:
  calls          taps on Call, minus mis-taps (6800)
  accepted       work requests accepted (accepted, confirmed or completed)
  completed      jobs done: completed requests + call deals that count
  reviews        reviews written
  repeat         people who got work done 2+ times through Duleko
  active         members who opened the app in the last 30 days
                 (presence, 2300) - the same in both columns
  deals_npr      the money in those jobs: agreed prices of completed
                 requests + call deal amounts (each capped at
                 Rs 5,00,000 in 6800, so one silly number can't skew it)

A call deal counts once the worker confirms it, or 7 days on if they
don't answer (auto_confirm_call_deals, 6800); disputed or removed
deals never count.
```
</details>

### 7000 :: Nepali alert text, same standard as the app

`20260101007000_nepali_alert_text.sql`

- **Replaced functions:** `notify_on_engagement`, `notify_on_review`, `notify_on_friendship`, `job_budget_text`, `make_job_offer`, `decline_other_job_offers`, `notify_on_verification`, `kyc_reason_text`, `submit_kyc`, `deliver_welcome`, `fan_out_job_post`

<details><summary>What the file says about itself</summary>

```text
Run after 6900.

The app's string tables (src/lib/i18n*.ts) were cleaned up on
2026-10-20; the alerts the database writes were not. This re-creates
every function whose title_ne / body_ne needed fixing, each copied from
its latest version with only the Nepali changed. The English, the logic
and the grants stay as they are (create or replace keeps the grants and
the triggers already pointing at these functions).

What changes:
  - postpositions join the name: "रामले", not "राम ले"
  - साथी (not मित्र), "का लागि" (not "को लागि")
  - wording matches the app: "कामको अनुरोध पठाउनुभयो", "अनुरोध
    स्वीकार / अस्वीकार गरियो", "मिति बुक गर्न पक्का गर्नुहोस्",
    "साथी अनुरोध पठाउनुभयो", "नामछेउ प्रमाणित ब्याज"
  - no comma before वा
  - the rating and the job budget show in Nepali digits

Unchanged (already fine): notify_on_message, fan_out_notice,
notify_on_fee_payment, review_kyc, answer_call.
Alerts already sent keep their old text.
```
</details>

### 7100 :: District names in Nepali alerts

`20260101007100_district_names_in_alerts.sql`

- **New functions:** `district_label`
- **Replaced functions:** `fan_out_job_post`

<details><summary>What the file says about itself</summary>

```text
Run after 7000 (this replaces its fan_out_job_post).

Districts are stored by their English name (the picker in
src/lib/nepal.ts), so the Nepali "new work near you" alert read
"Kathmanduमा". district_label() is the SQL twin of districtLabel() in
nepal.ts: a known district gives its Nepali name, anything else (a
typed-in or old value) comes back as it is. The 77 names below are
copied from nepal.ts - keep the two lists the same.

Only the Nepali body changes; the English alert and who gets it stay
the same. Alerts already sent keep their old text.
```
</details>

### 7200 :: Staff manage service posts, with a reason

`20260101007200_staff_manage_service_posts.sql`

- **New tables:** `job_post_moderation`
- **New functions:** `decorate_moderation_delivery`, `moderation_reason`, `staff_lock_service_post`, `job_post_snapshot`, `record_post_moderation`, `staff_edit_job_post`, `staff_close_job_post`, `staff_delete_job_post`
- **Triggers:** `trg_notification_deliveries_moderation on notification_deliveries`
- **Policies written:** 1

<details><summary>What the file says about itself</summary>

```text
Run after 7100 (and 6800, whose notification kinds this extends).

Staff - all three tiers, the same is_staff() the ID checks use - can
now act on any member's service post (kind 'offer', 6700):

  staff_edit_job_post()    fix its title, details or rate
  staff_close_job_post()   take it off the board; the poster still
                           sees it, closed, under My posts
  staff_delete_job_post()  delete it for good

Each one needs a reason (5-500 characters). The poster gets a
'post_moderated' alert carrying that reason - in the app, on their
phone and by email, like every other alert - and every action is kept
in job_post_moderation, which only staff can read. Hiring posts are
left alone: they carry workers' price offers and work requests.
Posters still can't edit their own posts; that hasn't changed.
```
</details>

### 7300 :: Staff manage hiring posts too

`20260101007300_staff_manage_hiring_posts.sql`

- **New functions:** `staff_lock_post`
- **Replaced functions:** `record_post_moderation`, `staff_edit_job_post`, `staff_close_job_post`, `staff_delete_job_post`

<details><summary>What the file says about itself</summary>

```text
Run after 7200 (this replaces its three staff actions and its alert).

7200 let staff edit, take down or delete service posts only. Hiring
posts ("I need someone") now get the same three actions, same reason,
same alert to the poster and the same job_post_moderation record. What
a hiring post adds is the workers who sent it a price offer:

  take down   their waiting offers are declined and they get the usual
              "Job closed" alert - what close_job_post() does (5800)
  delete      the same, except the alert can't link to the post
              (job_post_id cascades on delete), so it says why instead
  edit        offers stay as they are; workers see the new text

A post already given to a worker (status 'assigned') can still be
deleted; the work request made from it carries on by itself.
```
</details>

### 7400 :: Finish staff post moderation (repair)

`20260101007400_finish_staff_post_moderation.sql`

- **Replaced functions:** `decorate_moderation_delivery`, `moderation_reason`, `job_post_snapshot`, `staff_lock_post`, `record_post_moderation`, `staff_edit_job_post`, `staff_close_job_post`, `staff_delete_job_post`
- **Triggers:** `trg_notification_deliveries_moderation on notification_deliveries`
- **Policies written:** 1

<details><summary>What the file says about itself</summary>

```text
Run after 7300. Safe to run more than once, and whatever state 7200
was left in.

7200 stopped partway on the live database: job_post_moderation was
made, but moderation_reason() and the rest after it never were, so
every staff action on a post failed with "function
public.moderation_reason(text) does not exist". This puts back all of
7200 that 7300 still needs, then 7300 itself, ending in the same place
as a clean 7200 + 7300.

The one difference: the notification kinds check is added NOT VALID,
so it holds for every new alert without re-checking old rows - an old
alert with an unexpected kind can't stop this script again.
```
</details>

### 7500 :: Activity details - what's behind each number

`20260101007500_activity_details.sql`

- **New functions:** `activity_person`, `activity_list`, `activity_item`

<details><summary>What the file says about itself</summary>

```text
Run after 7400.

/staff/activity shows counts (6900). Staff asked to tap any of them and
see the records underneath, and to tap any record for its full page:

  activity_list(kind, since)   staff: the rows behind one number, newest
                               first, counted exactly as
                               activity_numbers() counts them.
                               kind = calls | accepted | completed |
                               reviews | repeat | active | deals_npr
  activity_item(type, id)      staff: one call, work request, call deal
                               or review, with everything about it.

People come back as {id, name, photo, member_no} - no phone numbers.
```
</details>

### 7600 :: Veterinary (vet doctor) as a professional skill

`20260101007600_veterinary_skill.sql`

- Data or text only, no schema change

<details><summary>What the file says about itself</summary>

```text
Animal doctors are asked for separately from 'health' (people), so
they get their own entry under Professional & Skilled Services, right
after Health / Medical (210). Safe to run more than once.
```
</details>

### 7700 :: The hirer confirms that a job is done

`20260101007700_hirer_confirms_job_done.sql`

- **New columns:** `work_engagements.done_reported_at`
- **New functions:** `auto_complete_reported_jobs`
- **Replaced functions:** `guard_engagement_transition`, `notify_on_engagement`
- **Cron jobs:** `complete-reported-jobs`

<details><summary>What the file says about itself</summary>

```text
Until now either side could close a confirmed job on their own. From
here a worker's "Mark as done" only REPORTS it: the job stays
confirmed, done_reported_at is stamped, and the hirer is asked "Is the
work finished?" (a pop-up in the app). Their answer:

  Yes, it's done  -> completed, as before (fee, reviews, alerts)
  Not yet         -> the report is cleared and the worker is told

A hirer who never answers doesn't hold the worker up: three days after
the report the job completes by itself (pg_cron, hourly). A hirer can
still mark a job done directly - there's nobody to ask.

Older Android builds still send status = 'completed' for the worker;
the guard turns that into a report, so they keep working.
```
</details>

### 7800 :: Activity: number of verified profiles

`20260101007800_activity_verified_profiles.sql`

- **Replaced functions:** `activity_numbers`, `public_activity_stats`, `activity_list`

<details><summary>What the file says about itself</summary>

```text
Run after 7500.

The staff Activity page (/staff/activity) gets one more number: how many
members have the verified badge (profile_verifications - every badge
since 6300 comes from an approved ID check). "Last 30 days" counts the
badges given in that time. Tapping it lists them (activity_list
'verified'), each with the staff member who approved the ID.

Staff only: public_activity_stats() leaves it out, so the website's
numbers don't change.
```
</details>

### 7900 :: Referral codes - one free job each

`20260101007900_referral_codes.sql`

- **New tables:** `referrals`
- **New columns:** `profiles.referral_code`
- **New functions:** `new_referral_code`, `assign_referral_code`, `guard_referral_code`, `free_jobs_for`, `apply_referral`, `my_referral`
- **Replaced functions:** `charge_fee_on_completion`, `fee_summary_for`
- **Triggers:** `trg_profiles_referral_code on profiles`, `trg_profiles_referral_code_guard on profiles`
- **Policies written:** 1

<details><summary>What the file says about itself</summary>

```text
Run after 7800.

Every member gets a short code: four letters from their name plus a
number (SANJ42). Names with fewer than four English letters - written
in Nepali, say - use DULE instead (DULE42). A new member who joins
with someone's code - typed while creating their profile, or filled
in by an invite link (duleko.com/?ref=SANJ42) - and the member who
invited them each get ONE more free job: no Duleko fee on it, on top
of the usual welcome jobs (fee_welcome_jobs, 5). The inviter earns one
for every person who joins with their code.

A code can be added up to 7 days after joining (if it was forgotten
at sign-up), only once, and never your own.

  profiles.referral_code    issued by the database, never changed
  referrals                 who joined with whose code
  free_jobs_for(worker)     welcome jobs + referral bonus
  apply_referral(code)      member: "I joined with this code"
  my_referral()             member: my code, how many joined, who invited me

The fee trigger and fee summary (5600) now count FREE jobs used
against each worker's own allowance, so a bonus earned after the
welcome jobs are used up still makes the next job free.
Safe to run more than once.
```
</details>

### 8000 :: What a price is for - per hour, per day, per km...

`20260101008000_job_price_unit.sql`

- **New columns:** `job_posts.price_unit`
- **New functions:** `job_price_unit_text`
- **Replaced functions:** `fan_out_job_post`

<details><summary>What the file says about itself</summary>

```text
Run after 7900.

A post's budget (hiring) or rate (offering) can now say what it's per:
the whole job (null - every post so far), or per hour, day, month, km,
litre, kg, piece or square foot. Still optional, like the amount. It
shows everywhere the price does: "Rs 500 / hr".

The new-post alert (fan_out_job_post, latest 7100) carries it too.
Safe to run more than once.
```
</details>

### 8100 :: 4-digit email codes and 4-digit PINs

`20260101008100_email_codes_and_4_digit_pins.sql`

- **New tables:** `auth_email_codes`, `account_pins`
- **New functions:** `phone_pin_length`, `my_pin`, `auth_user_by_email`, `phone_used_by_other`, `legacy_pin_matches`
- **Replaced functions:** `phone_account_exists`

<details><summary>What the file says about itself</summary>

```text
Creating an account now starts with an email: a 4-digit code goes out
through Brevo, and once it's typed back the person picks a password.
Forgot password uses the same code. Supabase's own email codes are at
least 6 digits, so the edge function `account-auth` makes and checks
these itself, then hands the app a one-time sign-in token.

New PINs are 4 digits. Four digits are far too few to leave open to
guessing, so they are not the Supabase password any more: the PIN is
kept here as a keyed hash (the key, PIN_PEPPER, lives only in the edge
function) and every check goes through `account-auth`, which locks the
number after 5 wrong tries (15 minutes, then 1 hour, then a day).
A phone-only account's real Supabase password becomes a long random
one that nobody knows and that changes at each sign-in.

Email and Google accounts can now add a mobile number + PIN as a
second way in (Settings). Signing in that way never touches their
email password.

Existing 6-digit PINs (6000) keep working as they are, until the person
changes their PIN in Settings, which moves them to 4 digits.

  auth_email_codes   one live code per email, with send/try limits
  account_pins       mobile number + PIN hash + lockout, per account
  phone_pin_length() 4, 6 or null: how many boxes the sign-in shows
  my_pin()           the signed-in person's PIN number and length
  phone_account_exists()  now also checks account_pins

After running this file, deploy the function and set its key:
  supabase secrets set PIN_PEPPER=<64 random hex characters>
  supabase functions deploy account-auth --no-verify-jwt
(BREVO_API_KEY and NOTIFY_EMAIL_FROM are already set for
send-notifications.) Never change PIN_PEPPER afterwards: every 4-digit
PIN would stop working.

Forgotten 4-digit PIN, reset by staff here: delete the row and give a
temporary 6-digit PIN the old way. They sign in with it and choose a
new 4-digit PIN in Settings > Change PIN.

  delete from public.account_pins where phone = '<10-digit number>';
  update auth.users
     set encrypted_password = extensions.crypt('Duleko-PIN-' || '<temp 6 digits>', extensions.gen_salt('bf'))
   where phone = '977<10-digit number>';

(For an email account that added a PIN, deleting the row is enough:
they sign in with email and add the number again.)

Safe to run more than once.
```
</details>

### 8200 :: No phone numbers or emojis in what people write

`20260101008200_no_phone_numbers_or_emojis.sql`

- **New functions:** `text_rule_violation`, `enforce_text_rules`
- **Triggers:** `profiles_text_rules on profiles`, `user_skills_text_rules on user_skills`, `job_posts_text_rules on job_posts`, `job_offers_text_rules on job_offers`, `work_engagements_text_rules on work_engagements`, `reviews_text_rules on reviews`

<details><summary>What the file says about itself</summary>

```text
Names, bios, skills, job posts, offers, work requests and reviews may
not contain a phone number or an emoji. A number belongs in the contact
details, which Duleko shares once a job is agreed - not in text anyone
can read, where it skips that step (and Duleko's fee). Emojis keep
posts plain and easy to read.

The app checks as people type (src/lib/text-rules.ts, same rules);
these triggers make sure a request sent around the app can't skip it.
They only look at a field when it changes, so an older post with a
number in it still loads and can still change its other fields.

  A phone number: 9 or more digits in a row, Latin or Nepali (०-९),
  allowing spaces, dots, dashes, slashes, brackets and + between them -
  so 98XXXXXXXX, +977-98..., 01-4228094 and "98 41 23 45 67" all count,
  while prices (Rs 15,000) and years (2024-2025) do not.
  An emoji: anything in the emoji and pictograph blocks, symbols and
  dingbats, plus the emoji variation selector and keycap mark.

The error message is the code (TEXT_HAS_PHONE / TEXT_HAS_EMOJI) and the
hint is the column, for src/lib/supabase.ts to put in words.

Not covered: chats, reports to staff, payment notes, and the contact
phone fields themselves.

Safe to run more than once.
```
</details>

### 8300 :: Duleko covers, staff titles, checked certificates

`20260101008300_duleko_covers_and_skill_badge.sql`

- **New tables:** `skill_verifications`
- **New columns:** `staff_roles.title_en`, `staff_roles.title_ne`, `certificates.skill_id`, `certificates.status`, `certificates.reviewed_by`, `certificates.reviewed_at`, `certificates.rejection_code`, `certificates.rejection_note`
- **New functions:** `guard_cover_url`, `prepare_certificate`, `notify_certificate_to_check`, `drop_skill_verification`, `cert_reason_text`, `review_certificate`
- **Replaced functions:** `search_workers`, `map_people`
- **Triggers:** `trg_profiles_cover_guard on profiles`, `trg_certificates_prepare on certificates`, `trg_certificates_notify on certificates`, `trg_user_skills_drop_verification on user_skills`
- **Policies written:** 4

<details><summary>What the file says about itself</summary>

```text
Run after 8200.

1. Covers are Duleko's own artwork now. Everyone's uploaded cover photo
   is cleared, and a guard keeps cover_url empty from here on (old
   Android builds that still upload one are quietly ignored). The files
   already in the 'covers' bucket are left; empty the bucket from the
   dashboard if wanted.

2. Staff covers show the person's role - "Tech Lead", "Founder & Product
   Lead", "Community Lead". staff_roles gets title_en / title_ne.

3. Certificates are checked by staff, like ID checks. A certificate is
   pending until a staff member approves it for one of the member's
   skills (or rejects it, with a reason). An approved certificate gives
   the "skill verified" half of the badge:

     ID approved + certificate approved   green badge  (fully verified)
     only one of the two                  orange badge (half verified)

   skill_verifications holds the approved ones, one row per
   certificate. Like profile_verifications, nobody can write it from
   the app - only review_certificate() adds a row. Deleting the
   certificate, or removing that skill, takes the row away.

   Certificates already uploaded become pending and wait in the queue.
   Rejected certificates are hidden from everyone but the owner and
   staff.

Alerts reuse existing kinds, so the notifications check is untouched:
staff get 'kyc_review' (opens /staff/verify), the member gets
'verified' when approved and 'kyc_result' (opens /verify) when not.
```
</details>

### 8400 :: Staff settle disputed call deals

`20260101008400_settle_disputed_deals.sql`

- **New columns:** `call_deals.settled_by`, `call_deals.settled_at`, `call_deals.settlement`, `call_deals.settle_note`
- **New functions:** `notify_staff_of_dispute`, `decorate_deal_dispute_delivery`, `settle_call_deal`, `staff_call_deals`
- **Replaced functions:** `activity_stats`, `activity_item`
- **Triggers:** `trg_call_deals_dispute on call_deals`, `trg_notification_deliveries_deal_dispute on notification_deliveries`

<details><summary>What the file says about itself</summary>

```text
Run after 8300.

A call deal is "disputed" when the caller says they made a deal and
the worker says they didn't (6800). Until now staff could only see a
count of every dispute ever, and Profile > Staff kept showing it as
"waiting" forever - there was nothing to do with one.

Now a dispute is something staff settle, once:

  counted   staff are satisfied the work happened: the deal counts
            (status 'confirmed') and the caller's rating is posted.
  no_deal   it stays out of every count, and the rating is dropped.

Both people get an alert either way. Staff hear about each new dispute
(alert kind 'deal_dispute', opening the Call deals screen), and
"Disputed deals" counts only the ones nobody has settled yet.
Removing a made-up deal (6900) still works as before.

staff_call_deals(view, since, limit, offset) lists deals for the Call
deals screen, a page at a time:
  disputed  waiting for staff, oldest dispute first
  waiting   the worker hasn't answered yet, soonest to count first
  settled   settled or removed by staff, newest first
  all       everything, newest first
```
</details>

### 8500 :: "Invest in Duleko" form

`20260101008500_investor_interest.sql`

- **New tables:** `investor_interests`
- **New columns:** `notification_deliveries.reply_to`
- **New functions:** `decorate_investor_delivery`, `submit_investor_interest`, `staff_investor_interests`, `mark_investor_interest_replied`, `count_new_investor_interests`
- **Triggers:** `trg_notification_deliveries_a_investor on notification_deliveries`

<details><summary>What the file says about itself</summary>

```text
Run after 8400.

The website's footer (Partnerships > Investors) opens /invest, a short
form: name, email, phone number, complete address and a message.
Anyone can send it, signed in or not. Each one sent:

  1. is kept in investor_interests (staff only - it holds an email, a
     phone number and a home address),
  2. is emailed to Duleko's official inbox (app_settings
     'official_email'), with Reply-To set to the sender so answering
     is one tap - through the same outbox as every other email (2500),
  3. alerts every staff member in the app (alert kind
     'investor_interest', opening /staff/investors). Their personal
     email copy is dropped: the official inbox already has it.

Staff mark one "replied" on the Investors screen once someone has
answered, so the others know.

Abuse guard (no sign-in, no captcha): three from one email address a
day, and forty in all a day.
```
</details>

### 8600 :: At most five certificates on a profile

`20260101008600_five_certificates.sql`

- **New functions:** `limit_certificates`
- **Triggers:** `trg_certificates_limit on certificates`

<details><summary>What the file says about itself</summary>

```text
Run after 8500.

Get verified (/verify) now has a Duleko certification step where a
member sends several certificates at once, one per skill. Five is the
most a profile holds: certificates being checked and approved ones
count, turned-down ones don't (they can be replaced). Removing one
frees a place. Profiles already over five keep what they have.
```
</details>

### 8700 :: New "Who can call me" choices, Everyone by default

`20260101008700_who_can_call_choices.sql`

- **Replaced functions:** `can_call`

<details><summary>What the file says about itself</summary>

```text
Run after 8600.

profiles.call_permission now has three choices:
  everyone       - any signed-in user                        (default)
  friends        - accepted friends, plus anyone with an open work
                   request with me: pending, accepted, confirmed or
                   completed, sent by either side. Declined and
                   cancelled requests don't count.
  accepted_work  - no one, except the other side of an accepted,
                   confirmed or completed job. Friends too: the
                   "friends always" rule of 4400 is gone.
'nobody' is retired. Every member is moved to 'everyone' (decided
2026-10-31); anyone can pick another choice in Settings.

can_call also decides who sees payment accounts (5600) and who can log
a call (6800), so those follow the new rule without changes.
```
</details>

### 8800 :: Forgot PIN, end to end

`20260101008800_pin_resets.sql`

- **New tables:** `pin_reset_requests`
- **New functions:** `decorate_pin_reset_delivery`, `auth_account_by_phone`, `pin_reset_account_busy`, `pin_reset_alert`, `staff_pin_resets`, `count_pin_resets_waiting`, `decide_pin_reset`, `my_pin_resets`, `cancel_pin_reset`
- **Triggers:** `trg_notification_deliveries_pin_reset on notification_deliveries`

<details><summary>What the file says about itself</summary>

```text
Run after 8700. Until now a forgotten 4-digit PIN had no way back:
the sign-in screen only offered to email the team, and staff couldn't
reset one by SQL (the hash needs PIN_PEPPER, which only the edge
function `account-auth` holds). Now there are two ways back:

  A. By email code. An account with a confirmed email (an email or
     Google account that added a number + PIN) gets a 4-digit code at
     that email, the same kind as sign-up (8100), and then chooses a
     new PIN. Also from Settings > Change PIN > "Forgot current PIN?".

  B. Asked of the team, no call needed. A phone-only account fills a
     short form: name, area, one skill, optionally someone they worked
     with, and - if the account passed an ID check - a photo of the
     same ID. The phone that asked keeps a secret key (only its hash
     is here). Then:
       1. the account gets an alert: "Someone asked to reset your PIN.
          Not you? Cancel it in Settings."
       2. staff compare the answers with the account at /staff/pins
          and approve or reject;
       3. approved, it waits 24 hours (none for an account with no
          jobs, chats, calls or posts - nothing in it to take), so the
          real owner can still cancel;
       4. then the phone holding the key chooses the new PIN and is
          signed in. The key works once and runs out 3 days after
          approval. Nobody ever reads out or sees a PIN.

Both ways leave a row in pin_reset_requests, so every reset is on
record: who asked, how, who decided, and when it was used.

  pin_reset_requests       one row per reset (email or staff)
  auth_account_by_phone()  the account behind a number (service only)
  pin_reset_account_busy() jobs, chats, calls or posts on an account
  pin_reset_alert()        alerts for a request or a reset (service only)
  staff_pin_resets()       the staff screen, a page at a time
  count_pin_resets_waiting()  the count on Profile > Staff
  decide_pin_reset()       staff approve or reject
  my_pin_resets()          Settings: open requests on your account
  cancel_pin_reset()       Settings: "Not me - cancel"

After running this file, redeploy the function:
  supabase functions deploy account-auth --no-verify-jwt

Safe to run more than once.
```
</details>

### 8900 :: Workers and hirers, and the Duleko community

`20260101008900_workers_and_community.sql`

- **New columns:** `profiles.offers_work`, `profiles.setup_choices_at`
- **New functions:** `community_people`
- **Replaced functions:** `search_workers`, `map_people`, `map_area_counts`, `skill_counts`, `fan_out_job_post`

<details><summary>What the file says about itself</summary>

```text
Run after 8800.

December 2026 update list, the parts agreed to build first:

profiles.offers_work     - "Show me as a worker". Only people with it on
                           (and at least one skill, as before) appear in
                           skill listings, search, the map, skill counts
                           and new-job alerts. Someone hiring can still
                           keep skills on their own profile.
profiles.setup_choices_at - when this member answered the one-time
                           questions (worker or hiring, who can call).
                           null = ask on their next visit, existing
                           members and new ones alike.
community_people()       - the Duleko community list: everyone, hirers
                           and workers, for members only. No distances
                           or points, only district and municipality.

The five listing functions below are copied from their latest versions
(search_workers and map_people 8300, map_area_counts 6200, skill_counts
0300, fan_out_job_post 8000) with one line added: "and p.offers_work".
```
</details>

### 9000 :: Worker plans replace Duleko's fee

`20260101009000_worker_plans.sql`

- **New tables:** `plan_prices`, `plan_payments`, `worker_plans`
- **New columns:** `fee_charges.waived`, `contact_calls.counts_for_plan`
- **New functions:** `plans_started_at`, `referral_bonus_calls`, `current_plan_row`, `plan_of`, `plan_window_start`, `plan_bonus_calls`, `plan_call_limit`, `plan_calls_used`, `call_is_exempt`, `call_allowance_allows`, `can_call_now`, `plan_payments_before_write`, `plan_name`, `start_worker_plan`, `plan_payments_after_write`, `staff_set_plan`, `plan_summary_for`, `plan_account`, `staff_plan_overview`, `decorate_plan_delivery`, `send_plan_reminders`
- **Replaced functions:** `fee_summary_for`, `can_see_payment_methods`, `log_call`, `apply_referral`, `search_workers`
- **Triggers:** `trg_plan_payments_before_write on plan_payments`, `trg_plan_payments_after_write on plan_payments`, `trg_notification_deliveries_plan on notification_deliveries`
- **Policies written:** 7
- **Cron jobs:** `plan-reminders`

<details><summary>What the file says about itself</summary>

```text
Run after 8900.

December 2026 update list, items 2 and 3. Decided on 2026-12-20:
yearly plans for workers REPLACE the 5-4-3% fee on completed jobs.

  plan       price / year   direct calls / year   extras
  free       Rs 0           5
  standard   Rs 500         100                   plan badge
  premium    Rs 1,000       unlimited             badge, listed first,
                                                  featured on Home

1. The fee ends. No new charges, the "fees past due" block on accepting
   work is gone, and whatever was still unpaid when this runs is
   waived (fee_charges.waived). Payments already confirmed stay as
   they are. fee_summary_for() now reports nothing owed, so older
   Android builds stop asking anyone to pay.

2. plan_prices: each plan's price and calls a year - edit the rows in
   the table editor to change them. worker_plans: one row per paid
   year (from a confirmed payment, or set by an admin). The plan in
   force is the row whose dates cover now; with none it's Free, so a
   plan "reverts to Free" by itself when its year ends.

3. plan_payments: the worker pays into one of Duleko's own accounts
   (payment_methods with no profile_id - the QR admins keep up to
   date) and sends the payment with a screenshot; an admin confirms
   it, which starts the plan, or says it never arrived. Admins can
   also give anyone a plan directly (someone who paid in cash).
   Paying is only offered on the website: the Android app can't sell
   plans (Google Play billing isn't open to Nepal, and Play bars
   sending app users to other payment methods).

4. Direct calls. A "direct call" is each different person who taps
   Call on a worker, once per plan year (contact_calls, 6800). When a
   worker's calls are used up, new callers stop getting their number
   (profile_contacts and payment accounts follow can_call_now) and the
   app shows Request instead; people who already called keep Call.
   Never counted or limited: calls to someone hiring (offers_work off),
   from staff, between friends, between the two sides of an accepted
   job, and mis-taps (outcome 'short').
   A plan year: a paid plan's own dates; on Free, the last 12 months,
   but never before plans began ('plans_started_at') or before a paid
   plan ended.

5. Referrals: instead of a free job, the new member and the inviter
   each get 5 more direct calls ('referral_bonus_calls') in the plan
   year the referral falls in.

6. Premium comes first in search results and skill listings (in
   "nearest", among workers within 25 km), and search_workers can list
   only one plan - the featured row on Home.

7. Alerts: 'plan' (your plan started, changed, ends in 7 days, ended,
   or a payment wasn't found) and 'plan_review' (staff: a payment to
   check). A daily job sends the ending ones.

Safe to run more than once.
```
</details>

### 20260101009100_plan_started_alerts.sql

`20260101009100_plan_started_alerts.sql`

- **New functions:** `bs_date_text`, `notify_plan_started`
- **Replaced functions:** `plan_payments_after_write`, `staff_set_plan`

<details><summary>What the file says about itself</summary>

```text
Run after 9000.

When a plan starts, the member is told so plainly, with the date it
runs until, in their alert list, as a phone alert in the Android app and
by email (every 'plan' alert already goes out those ways - see 2500 -
and opens /plans).

  A payment is confirmed   "Your Standard plan is on"
                           "Duleko confirmed your payment. Your Standard
                            plan runs until 6 Poush 2084. Thank you!"
  ... for the plan they're already on (a renewal)
                           "A year added to your Standard plan"
  An admin turns a plan on "Your Premium plan is on" / "A year added ..."

9000 titled the first one "Payment confirmed" with no date. Members'
alerts still carry no amounts: they show in the Android app too, which
shows no prices (Play billing rules).

bs_date_text() writes a day as the app does: 6 Poush 2084 / ६ पुस २०८४,
from bs_months (2080-2090), or as an AD date outside that.
```
</details>

### 20260101009200_staff_plan_payment_details.sql

`20260101009200_staff_plan_payment_details.sql`

- **New functions:** `staff_plan_payment`, `staff_plan_subscriptions`

<details><summary>What the file says about itself</summary>

```text
Run after 9100.

Staff see everything about a plan payment in one place (Staff plans →
tap a payment):

  the payment      plan, amount, method, transaction ID, note, the
                   screenshot, when it was sent, its status, who checked
                   it and when, the reason if it was turned down
  paid into        the Duleko account as it is now (bank or wallet, name,
                   number, QR), besides the label saved with the payment
  the member       name, photo, membership ID, place, when they joined,
                   verified or not, working or hiring, and their phone
                   and email so staff can ask about a payment
  their plan       where they stand now (plan_summary_for), and the plan
                   this payment started, if it was confirmed
  their payments   every plan payment they've sent, newest first

Also staff_plan_subscriptions(): everyone who took a plan, with when it
started and who approved it (bottom of this file).

staff_plan_payment() is for any staff role, like the list itself (RLS
plan_payments_read). Only admins confirm or turn down (9000).
```
</details>

### 9300 :: Duleko staff are always on Premium

`20260101009300_staff_always_premium.sql`

- **New functions:** `is_staff_profile`, `plan_payments_not_from_staff`
- **Replaced functions:** `plan_of`, `plan_summary_for`, `staff_set_plan`, `send_plan_reminders`
- **Triggers:** `trg_plan_payments_not_from_staff on plan_payments`

<details><summary>What the file says about itself</summary>

```text
Run after 9200.

Decided on 2026-12-20: Duleko's staff (everyone in staff_roles - today
Sanjay, Sunil and Dipendra) are on Premium for good. They never pay,
never pick a plan, and nothing moves them to Free.

  plan_of()           'premium' for staff, whatever worker_plans holds.
                      Everything Premium brings follows from it, as for
                      any Premium member: unlimited direct calls, the
                      Premium badge, listed first in search, and the
                      featured row on Home (while they offer work).
  plan_summary_for()  says so ('staff_premium': true, no end date); the
                      Plans page shows "always on" and no buttons.
  Paying              a staff member can't send a plan payment.
  Switching           staff_set_plan won't change a staff member's plan.
  Reminders           no "your plan ends soon" alert for staff.

Nothing in worker_plans or plan_payments is changed or deleted.
Someone whose staff role is taken away goes back to whatever
worker_plans says (Free, normally).

Safe to run more than once.
```
</details>

### 9400 :: Name and age changes are checked by the team

`20260101009400_profile_change_requests.sql`

- **New tables:** `profile_change_requests`, `identity_checks`
- **New functions:** `decorate_profile_change_delivery`, `guard_identity_fields`, `my_sign_in_methods`, `account_password_matches`, `profile_change_reject_text`, `request_profile_change`, `cancel_profile_change`, `staff_profile_changes`, `count_profile_changes_waiting`, `decide_profile_change`
- **Triggers:** `trg_notification_deliveries_profile_change on notification_deliveries`, `trg_profiles_guard_identity on profiles`
- **Policies written:** 1

<details><summary>What the file says about itself</summary>

```text
Run after 9300. Then redeploy the function (it checks the PIN or
password before a request can be sent):
  supabase functions deploy account-auth --no-verify-jwt

Until now anyone without an ID check could rename their profile at
will, and a verified member had to ask staff to take the badge away
first (6600). Now a name or an age changes the way a bank would do it:

  1. Profile > Edit > "Request a change" next to the name (or age).
     The member types the new one and why, adds a photo of one legal
     document that shows it (national ID, citizenship, driving licence
     or passport), and confirms it's them with their PIN or password -
     or a code sent to their email, for a Google account with neither.
  2. Staff compare the document with the new value at /staff/changes
     and approve or reject it with a reason.
  3. Approved: the profile changes right away and the member gets an
     alert. A verified badge stays - staff have just seen an ID with
     the new name on it. Rejected: an alert with the reason; they can
     send a new request.

Still free, no request needed:
  * Spacing and capital letters ("ram  bahadur" -> "Ram Bahadur").
  * An age given for the first time, and one year more (a birthday).
  * Anything in a new profile's first 24 hours (a typo at sign-up),
    unless its ID was checked in that time.

  profile_change_requests        one row per request, kept for the record
  identity_checks                "it's really me": written only by the
                                 account-auth function once a PIN,
                                 password or email code checks out.
                                 One check sends one request, within
                                 10 minutes.
  guard_identity_fields()        the profiles trigger (replaces 6600's)
  my_sign_in_methods()           which ways this account can confirm
  request_profile_change()       send a request
  cancel_profile_change()        the member takes it back
  staff_profile_changes()        the staff screen, a page at a time
  count_profile_changes_waiting()  the count on Profile > Staff
  decide_profile_change()        staff approve or reject
  account_password_matches()     for the function only

Safe to run more than once.
```
</details>

<!-- /GEN:migrations -->

---

## Every commit

201 commits (merges left out) between 4 Sep and 31 Oct 2026, newest first.

<details><summary><b>2026-10-31</b></summary>

- `77c65bc` Release 1.6: the late-October changes in the Android app
- `c308d3b` Tap the cover for skills and badge, smaller cover text and icons
- `b741664` Covers follow the time of day, with a small clock top-left
- `439b82e` Full-colour Hills at dawn covers and a Phewa Lake night cover for staff
- `a283ad4` Minimal emergency contacts card
- `8294721` Bare outline skill icons, no tiles or card shadows
- `3ad32c9` Clearer icons for seven skills
- `0585a62` Who can call me: Everyone by default, new friends + work request choice

</details>

<details><summary><b>2026-10-30</b></summary>

- `b8c5bde` Get the verified badge card: KYC and certifications
- `14f664b` Line up a column in migration 8500
- `9e7060c` Get verified: two buttons for the ID check and Duleko certification
- `08dd955` Investor form asks for a phone number too
- `0fc99dd` Investor form: footer link, /invest page, official inbox email and staff alerts
- `bf4629e` Account setup in three short steps
- `11b8467` Home skill rows: five per row on phones
- `ab576c6` Kathmandu at work covers that grow with verified skills; five-skill Popular row
- `0724a3a` Staff settle disputed call deals; 30 days / all time and pages on staff lists
- `3aa4565` Duleko-made profile covers and a green/orange badge from ID and certificate checks
- `1edcd9e` Redeploy the website with the social links in the footer
- `efc32b0` Link Duleko's social accounts in the website footer and the app's About Duleko list

</details>

<details><summary><b>2026-10-28</b></summary>

- `b19d5a1` Redeploy the website now the repo is public again
- `657fc57` Redeploy the website with the new sign-up and sign-in
- `5fa8a07` Sign-up code step: stack the Spam hint above Resend on narrow phones

</details>

<details><summary><b>2026-10-27</b></summary>

- `8574cc1` Sign-in, navbar and Home redesign; no phone numbers or emojis in posts
- `b4492d9` Sign-up and sign-in: email first with a 4-digit code, 4-digit PINs

</details>

<details><summary><b>2026-10-20</b></summary>

- `88cfe9e` Release 1.5: the October 20 changes in the Android app
- `7291fa8` Board, My Work and chats: controls grouped into one panel
- `d1828cb` ID documents: the member and staff can see them
- `8d05526` Profiles: tap the profile or cover photo to see it full screen
- `1df2cd1` Profile: a Staff tab for staff, with everything in one place
- `7049ce4` Profile: one ⋯ menu for edit, share and the rest
- `8bba7df` Posts: price per hour/day/km..., and hiring vs offering told apart
- `a2f9de9` Home: tidier layout on tablets and computers
- `536e6af` Keyboard: keep what you type in view on Android
- `ce4dcac` Chat: faster and cleaner
- `841a39a` Referral codes: one free job for each side
- `3729d7a` Vet skill, hirer confirms job done, remembered login, verified count
- `db50d59` Update Play Store feature graphic
- `62f0f8f` Staff activity pages: clearer lists and record pages
- `3da03fe` Staff activity: tap any number or deal for its own detail page
- `e2bb98d` Repair migration for staff post moderation
- `ef4f0d1` Staff can edit, take down or delete hiring posts too
- `62b87d1` Staff can edit, take down or delete service posts, with a reason
- `7ba0fb5` Staff can save anyone's ID card; Android saves straight to the gallery
- `d8e6ccf` Footer: drop the contact pills and rebuild the bottom bar
- `1b20b14` Home hero: all three buttons on one row on laptops
- `a7b7fd5` Footer: one Play badge per page and even contact pills
- `d6fbb44` Give the home hero's Google Play badge its own card on phones
- `c400267` Redesign the website footer for phones, tablets and desktops
- `99adcbd` Hide the Google Play badge's grey border in dark mode
- `527d2fb` Use Google's official Get it on Google Play badge
- `37bd743` Remove the founder story from the home page
- `1127547` Show each person's title on the tag under their portrait
- `7aa54e3` Frame the team member's portrait like a Duleko member card
- `5e9521a` Smaller photo and clearer type on each team member's page
- `1ed1c94` Smaller team photos on the About page
- `01cc822` Trim the Mission, About, Motivation, Businesses and Partners pages
- `5872572` Show district names in Nepali in job-post alerts
- `de9a66e` Polish the Nepali in alerts the database writes
- `19cb93a` Polish the Nepali translation on every page

</details>

<details><summary><b>2026-10-18</b></summary>

- `00eb3b3` Release 1.4: first-release feedback in the Android app
- `b2a26f4` Show the website's activity numbers once they load
- `8802b53` Track work agreed over a phone call, and show Duleko's activity
- `c657bea` Two kinds of post: people hiring and services offered
- `6768eed` First-release feedback: skills, nearest-first search, call choice, ID lock

</details>

<details><summary><b>2026-10-13</b></summary>

- `ac4908f` Make the alerts bell a little bigger
- `6bcf327` ID checks (KYC) before the verified badge

</details>

<details><summary><b>2026-10-11</b></summary>

- `daf119e` Release 1.3: Google sign-in that works in the app, and a calmer first screen
- `5fa1750` Name guest map areas after where they really are on the map
- `cbe2fa2` Name each guest map area after one real district and municipality
- `bd8598c` Sign in with a mobile number and PIN; keep map locations private
- `c7128af` Redesign the README around how Duleko really works today
- `34df641` Revise README for improved clarity and details
- `3951e32` Keep the internal Updates Tracker spreadsheet out of the repo
- `f42fa84` Job board, real map with private locations, My Work hub, and website refresh

</details>

<details><summary><b>2026-10-10</b></summary>

- `5b1ada3` Add Nepal's 16 development banks to payment details, with their logos
- `e856c99` Payment details, Duleko's monthly fee, and Nepali (BS) dates by default

</details>

<details><summary><b>2026-10-03</b></summary>

- `dc4dc2f` Require members to be 18 or older (tracker #54)
- `afe3582` Colour skill icons by category (tracker #43)
- `19f8163` Move Auto Rickshaw to Personal & Everyday Services (tracker #40)
- `90f9aab` Phone alerts and an unread number on the app icon, without a push service
- `a0c1c83` Make the Android launcher icon's logo about a quarter bigger
- `8cd111f` Stop emailing once the day's email allowance is used up
- `176e807` Add the Duleko notice board
- `cf38a9c` Give every member a Duleko Membership ID on their profile and ID card

</details>

<details><summary><b>2026-10-02</b></summary>

- `4a4fb14` Keep the Android WebView below the status bar on Android 14 and older
- `bb06b57` Bump Android to versionCode 5 / versionName 1.1 for the next release build
- `f53986c` Pair a sun/moon theme switch with the language button in every header
- `082f2b2` Add a vite preview server to launch.json
- `05cd49e` Lay out the worker profile page like your own Profile
- `693fb0b` Darken the brand bands further in dark mode and fade their glows
- `f60d0ce` Make the app's desktop top-bar icons 20px
- `e77857f` Make the website's menu drawer minimal
- `cb04e6e` Make the website's mobile/tablet menu drawer compact
- `7001c9d` Make the search filter sidebar compact like the rest of the app
- `5ba2023` Deepen the green and teal brand bands in dark mode
- `58a8d21` Fix the site footer and green-band buttons in dark mode
- `5334da5` Enlarge the app's nav icons a little
- `39efc11` Make the Appearance setting a picker of three mini app previews
- `82f6147` Add light/dark mode, chosen under Settings > Preferences > Appearance

</details>

<details><summary><b>2026-09-28</b></summary>

- `14c1328` Make photos and pages load faster
- `556afd9` Add 'complete your profile on the website' note for everyone
- `1e7c9b2` Tone down Delete account to a small text link at the bottom of Settings
- `d4ae4c9` Send the website note as a chat from Sunil and Sanjay
- `95d4f34` Reword the website note as a plain personal message
- `2e7c4e5` Announce the website and upcoming Play Store update to everyone
- `fb7109d` Trim Sanjay's welcome message: drop the 'one standard' paragraph

</details>

<details><summary><b>2026-09-27</b></summary>

- `58c5bf2` Compact website pages, mobile footer redesign, Duleko mark watermark
- `90c29f9` Simpler Home shortcuts: one plain card, no green fill on hover
- `e09c692` Always show the profile completion card on Profile
- `a10c704` Clean, minimal Home hero and quick actions
- `1ee71e2` Chats badge counts unread conversations, not leftover notifications
- `3466e85` Compact the whole app: tighter buttons, fields, cards, lists and screens
- `9766bd0` Compact worker profile in the same style as your own Profile
- `3f819ea` Compact Home: smaller hero, search, quick actions and cards
- `3d08a3d` Drop the intro line from Profile's About Duleko tab
- `776be0b` Compact profile page: smaller buttons, text, photo and spacing
- `6723099` Redesign profile Overview; full name on tablet; one width for every profile tab
- `192427c` Hide crawler-only page text when JS runs, so it no longer flashes on load
- `57aae76` Sunil is the founder; Sanjay and Dipendra listed by role only
- `a017923` Founder pages, website on /, app Home on /home, header fixes
- `39ad4f6` Fix SPA routes 404ing with cleanUrls
- `a905f55` Detailed SEO: founders, structured data, crawlable pages, sitemap

</details>

<details><summary><b>2026-09-26</b></summary>

- `326bdcc` Use SEO page titles on website pages in English
- `4590143` Bilingual website, Facebook-style minimal Profile, top navbar and Log in
- `0eaf2d5` Add public website and redesign Home, Search, Profile, Chats and worker pages

</details>

<details><summary><b>2026-09-20</b></summary>

- `80fccca` Compact header and tab bar, fix system-bar overlap on Android; versionCode 4
- `2e18459` Add Sanjay's portfolio link to his About card

</details>

<details><summary><b>2026-09-19</b></summary>

- `f0d33c4` Bump Android versionCode to 3 for final release build
- `a049d00` Link Dipendra's About card to his Duleko profile
- `46cfac2` Update router, notifications and work screens
- `303b5c8` Friends can always call and chat, regardless of call setting
- `71f7b5f` Use new logo, phone number and readable file name on downloaded profile card
- `de4ef70` Polish Sanjay's automated welcome message
- `a5d0995` Nest Privacy & contact inside Settings
- `19d66e0` Show unread count as a badge on the Android launcher icon
- `65c951a` Show the Nepali wordmark in the Android and Play Store icons
- `babe5b2` Replace app icon and logo everywhere with the new Duleko logo
- `df4f79d` Move call/chat privacy into its own Profile card
- `16500a1` Add 'Who can call me' setting and block phone numbers in chat

</details>

<details><summary><b>2026-09-17</b></summary>

- `3e621a9` Update Sanjay's automated signup welcome message.

</details>

<details><summary><b>2026-09-16</b></summary>

- `c69b6e6` Add public About, Mission, and Motivation pages, and restyle Profile.

</details>

<details><summary><b>2026-09-13</b></summary>

- `e41dde1` Expand sitemap.xml with real public routes

</details>

<details><summary><b>2026-09-11</b></summary>

- `cdab5b7` Add Capacitor Android app: native shell, fixes, and store assets
- `2853581` Add a public privacy policy page at /privacy

</details>

<details><summary><b>2026-09-10</b></summary>

- `00ba4bb` Add announcement notification kind, broadcast profile-card feature
- `597ff0b` Add downloadable profile card (photo, skills, QR code)
- `e47af59` Ask-once automatic location sharing; collapse date pickers by default
- `ca11cee` Rework Work tab: status-grouped rows, actions moved into details sheet
- `fd43b9f` Confirm before sign-out, unify ambulance icons
- `99acb4c` Merge welcome + verification email, two-founder welcome chat
- `f488644` Add staff roles, profile verification, and moderation
- `d4a5c14` Add Emergency Contacts category to the homepage

</details>

<details><summary><b>2026-09-09</b></summary>

- `2201050` Time out outbound HTTP calls in the email/SMS edge functions
- `601a560` Keep the forgot-password flow on the new-password step until it's set
- `28e1067` Switch email delivery from Resend to Brevo
- `dbdc8a8` Add email OTP verification and forgot-password flow
- `3998953` Add auto_rickshaw skill row to Trades & Local Services
- `d9c410d` Add a filled auto-rickshaw glyph for the auto_rickshaw skill
- `0160b9a` Correct the Nepali brand name to डुलेको
- `bdb65e8` Fix Google sign-in redirecting to the wrong domain
- `cd02bbf` Redesign skill icons/categories, home page, and fix dialog clipping bug

</details>

<details><summary><b>2026-09-08</b></summary>

- `ea674b0` Overhaul the card and list UI, and paginate the growing lists

</details>

<details><summary><b>2026-09-07</b></summary>

- `c9da684` Use icons rather than emoji in the notification list
- `0a49ef5` Show a loading state for a profile's skills and reviews
- `35737f8` Share profiles by an opaque link, and tidy the profile actions
- `3d011c3` Add profile sharing and account deletion, and fix dialog focus
- `2962cc7` Open a person's profile when their avatar is tapped
- `28eecc6` Hang message reactions off the bubble's bottom-right corner
- `a443119` Fix chat scrolling, reply quotes, and the message menu
- `f333174` Bring chat up to Messenger-level: replies, edits, richer reactions
- `b73aeb4` Open chat and calling to every signed-in user
- `52538a4` Add automatic welcome message and email/SMS alert delivery
- `f81e932` Add desktop layout, UI polish, and shared design-system cleanup
- `21d23ec` Update official logo to new Duleko mark

</details>

<details><summary><b>2026-09-06</b></summary>

- `6e339c9` Add real Terms of Use / Privacy Policy content and location consent
- `b23df8a` Use the official Duleko logo as the app icon
- `018cb2a` Add guest browsing, online presence, and a redesigned welcome screen
- `ddeffdf` Redesign the bidding negotiation into a dedicated panel
- `23f54c9` Add price negotiation (bidding) to work requests
- `9375eb3` Address client feedback: friends UX, certificates, calendar, colors, SEO, onboarding fix
- `c65e045` Professional UI pass across Home, Auth, Onboarding, Profile, Worker
- `7ab59f4` Fix Profile page color and hierarchy per feedback
- `3a352a5` Redesign Profile page for a more professional look
- `634fa2a` Differentiate unread message preview from the bold username
- `ceab0a1` Bold/bright unread conversations in the Chats list
- `e8035ad` Fix chat's back button to go back, not always to the profile
- `632af9f` Fix Unsend using a native confirm() dialog; add explicit Enter-to-send
- `656ec9f` Add typing indicator, read receipts, reactions, and unsend to chat
- `ecd2a55` Let friends chat/call; use in-app toast instead of a native alert
- `f28357a` Friends list: swap Remove for Chat now, tap opens full profile
- `8df279c` Move message notifications from Alerts to a Chats badge
- `eccc912` Split the Chat tab into Chats and Friends divisions
- `2f126c5` Add a Chats tab: a simple all-conversations inbox
- `53b8ce7` Move chat to a full page and notify on new messages
- `63e05d2` Enforce one-account policies; add call and chat on worker profiles

</details>

<details><summary><b>2026-09-05</b></summary>

- `019226e` Implement PDF-requested updates: friends, location, skills, search, cancellation reasons
- `30d6d5c` Fix crash-on-blank-env-var in Supabase client init
- `650c2c6` Fix TypeScript build error in listBlocked query
- `fc14e80` Initial commit: Duleko local skills marketplace

</details>

<details><summary><b>2026-09-04</b></summary>

- `588b3e8` Initial commit

</details>

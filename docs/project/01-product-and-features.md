# 1 · Product and features

Every feature Duleko has today. Each section gives what it does, the rules and limits (the
database enforces these, not just the app), where it lives in the app, the data and API behind
it, and the migrations that built it.

[← Contents](README.md)

---

## Contents

1. [Accounts and sign-in](#1-accounts-and-sign-in)
2. [Account setup](#2-account-setup)
3. [Profiles](#3-profiles)
4. [Covers and badges](#4-covers-and-badges)
5. [ID checks and certificate checks](#5-id-checks-and-certificate-checks)
6. [Skills](#6-skills)
7. [Search and nearest-first](#7-search-and-nearest-first)
8. [The map and location privacy](#8-the-map-and-location-privacy)
9. [The job board](#9-the-job-board)
10. [Work requests](#10-work-requests)
11. [My Work](#11-my-work)
12. [Availability calendar](#12-availability-calendar)
13. [Reviews](#13-reviews)
14. [Calls, "Who can call me" and call deals](#14-calls-who-can-call-me-and-call-deals)
15. [Chat](#15-chat)
16. [Friends](#16-friends)
17. [Alerts: in-app, email, SMS, phone](#17-alerts-in-app-email-sms-phone)
18. [Notice board](#18-notice-board)
19. [Payment details](#19-payment-details)
20. [Worker plans](#20-worker-plans)
21. [Referral codes](#21-referral-codes)
22. [Membership ID and ID card](#22-membership-id-and-id-card)
23. [Clean text: no phone numbers or emojis](#23-clean-text-no-phone-numbers-or-emojis)
24. [Staff tools](#24-staff-tools)
25. [Activity numbers](#25-activity-numbers)
26. [Investor form](#26-investor-form)
27. [Website](#27-website)
28. [Languages, dates and theme](#28-languages-dates-and-theme)
29. [Android app extras](#29-android-app-extras)
30. [Delete my account](#30-delete-my-account)

---

## 1. Accounts and sign-in

**What it does.** Three ways in, all ending in a normal Supabase session.

| Way | Sign up | Sign in | Forgot |
|---|---|---|---|
| **Email** (default) | Email → 4-digit code by email → choose a password | Email + password | Same 4-digit code, then a new password |
| **Mobile + PIN** | Nepali mobile number + 4-digit PIN. No SMS code | Number + PIN | A code to the account's email if it has one; otherwise a request the Duleko team approves (see below) |
| **Google** | One tap | One tap | Google's own |

Email and Google accounts can add a mobile number + PIN later as a second way in (Profile →
Settings). Signing in that way never touches the email password.

**Rules and limits**

- Email codes are 4 digits, valid 10 minutes, 5 tries each, 10 wrong a day per email, 5 sends an
  hour per email, 60 sends an hour in all. They share Brevo's 300-a-day allowance with alerts.
- A 4-digit PIN is **not** the Supabase password. It is stored as a keyed hash
  (HMAC with `PIN_PEPPER`) and checked only inside the `account-auth` function. 5 wrong tries
  lock the number for 15 minutes, 10 for an hour, 15 or more for a day.
- Easy PINs are refused (`weak_pin`).
- A phone-only account's real Supabase password is a long random one that changes at every
  sign-in; nobody knows it.
- Old 6-digit PINs (migration `6000`, where the PIN *was* the password, stored as
  `Duleko-PIN-<digits>`) keep working until the member changes their PIN, which moves them to 4
  digits.
- One number, one account (`1200`, and checked again by `account-auth`).
- Members must be 18 or older (asked at sign-up).
- **Remembered login:** signing out offers "Remember my login on this phone" (ticked by default).
  The number or email, name and photo are kept in `localStorage` (`duleko.savedLogin`) so the
  next sign-in says "Welcome back" with the PIN boxes ready. The PIN or password is never saved.

**Forgot PIN** (`8800`). "Forgot PIN?" under the PIN boxes asks for the number, then:

- **The account has a confirmed email** (an email or Google account that added a PIN): a 4-digit
  code goes to that email (shown half-hidden, `s*****@gmail.com`), then the member chooses a new
  PIN and is signed in. Signed in, Settings → Change PIN → "Forgot current PIN?" does the same.
- **Phone only:** the member fills a short form (name as on the profile, area, one skill,
  optionally someone they worked with, and a photo of their ID if the account passed an ID
  check). The phone keeps a one-time key in `localStorage` (`duleko.pinReset`); the server keeps
  only its hash. The account gets an alert ("Someone asked to reset your PIN") with a Cancel
  button at the top of Settings. Staff compare the answers with the account at `/staff/pins` and
  approve or reject, with no call. After approval there is a 24-hour wait (none for an account
  with no jobs, chats, calls or posts) so the real owner can still cancel; then the phone that
  asked chooses the new PIN and is signed in. The key works once and runs out 3 days after
  approval. Nobody ever reads out or sees a PIN. Up to 3 requests a day per number, 40 in all;
  a new request replaces the last open one.

Every reset, either way, is a row in `pin_reset_requests`, and the owner is told when the PIN
changes.

**Google in the Android app.** Google refuses sign-in inside a WebView, so the app opens Google
in a Chrome Custom Tab. Supabase sends the browser to `com.duleko.app://auth-callback`, Android
hands that back to the app, and the app swaps the one-time code for a session (PKCE).

**Where:** `AuthScreen`, `ForgotPinFlow`, `PhonePinFields`, Settings → sign-in methods, `/staff/pins`.
**Code:** `src/lib/account-auth.ts`, `src/lib/phone-auth.ts`, `src/lib/google-sign-in.ts`,
`src/lib/saved-login.ts`, `supabase/functions/account-auth`, `src/routes/PinResetsScreen.tsx`.
**Data/API:** `auth_email_codes`, `account_pins`, `phone_account_exists`, `phone_pin_length`,
`my_pin`, `pin_reset_requests`, `staff_pin_resets`, `decide_pin_reset`, `my_pin_resets`,
`cancel_pin_reset`, edge function `account-auth` (14 actions, see [API](04-api.md#account-auth)).
**Built in:** `1200`, `6000`, `8100`, `8800`.

---

## 2. Account setup

**What it does.** After the first sign-in, three short steps (`OnboardingScreen`):

1. **Name + mobile number.** Photo optional. A referral code field sits behind a link (and is
   filled in automatically from an invite link). The "Who can call me" choice is asked here.
2. **Place.** One search box over all 77 districts plus the municipalities of the launch
   districts (`PlaceSearch`).
3. **Skills.** Pick with search, or "I'm only hiring, skip".

About, payment details, ward/area and the rest moved to Profile, so sign-up takes about a
minute. A new member gets one welcome alert (welcome, complete your profile, get verified), and
its email if they joined with an email address.

**Built in:** `2400`, `6400`; three-step layout in commit `bf4629e`.

---

## 3. Profiles

**What it shows.** Name, photo, cover, about/bio, age, education, place (province, district,
municipality, ward, locality), skills with rates, free days, certificates, rating and reviews,
membership number, verification, online dot, and emergency contacts.

**Rules**

- One profile per auth user; deleting the user cascades through everything.
- Name 2–80 characters, about ≤ 600, bio ≤ 100. No phone numbers or emojis (`8200`).
- **Name and age change only through a request** (`9400`), checked by staff against a legal
  document. The member can still change them freely in three cases:
  - in the profile's first 24 hours, unless an ID check has already passed (onboarding retries);
  - to tidy spaces and capital letters;
  - to fill an empty age, or to add one year to it (a birthday button in the details editor).

  Anything else is refused by a trigger (`NAME_CHANGE_NEEDS_REQUEST`, `AGE_CHANGE_NEEDS_REQUEST`;
  `NAME_LOCKED_VERIFIED`, `AGE_LOCKED_VERIFIED` once an ID is approved, so older app builds keep
  their wording).
- **Changing your name or age.** The editors show "Request a name change", and Settings has a
  **Name and age** row. The request sheet has three steps:
  1. **Details:** the new value, exactly as on the document, a reason (typed wrong, changed after
     marriage, changed on my legal documents, out of date, or something else, which needs a
     note) and an optional note for the team.
  2. **Document:** one legal document (national ID card, citizenship certificate, driving
     licence or passport), front and back, or a passport's photo page. The photos go to the
     private `kyc` bucket.
  3. **Confirm it's you:** the PIN, else the password, else a 4-digit code sent to the
     confirmed email (Google accounts with neither). Wrong PINs count towards the same lockout
     as sign-in.

  One waiting request per field, at most 3 requests in 30 days (cancelled ones don't count). The
  member can cancel a waiting request. The profile's Overview shows a card while a request
  waits, and for 7 days after the decision: approved, or turned down with the reason and "Send a
  new request". Every decision is also an alert (`profile_change`).
- **Staff decide** at `/staff/changes`. Each request shows:
  - the old and new values, the reason and the note;
  - the document photos beside the ID from the member's last approved check;
  - when the member joined, whether they are verified, and how they confirmed;
  - earlier changes and requests in the last 30 days.

  **Approve and change** writes the new value at once. **Reject** needs a reason (unclear photo,
  doesn't match, not a valid document, not allowed, or other with a note). Staff can't decide
  their own request. An approved change keeps the verified badge.
- Shared profile links use an opaque `public_slug`, never the database id (`3000`).
- A profile's phone number lives in `profile_contacts`, never on `profiles`.

**Where:** `/profile` (your own; tabs Overview, Calendar, Payments, Settings, plus Staff for
staff), `/worker/$workerId` (anyone's), `/worker/$workerId/skills` and `/skills` (skills and what
Duleko has checked). Photos open full screen on tap. One ⋯ menu holds edit, share and the rest.

**Code:** `src/lib/profile-changes.ts`, `src/components/duleko/profile/ChangeRequestDialog.tsx`,
`ChangeStatusCard.tsx`, `src/routes/ProfileChangesScreen.tsx`.
**Data/API:** `profile_change_requests`, `identity_checks`, `request_profile_change`,
`cancel_profile_change`, `my_sign_in_methods`, `staff_profile_changes`,
`count_profile_changes_waiting`, `decide_profile_change`; `account-auth` actions
`identity_code_send` and `identity_confirm`.
**Alerts:** `profile_change_review` (to staff), `profile_change` (to the member).
**Built in:** `0000`, `1700`–`1900`, `3000`, `6600`, `9400`.

---

## 4. Covers and badges

**Covers.** Members can no longer upload a cover. Every profile gets Duleko's own animated
artwork, *Hills at dawn*: a grey-slate scene of Newari pagodas, Machapuchare, prayer flags,
dhaka and a small khukuri. It follows the **time of day in Nepal** (`src/lib/sun.ts` works out
the sun over Pokhara from the viewer's clock read as Nepal time; there's a moon at night and a
small clock at the top left). Staff get *Phewa Lake* instead, with their role title ("Tech Lead",
"Community Lead"…) from `staff_roles.title_en/title_ne`. All motion stops under
`prefers-reduced-motion`. Tapping the cover shows the person's skills and badge.

**Badge levels.** The line colour of the cover and the seal show the level:

| Level | Needs | Colour |
|---|---|---|
| Full | An approved ID **and** at least one approved certificate | Green |
| Half | Only one of the two | Orange |
| None | Neither | Soft white |
| Staff | A `staff_roles` row (no ID check needed) | Green + orange details, solid seal |

A trigger keeps `cover_url` empty, so old Android builds that still upload a cover are ignored.

**Code:** `src/components/duleko/profile/DulekoCover.tsx`, `VerifiedBadge.tsx`
(`verificationTier()`), `src/lib/sun.ts`, cover keyframes in `styles.css`.
**Built in:** `8300`; covers redesigned in commits `ab576c6`, `439b82e`, `b741664`, `c308d3b`.

---

## 5. ID checks and certificate checks

**Get verified** (`/verify`) opens on two buttons:

| Step | URL | What the member sends |
|---|---|---|
| ID check (KYC) | `/verify?step=id` | A photo (front, and back where it has one) of a citizenship certificate, national ID card (recommended), driving licence or passport. One is required; the rest are optional |
| Duleko certification | `/verify?step=certificates` | Several certificates at once, each with its own photo and the skill it proves |

**Rules**

- ID photos go to the **private** `kyc` bucket. Only the owner and staff can open them, through
  signed links that expire after 10 minutes.
- One pending ID check at a time (`KYC_PENDING`); staff can't send one (`KYC_STAFF`).
- `profile_verifications` (the ID half of the badge) can't be written from the app. The only
  way in is `review_kyc()` approving an ID. Every badge given by hand before ID checks was
  removed in `6400`.
- At most **5 certificates** on a profile; pending and approved count, rejected ones don't
  (`CERT_LIMIT`, `8600`).
- A certificate is approved **for one of the member's own skills** (`CERT_SKILL_NOT_LISTED`
  otherwise). Approved ones live in `skill_verifications`, written only by
  `review_certificate()`. Deleting the certificate or the skill removes the row.
- Rejections need a reason, which the member sees (`kyc_result` alert).

**Staff side:** `/staff/verify` (`KycQueueScreen`): pending IDs and certificates, recently
checked, approve or reject with a reason. Staff can also see a member's approved ID from the
profile menu, and remove a badge.

**Data/API:** `kyc_submissions`, `kyc_documents`, `certificates`, `profile_verifications`,
`skill_verifications`; `submit_kyc`, `review_kyc`, `review_certificate`.
**Alerts:** `kyc_review` (to staff), `verified`, `kyc_result`.
**Built in:** `1900`, `3500`, `6300`, `6400`, `6600`, `8300`, `8600`.

---

## 6. Skills

**What it is.** A bilingual catalogue in `skills` (33 rows live on 2 Nov 2026) in three
categories: *Trades & Local Services*, *Professional & Skilled Services*, *Personal & Everyday
Services*. Members can add an "Others" custom skill and a rate per skill.

**Home** shows a fixed **Popular** five (Auto Rickshaw, Vet, Tutor, Electrician, IT/Computer),
then each category as an open card. Tapping a skill shows everyone with it anywhere in Nepal,
nearest first.

**Adding a skill** needs only a new row in `skills` (a migration). Mirror it in
`src/components/duleko/site/skills.ts` for the website, and give it an icon in `SkillIcon.tsx`.

**Built in:** `0500`, `0700`, `3100`, `3200`, `5400`, `7600` (Vet Doctor / Veterinary).

---

## 7. Search and nearest-first

**What it does.** `/search` with filters: skill, free text, district, a day, "available only",
and sort (`relevance`, `rating`, `newest`, `nearest`). Typo-tolerant (`pg_trgm` trigram matching
plus `ILIKE`) across names, skills and places.

**Nearest first** never filters anyone out: people with a distance come first by distance
(signed-in members only), then the rest from the same district, then the same province, then
everyone else. Guests get only the district/province order, so nothing about anyone's location
square leaks. Distances are whole kilometres.

**Data/API:** `search_workers` (14 optional arguments, returns each person with skills,
rating, distance, verification and staff role). `skill_counts` feeds the Home grid.
**Built in:** `0300`, `1100`, `6100`, `6500`, `8300`.

---

## 8. The map and location privacy

**What it does.** Leaflet + OpenStreetMap at `/map` and as a card on Home, with clustered pins.

| Viewer | Sees |
|---|---|
| Signed-in member | People at the **middle of their ~1 km square** (`area_coord`). A shop or workshop the owner pinned on purpose (`is_shop`) shows at its real spot |
| Guest | Only **how many** people are in each ~5 km square, named after the real place most of them are in. No names, no pins |
| You | Your own blue dot, which stays on your phone |

**Rules**

- A member's place is a **work area picked once on a map** (`WorkAreaPicker`), stored in
  `profile_locations`, readable only by the owner. It is never live GPS and isn't re-shared on
  login.
- The other side of an accepted job can open the exact work area while the job is active
  (`engagement_places`).
- A job post's exact place and pin live in `job_post_places` (poster only). Everyone else sees
  the municipality, district and a ~1 km pin; the chosen worker gets the place on their work
  request.
- Old Android builds that still write `profiles.lat/lng` are caught by a trigger that moves the
  point into `profile_locations` and blanks the public columns.
- District centres come from OpenStreetMap's Nominatim, asked once per district per device and
  cached (`src/lib/geocode.ts`).

**Data/API:** `profile_locations`, `job_post_places`; `map_people` (members, takes a bounding
box and a limit, default 300), `map_area_counts` (everyone), `engagement_places`.
**Built in:** `0900`, `4000`, `5900`, `6100`, `6200`.

---

## 9. The job board

**What it does.** `/jobs` to browse and post; `/jobs/$jobId` for one post. Two kinds:

| | Hiring (`kind = 'hire'`) | Offering (`kind = 'offer'`) |
|---|---|---|
| Means | "I need someone" | "I offer a service" |
| Colour | Blue | Orange |
| Who is told | Up to **30 available workers** with that skill in that district (`job_post` alert + email) | Nobody |
| Replies | Workers send a **price offer** (one per worker, can change or withdraw while open) | People message or call the poster |
| Skill | Any | Must be one on the poster's own profile |
| Lifetime | Until the work day passes, or chosen/closed | 30 days |
| Price | Optional budget | Optional rate |

Both kinds: at most **5 open posts** and **10 a day** per member (`JOB_POST_LIMIT`). A price can
be for the whole job or per hour, day, month, km, litre, kg, piece or square foot (`8000`), shown
as "Rs 500 / hr".

**Choosing an offer** (`choose_job_offer`) turns it into an ordinary pending work request at the
offered price, marks the post `assigned`, and declines every other offer (`job_closed` alerts).
If the chosen worker declines or cancels, the post opens again; if the poster cancels, it closes.

**Staff moderation.** Staff can edit, take down or delete any post, always with a 5–500
character reason that the poster sees (`post_moderated` alert). Taking down or deleting a hiring
post declines its waiting offers. Every action is kept in `job_post_moderation` (staff only).
Members still can't edit their own posts.

**Data/API:** `job_posts`, `job_offers`, `job_post_places`, `job_post_moderation`;
`make_job_offer`, `withdraw_job_offer`, `choose_job_offer`, `close_job_post`,
`staff_edit_job_post`, `staff_close_job_post`, `staff_delete_job_post`.
**Built in:** `5800`, `6100`, `6700`, `7100`–`7400`, `8000`.

---

## 10. Work requests

**What it is.** A job between a hirer and a worker (`work_engagements`), started by a direct
request (`RequestWorkDialog`) or by choosing a job-board offer.

```text
pending ──worker accepts──▶ accepted ──hirer confirms──▶ confirmed ──done──▶ completed
   │  ▲                         │                            │
   │  └─ either side counters   │                            │
   │     the price (bids)       │                            │
   ├──worker declines──▶ declined                            │
   └──────────── cancelled (with a reason) ◀─────────────────┘
```

**Rules (enforced by `guard_engagement_transition`)**

- Only the worker can accept or decline; only the hirer can confirm. Anything else fails with
  `Invalid status change: <from> -> <to>`.
- **Bidding:** whoever didn't make the latest offer is the one who can accept or counter it.
  Accepting locks the price.
- Confirming books the worker's day; finishing early frees the rest of it.
- Cancelling needs a reason (`schedule_conflict`, `change_of_plans`, `price_disagreement`,
  `found_someone_else`, `no_longer_needed`, `other`) and an optional note.
- **The hirer confirms the job is done** (`7700`). A worker's "Mark as done" only stamps
  `done_reported_at`; the hirer gets "Is the work finished?" (`JobDoneCheckPrompt`): *Yes* →
  completed (reviews, alerts); *Not yet* → the report is cleared and the worker told
  (`done_not_yet`). No answer in **3 days** → completes by itself (cron
  `complete-reported-jobs`). Old Android builds that send `completed` from the worker are turned
  into a report.
- You can't hire yourself (`no_self_hire`).

**Alerts:** `request`, `accepted`, `declined`, `confirmed`, `completed`, `cancelled`,
`done_check`, `done_not_yet`.
**Built in:** `0000`, `0600`, `1000`, `2000`–`2200`, `7700`.

---

## 11. My Work

**What it does.** `/work` is the hub for your own jobs; `/jobs` is only for browsing and
posting. Two sides, chosen with `?role=`:

| Work I do (`worker`) | Work I gave (`employer`) |
|---|---|
| Active (Needs you first) | Active (Needs you first) |
| My offers on posts | My posts |
| History | History |

`src/lib/work.ts` (`stepOf`) works out where each job stands for you and whether it's waiting on
you, which drives the list it sits in, the line under its title and the banner on its sheet.
The calls reminder (2 or fewer direct calls left) shows here and on Home.

---

## 12. Availability calendar

Workers mark free days (`availability`). Search can filter by a day and "available only".
Confirming a job books that day; an early finish frees the rest of it. Dates are shown in BS by
default. **Where:** Profile → Calendar (`AvailabilityCalendar`). **Built in:** `0000`, `2000`.

---

## 13. Reviews

One review per reviewer per job, both sides, after completion (`ReviewDialog`). A trigger keeps
`profiles.rating` and `rating_count` in step. A call deal's rating waits until the worker
confirms the deal (or 7 days pass), and is dropped if staff settle a dispute as "no deal".
No phone numbers or emojis in comments. **Built in:** `0000`, `0100`, `6800`, `8200`, `8400`.

---

## 14. Calls, "Who can call me" and call deals

**Who can call me** (`profiles.call_permission`, asked at sign-up, changeable in Settings):

| Choice | Who can see your number and call |
|---|---|
| `everyone` (**default**) | Any signed-in member |
| `friends` | Accepted friends, plus anyone with a pending, accepted, confirmed or completed work request with you (either direction) |
| `accepted_work` | Only the other side of an accepted, confirmed or completed job. Friends too are blocked |

`nobody` was retired, and every member was moved to `everyone` on 31 Oct 2026 (`8700`). The same
rule (`can_call`) decides who sees your **payment details** and who can **log a call** to you.

**Call tracking.** Each tap on a profile's Call button is logged (`log_call`, only if you may
call them). Back in the app, the caller is asked about their newest call: *"Did you have a deal
with <name>?"*

| Answer | Result |
|---|---|
| Deal | A `call_deals` row: skill, agreed amount (optional, at most Rs 5,00,000) and day, then a review |
| Still discussing | Asked again in 2 days |
| No | Done |
| (back within a few seconds) | Treated as a mis-tap, never asked |

The worker is asked to confirm a reported deal. No answer in **7 days** → it counts (cron
`confirm-call-deals`). If the worker says it didn't happen, it's **disputed**: staff settle it
once at `/staff/deals`, as *counted* (confirmed, rating posted) or *no deal* (out of every
count, rating dropped). Both people are told either way. Staff can also remove a made-up deal.
**There is no Duleko fee on call deals.**

**Data/API:** `contact_calls`, `call_deals`; `log_call`, `call_to_ask_about`, `answer_call`,
`my_call_deals_to_confirm`, `respond_call_deal`, `recent_call_deals`, `remove_call_deal`,
`staff_call_deals`, `settle_call_deal`. **Code:** `src/lib/call-tracking.ts`,
`components/duleko/calls/`. **Built in:** `4300`, `4400`, `6800`, `6900`, `8400`, `8700`.

---

## 15. Chat

**What it does.** Realtime 1:1 chat (`/chats`, `/chat/$otherId`): quoted replies, edits (sender
only, within 15 minutes, never after an unsend), unsend, reactions, read receipts, a typing
indicator, and online presence.

**Rules**

- Any signed-in member can chat with any other (`2600`); the official accounts in
  `welcome_senders` (Sunil, Sanjay) can always be replied to.
- **Messages containing a phone number are rejected** (`PHONE_NUMBER_NOT_ALLOWED`), so the call
  rule can't be dodged. Emojis are allowed in chat.
- Chat emails only go out when the person hasn't been seen for 3 minutes, at most one per sender
  per 15 minutes.

**Realtime:** `conversations:<profile>`, `messages:<pair>`, `typing:<profile>` (broadcast into
the recipient's own channel). **Built in:** `1300`–`1600`, `2600`, `2700`, `4300`.

---

## 16. Friends

Friend requests and accepted friends (`friendships`, `/friends`). Friends matter for the
`friends` call setting. Alerts: `friend_request`, `friend_accepted`. Blocking was replaced by
friends in `0800`; the old `blocked_users` table is unused.

---

## 17. Alerts: in-app, email, SMS, phone

Database triggers write every alert into `notifications`, in English and Nepali
(`title_en/ne`, `body_en/ne`). From there:

| Channel | How | Default |
|---|---|---|
| In-app | Realtime into the Alerts tab and the unread badge | Always |
| Email | Outbox `notification_deliveries` → `send-notifications` (every minute) → Brevo | On; stops at `email_daily_limit` (280) a day, rest marked `skipped` |
| SMS | Same outbox → Sparrow or Twilio, only kinds in `app_settings.sms_kinds` | Off per member, and off entirely unless `SMS_PROVIDER` is set |
| Android phone alert | The app's `PhoneAlertsWorker` calls `device_alerts(key)` every 15 minutes and soon after the app is left | On once the phone is registered |

Tapping an alert, in the list or in the phone's notification bar, opens the same screen
(`src/lib/notification-target.ts`). Stuck deliveries are requeued after 10 minutes
(`requeue_stuck_deliveries`). The 29 alert kinds are listed in [Database](03-database.md#alert-kinds).

**Built in:** `0100`, `1400`, `2500`, `5200`, `5300`, `7000`, `7100`.

---

## 18. Notice board

Staff publish notices with an optional image (`/notices`, `/notices/$noticeId`); every member
gets a `notice` alert and email. **Data:** `notices`, `notices` bucket. **Built in:** `5000`.

---

## 19. Payment details

**What it does.** Members show how they take payment: a bank account at one of Nepal's 20
commercial or 16 development banks (or another bank typed in) with its number and/or payment
QR, or an eSewa / Khalti wallet. Up to **five**, one primary. Rows with no profile are Duleko's
own official accounts, managed by admins.

**Who sees them:** the other side of an accepted, confirmed or completed job, and anyone who may
call the owner (`can_see_payment_methods`). **Duleko never moves money itself.**

**Where:** Profile → Payments, a job's sheet. **Data:** `payment_methods`, `payments` bucket.
**Code:** `src/lib/banks.ts`, `components/duleko/payments/`. **Built in:** `5600`, `5700`.

---

## 20. Worker plans

Workers choose a yearly plan; **hiring is always free**. Plans replaced Duleko's fee on jobs on
20 Dec 2026 (`9000`).

| Plan | Price a year | Direct calls a year | Also |
|---|---|---|---|
| Free | Rs 0 | 5 | Profile and service listings |
| Standard | Rs 500 | 100 | Plan badge on profile and cards |
| Premium | Rs 1,000 | Unlimited | Badge, listed first in search and skill lists, featured on Home |

**Rules**

- A **direct call** is each different person who taps Call on a worker, counted once per plan
  year (`contact_calls.counts_for_plan`). Not counted: staff, calls to someone who has
  "Show me as a worker" off, accepted friends, the two sides of an accepted/confirmed/completed
  job, and mis-taps (`short`).
- At the limit, **new callers see Request** instead of the number: `can_call_now` gates
  `profile_contacts` and payment details. People who already called this year keep Call.
- A paid plan runs **one year from activation**, then the worker is back on Free (alerts 7 days
  before and on the day, cron `plan-reminders`). The same plan again adds a year from its end;
  a different plan replaces the current one at once. Free counts over the last 12 months.
- Each referral gives **both sides 5 more calls** this plan year (`referral_bonus_calls`).
- Plans are bought **on the website only**, in three steps: scan Duleko's official QR (or save
  it and pick it from the gallery in eSewa, Khalti or a bank app) and pay; add the screenshot
  (the transaction ID is optional); send it to the team (`plan_payments`). The dialog then says
  the team is checking it. An admin confirms it at `/staff/plans` and the plan starts. Only
  Duleko accounts with a QR are offered; with none, the dialog says the official QR will be
  available soon.
- When a plan starts the member gets an alert, a phone alert in the app and an email: "Your
  Standard plan is on … runs until 4 Poush 2084" ("A year added …" for a renewal; `9100`).
  The Android app shows the plan and calls left with **no prices, QR or pay links**: Nepal has
  no Google Play merchant support and Play bans pointing to other payment methods.
- Admins can also set anyone's plan for payments made another way (`staff_set_plan`).
- **Staff see every payment in full** (`9200`): a Details sheet on each payment holds the
  amount and plan, when it was sent, the method and the Duleko account it went into, the
  transaction ID and note, the screenshot full size, the member (membership ID, phone, email,
  place, joined, ID checked, working or hiring), their plan now and what confirming would do
  (starts now, adds a year, or replaces another plan), who checked it and why not, and all
  their plan payments. Admins confirm or turn it down from the sheet. **Checked payments**
  lists the answered ones, newest first.
- **Subscriptions** on Staff plans: how many members are on Standard and Premium now, and
  everyone who took a plan, grouped as Standard, Premium and Ended. Each says when it started
  (date and time), until when, and who approved it: the admin who confirmed the payment and
  the amount, or the staff member who set it (with their note, such as "Paid cash").
- **The fee ended** when `9000` ran: no new charges, no block on accepting work, and unpaid
  charges were waived (`fee_charges.waived`). Confirmed fee payments stay as they were.

**Where:** `/plans` (member; `/fees` redirects), `/staff/plans` (staff; `/staff/fees`
redirects), the calls reminder on Home and Work, the badge on cards, rows and profiles, the
Featured workers row on Home. **API:** `plan_account`, `plan_of`, `staff_plan_overview`,
`staff_set_plan`, `staff_plan_payment`, `staff_plan_subscriptions`, `search_workers(p_plan)`. **Code:** `src/lib/plans.ts`,
`hooks/use-plan-account.ts`, `components/duleko/payments/Plan*.tsx`, `StaffPaymentDetails.tsx`. **Alerts:** `plan`,
`plan_review`. **Built in:** `5600` (the old fee), `9000`, `9100`, `9200`.

---

## 21. Referral codes

Every member has a code: the first four English letters of their name plus a number (`SANJ42`),
or `DULE42` for names with fewer than four English letters. Issued by the database, never
changed. Invite links look like `duleko.com/?ref=SANJ42` (stored on the device until sign-up).

Joining with a code gives **the new member and the inviter 5 more direct calls each** for their
current plan year (`9000`; it was one free job before the fee ended), for every referral, with no cap. A code can be added up to **7 days** after joining, once, and
never your own. **Where:** setup step 1, Profile → Settings → Invite friends. **API:**
`apply_referral`, `my_referral`, `free_jobs_for`. **Alert:** `referral`. **Built in:** `7900`.

---

## 22. Membership ID and ID card

Every member gets a permanent membership number (`DLK-26AA0001` style, numbered per sign-up
year, admins first) and a downloadable Professional ID card with a QR code
(`src/lib/profileCard.ts`, `use-download-card.ts`). **Built in:** `4900`, `5100`.

---

## 23. Clean text: no phone numbers or emojis

Names, bios, skills, job posts, offers, work requests and reviews may not contain a phone number
or an emoji. A phone number is 9+ digits in a row (Latin or Nepali), allowing spaces, dots,
dashes, slashes, brackets and `+` between them, so prices and years pass. The app checks as you
type (`src/lib/text-rules.ts`); triggers check again (`TEXT_HAS_PHONE`, `TEXT_HAS_EMOJI`, with
the column as the hint). Only changed fields are checked, so old rows still load. Not covered:
chats (they have their own phone-number rule), reports, payment notes and contact fields.
**Built in:** `8200`.

---

## 24. Staff tools

Staff are rows in `staff_roles`. All three tiers (`moderator`, `admin`, `technical_admin`) pass
`is_staff()`; admin-only actions check `is_admin_or_above()`.

| Where | What | Tier |
|---|---|---|
| Profile → **Staff** tab | Everything in one place; "Duleko in numbers" with Last 30 days / All time | all |
| `/staff/verify` | ID and certificate checks | all |
| `/staff/activity` and its detail pages | Numbers, the rows behind each, every record in full | all |
| `/staff/deals` | Disputed / waiting / settled / all call deals, paged 20 at a time | all |
| `/staff/changes` | Name and age change requests: approve and change, or reject with a reason | all |
| `/staff/plans` | Plan payments to check, who is on a paid plan, change a member's plan | admin to confirm or change |
| `/staff/investors` | Investor messages; mark replied | all |
| `/moderation` | Reports; suspend and unsuspend members | admin for suspensions |
| `/notices` | Publish notices | staff |
| A post's menu | Edit, take down, delete with a reason | all |
| A profile's menu | See an approved ID, remove a badge | all |
| `set_public_stats` | Show or hide numbers on the website | admin |

Suspended members are stopped by `is_profile_suspended()` checks (`ACCOUNT_SUSPENDED`).
**Built in:** `3500`, `5000`, `5600`, `6300`, `6900`, `7200`–`7500`, `7800`, `8400`, `8500`, `9400`.

---

## 25. Activity numbers

| Number | Counts |
|---|---|
| Calls | Taps on Call, minus mis-taps |
| Accepted | Work requests accepted (accepted, confirmed or completed) |
| Completed | Completed requests + call deals that count |
| Reviews | Reviews written |
| Repeat | People who got work done 2+ times |
| Active | Members who opened the app in the last 30 days |
| Deals (NPR) | Money in those jobs (each call deal capped at Rs 5,00,000) |
| Verified | Members with the verified badge (staff only) |
| Disputed | Call deals waiting for staff to settle (staff only) |

Staff see exact numbers (`activity_stats`) and can tap any for its rows (`activity_list`) and
any row for its full record (`activity_item`). The website gets the same numbers rounded down
("120+") through `public_activity_stats`, **only while an admin has switched them on**
(`public_stats_visible`, off at first). **Built in:** `6900`, `7500`, `7800`, `8400`.

---

## 26. Investor form

The website footer (Partnerships → Investors) opens `/invest`: name, email, phone, complete
address and a message. Anyone can send it, signed in or not. Each one is saved in
`investor_interests` (staff only), emailed to Duleko's official inbox (`official_email`) with
Reply-To set to the sender, and alerts every staff member (`investor_interest`). Limits: 3 per
email address a day, 40 in all a day. **API:** `submit_investor_interest`,
`staff_investor_interests`, `count_new_investor_interests`, `mark_investor_interest_replied`.
**Built in:** `8500`.

---

## 27. Website

Public pages, prerendered as real HTML for search engines and link previews:
`/` (landing), `/about`, `/about/$slug` (team members), `/mission`, `/motivation`,
`/individuals`, `/businesses`, `/partners`, `/invest`, `/safety`, `/privacy`, `/terms`,
`/registration-policy`. A Download app button sits beside Explore Duleko (hidden inside the
Android app). Social links in the footer. Guests can explore the app without an account.
See [Architecture](02-architecture-and-code.md#website-and-seo).

---

## 28. Languages, dates and theme

- **Languages:** every string is `[English, नेपाली]`, type-checked, split by area
  (`src/lib/i18n*.ts`). Alerts are stored in both languages. Nepali follows the house style
  (तपाईं, साथी, टोली, वैकल्पिक, लगइन).
- **Dates:** Bikram Sambat by default (`src/lib/bs-calendar.ts`, BS 2070–2090), AD as an option
  in Settings. Stored and sent as AD day keys. `public.bs_months` holds the same month table for
  billing.
- **Theme:** light, dark or system, applied in `index.html` before first paint.

---

## 29. Android app extras

- **Phone alerts and launcher badge** without Firebase (see §17).
- Hardware back button goes back instead of exiting; the status bar follows the theme.
- The keyboard never covers what you type (`src/lib/keyboard.ts`).
- Native share sheet for profiles (WhatsApp, Viber, Messenger), clipboard fallback.
- The Professional ID card saves straight into a "Duleko" album in the gallery
  (`GalleryPlugin.java`; Android 10+ needs no permission, 7–9 asks once for storage).
- Terms and policies open in the in-app browser.

---

## 30. Delete my account

The app first removes the member's own uploads through the Storage API (best effort: a leftover
image never blocks closing an account), then `delete_my_account` deletes the auth user, and
everything in `public` follows by cascade. Supabase forbids deleting storage rows from SQL,
which is why the files are the app's job (`2900`). **Where:** Profile → Settings.
**Built in:** `2800`, `2900`.

# 4 · API reference

Everything a client can call: the edge functions, the Postgres RPCs, direct table access, and
Realtime. Plus every error code the server returns.

[← Contents](README.md)

---

## Contents

1. [How clients talk to Duleko](#how-clients-talk-to-duleko)
2. [Edge functions](#edge-functions)
   - [account-auth](#account-auth)
   - [send-notifications](#send-notifications)
   - [sync-brevo-contacts](#sync-brevo-contacts)
3. [RPCs by feature](#rpcs-by-feature)
4. [RPC reference (every app-called function)](#rpc-reference)
5. [Helper and server-only functions](#helper-and-server-only-functions)
6. [Direct table access](#direct-table-access)
7. [Realtime channels](#realtime-channels)
8. [Error codes](#error-codes)
9. [Changing the API safely](#changing-the-api-safely)

---

## How clients talk to Duleko

| Base | `https://<project-ref>.supabase.co` |
|---|---|
| Headers | `apikey: <anon key>`; when signed in, `Authorization: Bearer <user JWT>` |
| Tables | `GET/POST/PATCH/DELETE /rest/v1/<table>` (PostgREST), filtered by RLS |
| RPCs | `POST /rest/v1/rpc/<function>` with named arguments as JSON |
| Edge functions | `POST /functions/v1/<name>` |
| Realtime | `wss://…/realtime/v1` through `supabase-js` channels |
| Storage | `/storage/v1/object/…` through `supabase.storage.from(bucket)` |

In the app, all of this goes through one client (`src/lib/supabase.ts`) and the functions in
`src/lib/queries.ts`:

```ts
// an RPC
const { data, error } = await supabase.rpc("make_job_offer", {
  p_job_post_id: postId,
  p_amount: 1500,
  p_note: "Can start tomorrow",
});

// a table read under RLS
const { data } = await supabase.from("job_posts").select("*").eq("status", "open");

// the edge function
const { data } = await supabase.functions.invoke("account-auth", {
  body: { action: "email_code_send", email, purpose: "signup", lang: "en" },
});
```

**Who can call what.** "Everyone" means the anon key is enough (guests). "Signed in" means a
user JWT is needed. Many signed-in functions also check a role inside (`is_staff()`,
`is_admin_or_above()`) or a relationship (`can_call()`), and raise an error code if the caller
doesn't qualify.

---

## Edge functions

All three live in `supabase/functions/<name>/index.ts` (Deno). `SUPABASE_URL` and
`SUPABASE_SERVICE_ROLE_KEY` are provided by Supabase automatically.

### account-auth

Email codes and 4-digit PINs (migration `8100`), forgotten-PIN resets (`8800`), and confirming
it's you before a name or age change request (`9400`). Called by `src/lib/account-auth.ts`.

| | |
|---|---|
| Deploy | `supabase functions deploy account-auth --no-verify-jwt` (signed-out people call it; signed-in actions check the token themselves) |
| Secrets | `PIN_PEPPER` (≥ 32 chars; **never change it**), `BREVO_API_KEY`, `NOTIFY_EMAIL_FROM` |
| Request | `POST { "action": "<name>", ...fields }` |
| Response | Always **200**: the result, or `{ "error": "<code>", ... }` for the app to word. Only a broken request or a crash is non-200 |
| Tables | `auth_email_codes`, `account_pins`, `pin_reset_requests`, `identity_checks`, the private `kyc` bucket (ID photos under `pin-reset/`), plus `auth.users` through the admin API |

**Actions**

| Action | Signed in? | Body | Success | Notes |
|---|---|---|---|---|
| `email_code_send` | no | `{ email, purpose: "signup" \| "reset", lang: "en" \| "ne" }` | `{}` | Sends a 4-digit code by Brevo, valid 10 min. `signup` refuses an email already in use (`email_taken`); `reset` needs an account (`no_account`) |
| `email_code_verify` | no | `{ email, code }` | `{ token_hash }` | The app redeems `token_hash` with `supabase.auth.verifyOtp` to get a session, then sets the password |
| `pin_sign_up` | no | `{ phone, pin }` | `{ phone, password }` | Creates a phone-only account; the app signs in with the one-time random password |
| `pin_sign_in` | no | `{ phone, pin }` | `{ token_hash }` or `{ phone, password }` | Email accounts get a magic-link token (their password untouched); phone-only accounts get a fresh random password |
| `pin_check` | yes | `{ pin }` | `{ ok: true }` | Confirms the signed-in person's PIN |
| `pin_set` | yes | `{ pin, current_pin?, phone? }` | `{ ok: true }` | Sets or changes a PIN; adding a number to an email/Google account passes `phone` |
| `pin_reset_start` | no | `{ phone }` | `{ route: "email", email_hint }` or `{ route: "staff", needs_id }` | Which way back this number has. `needs_id`: the account passed an ID check |
| `pin_reset_email_send` | no | `{ phone, lang }` | `{ ok: true }` | Mails a `pin_reset` code to the account's email, same limits as other codes |
| `pin_reset_email_verify` | no | `{ phone, code }` | `{ request_id, key }` | Right code: a reset usable for 15 minutes |
| `pin_reset_request` | no | `{ phone, full_name, area, skill, coworker?, id_photo?, lang }` | `{ request_id, key }` | Phone-only accounts ask the team. `id_photo` is a `data:image/...;base64` URL (≤ 3 MB), required when `needs_id`. Replaces the account's last open request; alerts the owner and staff |
| `pin_reset_status` | no | `{ request_id, key }` | `{ status, ready_at, reject_reason, phone }` | `status`: `pending`, `waiting` (approved, inside the wait), `ready`, `rejected`, `cancelled`, `used`, `expired` |
| `pin_reset_finish` | no | `{ request_id, key, pin }` | `{ token_hash }` or `{ phone, password }` | Only when `ready`. Uses the key up, saves the PIN, clears any lock, tells the owner, signs in |
| `identity_code_send` | yes | `{ lang }` | `{}` | Mails a `confirm` code to the signed-in person's confirmed email, for accounts with no PIN or password (`no_email` otherwise). Same limits as other codes |
| `identity_confirm` | yes | `{ method: "pin" \| "password" \| "email_code", pin?, password?, code? }` | `{ ok: true }` | Marks `identity_checks.confirmed_at`; `request_profile_change` needs one from the last 10 minutes and uses it up. PINs use the sign-in lockout; wrong passwords and old 6-digit PINs count in `identity_checks` with the same steps |

**Errors**

| Code | Meaning | Extra fields |
|---|---|---|
| `bad_request`, `method` | Malformed call / not POST | |
| `bad_email`, `bad_phone`, `bad_pin` | Input not valid | |
| `weak_pin` | Too easy: all one digit (`1111`), a straight run up or down (`1234`, `4321`), or a repeated half (`1212`) | |
| `email_taken`, `phone_taken` | Already on another account | |
| `no_account`, `no_pin` | Nothing to sign in to / no PIN set | |
| `code_wrong`, `code_expired`, `code_locked` | Wrong code / used up its 5 tries or 10 minutes / 10 wrong today | `left` |
| `too_soon`, `too_many`, `email_limit` | Asked again too quickly / too many this hour / Brevo's day used up | `wait` (seconds) on `too_soon` |
| `pin_wrong` | Wrong PIN | `left` (tries before a lock) |
| `pin_locked` | Locked after wrong tries | `minutes` |
| `signed_out` | A signed-in action without a valid token | |
| `email_failed`, `busy`, `server` | Provider or server trouble | |
| `no_phone_account` | No account signs in with this number | |
| `use_email` / `use_team` | Asked the team for an account that has an email / the other way round | |
| `reset_details`, `reset_photo`, `id_needed` | Form incomplete / photo unreadable or too big / ID-checked account sent no photo | |
| `reset_too_many` | 3 requests for this number today | |
| `reset_key` | Unknown request or wrong key | |
| `reset_not_ready` | Not approved yet, still waiting, or used up | `status` |
| `password_wrong`, `password_locked` | Wrong password when confirming it's you / locked after wrong tries | `left` / `minutes` |
| `no_password`, `no_email` | No password on this account / no confirmed email to send a code to | |

**Limits:** 5 tries per code; 10 wrong codes a day per email; 5 sends an hour per email; 60
sends an hour overall. PIN lock: 5 wrong → 15 min, 10 → 1 h, 15+ → 1 day. PIN resets: 3 team
requests a day per number, 40 in all; an approved request waits 24 h (0 for an empty account)
and runs out 3 days later; an email-code reset lasts 15 minutes.

### send-notifications

Drains `notification_deliveries` (the email/SMS outbox) and sends each row by Brevo email or by
SMS. Called every minute by pg_cron (`drain-notification-outbox`) through `pg_net`.

| | |
|---|---|
| Deploy | `supabase functions deploy send-notifications` |
| Secrets | `BREVO_API_KEY` (required for email), `NOTIFY_EMAIL_FROM` (default `Duleko <no-reply@duleko.com>`), `SITE_URL` (default `https://www.duleko.com`), `SMS_PROVIDER` (`sparrow` / `twilio` / unset = no SMS), `SPARROW_TOKEN`, `SPARROW_FROM`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` |
| Flow | `claim_notification_deliveries(n)` locks a batch → send each → mark `sent`, `failed` (with `last_error`) or `skipped` |
| Rules | One bad row never stops the batch. When Brevo says the day is used up, emails are `skipped`, not retried. Notice emails carry the notice image and link; investor emails (`8500`) set Reply-To to the sender |
| Stuck rows | `requeue_stuck_deliveries()` puts rows stuck in `sending` for 10+ minutes back in the queue |

### sync-brevo-contacts

Drains `marketing_contact_syncs` and adds each new profile to a Brevo contact list, so
campaigns sent by hand from Brevo reach real members. Called every minute by pg_cron
(`drain-marketing-contact-syncs`).

| | |
|---|---|
| Deploy | `supabase functions deploy sync-brevo-contacts` |
| Secrets | `BREVO_API_KEY` (same key), `BREVO_LIST_ID` (the numeric list id) |
| Attributes | Brevo's default `FIRSTNAME` / `LASTNAME` only, so no setup in Brevo is needed |
| Rules | Each contact has a short timeout so one hung request can't stall the batch; `requeue_stuck_contact_syncs()` retries stuck rows |

---

## RPCs by feature

A map of which function does what. Full signatures are in the [reference](#rpc-reference) below.

| Feature | Everyone | Signed-in member | Staff |
|---|---|---|---|
| Sign-in | `phone_account_exists`, `phone_pin_length` | `my_pin` | |
| Search and Home | `search_workers`, `skill_counts`, `map_area_counts` | `map_people` | |
| Places | | `engagement_places` | |
| Job board | | `make_job_offer`, `withdraw_job_offer`, `choose_job_offer`, `close_job_post` | `staff_edit_job_post`, `staff_close_job_post`, `staff_delete_job_post` |
| Calls and deals | | `log_call`, `call_to_ask_about`, `answer_call`, `my_call_deals_to_confirm`, `respond_call_deal` | `recent_call_deals`, `remove_call_deal`, `staff_call_deals`, `settle_call_deal` |
| Verification | | `submit_kyc` | `review_kyc`, `review_certificate` |
| Plans | `plan_of` | `plan_account` (own) | `plan_account` (anyone), `staff_plan_overview`, `staff_set_plan` (admin) |
| Referrals | | `apply_referral`, `my_referral` | |
| Activity | `public_activity_stats` | | `activity_stats`, `activity_list`, `activity_item`, `set_public_stats` (admin) |
| Investors | `submit_investor_interest` | | `staff_investor_interests`, `count_new_investor_interests`, `mark_investor_interest_replied` |
| Phone alerts | `device_alerts`, `unregister_alert_device` | `register_alert_device` | |
| Accounts | | `delete_my_account` | `suspend_profile`, `unsuspend_profile` (admin) |

---

## RPC reference

Generated from the migrations: the latest signature, return shape, who may call it, every
migration that defined it, and the exact place in the app that calls it.

<!-- GEN:rpcs -->
62 functions are called by the app or the Android background job.

#### `activity_item`

```sql
activity_item(p_type text,
    p_id uuid)
returns jsonb
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 7500 → 8400 (latest `8400`) |
| Called from | `src/lib/queries.ts` → `getActivityItem` |
| Notes from the SQL | activity_item: a deal now carries how staff settled it. Same as 7500 otherwise. |

#### `activity_list`

```sql
activity_list(p_kind text,
    p_since timestamptz default null)
returns jsonb
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 7500 → 7800 (latest `7800`) |
| Called from | `src/lib/queries.ts` → `listActivity` |
| Notes from the SQL | Staff: the rows behind one number (at most 300, newest first). Every row: { type, id, at, from, to, skill_id, amount, status, title, rating, comment, times } type call \| request \| deal \| review \| person from caller / hirer / reviewer / the person to callee / worker / the one reviewed times repeat customers: how many jobs |

#### `activity_stats`

```sql
activity_stats()
returns jsonb
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 6900 → 8400 (latest `8400`) |
| Called from | `src/lib/queries.ts` → `getActivityStats` |
| Notes from the SQL | activity_stats: "disputed" now means "waiting for staff" Same as 6900 otherwise. |

#### `answer_call`

```sql
answer_call(p_call uuid,
    p_outcome text,
    p_skill text default null,
    p_amount numeric default null,
    p_rating integer default null,
    p_comment text default null)
returns uuid
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 6800 (latest `6800`) |
| Called from | `src/lib/queries.ts` → `answerCall` |
| Notes from the SQL | answer_call: the caller's answer. For a deal, the details too; the worker is then asked to confirm. Returns the deal's id (or null). |

#### `apply_referral`

```sql
apply_referral(p_code text)
returns jsonb
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 7900 → 9000 (latest `9000`) |
| Called from | `src/lib/queries.ts` → `applyReferral` |
| Notes from the SQL | 5. Referrals: calls instead of a free job |

#### `call_to_ask_about`

```sql
call_to_ask_about()
returns table ( call_id uuid, called_at timestamptz, person_id uuid, full_name text, avatar_url text, skills jsonb )
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 6800 (latest `6800`) |
| Called from | `src/lib/queries.ts` → `getCallToAsk` |
| Notes from the SQL | call_to_ask_about: the one call to ask "did you have a deal?" about - my newest call, if it's still unanswered (or "still discussing" and due again), at least 30 seconds old and at most 14 days. |

#### `cancel_pin_reset`

```sql
cancel_pin_reset(p_id uuid)
returns void
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 8800 (latest `8800`) |
| Called from | `src/lib/queries.ts` → `cancelMyPinReset` |

#### `cancel_profile_change`

```sql
cancel_profile_change(p_id uuid)
returns void
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 9400 (latest `9400`) |
| Called from | `src/lib/profile-changes.ts` → `cancelProfileChange` |
| Notes from the SQL | The member takes back a request nobody has decided yet. |

#### `choose_job_offer`

```sql
choose_job_offer(p_offer_id uuid)
returns uuid
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 5800 → 6100 (latest `6100`) |
| Called from | `src/lib/queries.ts` → `chooseJobOffer` |
| Notes from the SQL | Choosing an offer: the work request still carries the place, now read from the private table. Otherwise as in 5800. |

#### `close_job_post`

```sql
close_job_post(p_job_post_id uuid)
returns void
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 5800 (latest `5800`) |
| Called from | `src/lib/queries.ts` → `closeJobPost` |

#### `community_people`

```sql
community_people(p_query text default null,
    p_district text default null,
    p_kind text default null,
    p_limit integer default 30,
    p_offset integer default 0)
returns table ( id uuid, full_name text, avatar_url text, district text, municipality text, offers_work boolean, is_verified boolean, staff_role text, skill_verified boolean, skills jsonb, is_friend boolean )
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 8900 (latest `8900`) |
| Called from | `src/lib/queries.ts` → `listCommunity` |
| Notes from the SQL | The Duleko community: everyone, for members only |

#### `count_new_investor_interests`

```sql
count_new_investor_interests()
returns integer
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 8500 (latest `8500`) |
| Called from | `src/lib/queries.ts` → `countNewInvestorInterests` |
| Notes from the SQL | How many wait for a reply - the count on Profile > Staff. |

#### `count_pin_resets_waiting`

```sql
count_pin_resets_waiting()
returns integer
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 8800 (latest `8800`) |
| Called from | `src/lib/queries.ts` → `countPinResetsWaiting` |
| Notes from the SQL | How many wait for staff - the count on Profile > Staff. |

#### `count_profile_changes_waiting`

```sql
count_profile_changes_waiting()
returns integer
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 9400 (latest `9400`) |
| Called from | `src/dev-harness.ts`<br>`src/lib/profile-changes.ts` → `countProfileChangesWaiting` |

#### `decide_pin_reset`

```sql
decide_pin_reset(p_id uuid,
    p_approve boolean,
    p_reason text default null)
returns void
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 8800 (latest `8800`) |
| Called from | `src/lib/queries.ts` → `decidePinReset` |
| Notes from the SQL | decide_pin_reset: staff approve or reject |

#### `decide_profile_change`

```sql
decide_profile_change(p_id uuid,
    p_approve boolean,
    p_reason text default null,
    p_note text default null)
returns void
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 9400 (latest `9400`) |
| Called from | `src/lib/profile-changes.ts` → `decideProfileChange` |
| Notes from the SQL | decide_profile_change: staff approve (the profile changes now) or reject with a reason. 'other' needs a note, which the member reads. |

#### `delete_my_account`

```sql
delete_my_account()
returns void
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 2800 → 2900 (latest `2900`) |
| Called from | `src/lib/queries.ts` → `deleteMyAccount` |

#### `device_alerts`

```sql
device_alerts(p_key text)
returns json
```

| | |
|---|---|
| Who can call | everyone |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 5300 (latest `5300`) |
| Called from | `android/app/src/main/java/com/duleko/app/PhoneAlertsWorker.java` → `doWork` |
| Notes from the SQL | What the background job asks for Unread alerts since the last ask, oldest first, in the member's own language, plus the unread total. Returns null for an unknown key (the phone was signed out elsewhere) so the job stays quiet. Each ask looks 5 minutes further back than the last one, so an alert committed a moment late isn't skipped; the phone remembers which ids it has shown and drops repeats. |

#### `engagement_places`

```sql
engagement_places(p_engagement_id uuid)
returns table (kind text, lat double precision, lng double precision, is_shop boolean)
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 6100 (latest `6100`) |
| Called from | `src/lib/queries.ts` → `engagementPlaces` |
| Notes from the SQL | 4 + 5. Exact places inside a job, for the two people in it: 'job' the post's exact pin, if the request came from a post - while it is waiting, accepted or confirmed 'person' the other person's saved place - once accepted, until done |

#### `log_call`

```sql
log_call(p_target uuid)
returns uuid
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 6800 → 9000 (latest `9000`) |
| Called from | `src/lib/queries.ts` → `logCall` |
| Notes from the SQL | log_call: a tap on Call. Returns the call's id. |

#### `make_job_offer`

```sql
make_job_offer(p_job_post_id uuid,
    p_amount numeric,
    p_note text default null)
returns public.job_offers
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 5800 → 7000 (latest `7000`) |
| Called from | `src/lib/queries.ts` → `makeJobOffer` |
| Notes from the SQL | Making, changing and withdrawing an offer One call both sends a first offer and changes it later (or sends it again after withdrawing). The poster hears about a new offer and about a changed price, not about a note-only edit. |

#### `map_area_counts`

```sql
map_area_counts(p_south double precision,
    p_west double precision,
    p_north double precision,
    p_east double precision,
    p_skill text default null)
returns table ( lat double precision, lng double precision, people integer, district text, municipality text )
```

| | |
|---|---|
| Who can call | everyone |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 6100 → 6200 → 8900 (latest `8900`) |
| Called from | `src/lib/queries.ts` → `mapAreaCounts` |
| Notes from the SQL | 1. What guests see instead: a count per ~5 km square, at its middle, named after the municipality (or district) most of those people are in. |

#### `map_people`

```sql
map_people(p_south double precision,
    p_west double precision,
    p_north double precision,
    p_east double precision,
    p_skill text default null,
    p_limit integer default 300)
returns table ( id uuid, full_name text, avatar_url text, rating numeric, rating_count integer, is_available boolean, is_verified boolean, staff_role text, skills jsonb, lat double precision, lng double precision, exact boolean, skill_verified boolean )
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 5900 → 6100 → 8300 → 8900 (latest `8900`) |
| Called from | `src/lib/queries.ts` → `mapPeople` |
| Notes from the SQL | 1. The map's people - members only. `exact` now means "a shop". |

#### `mark_investor_interest_replied`

```sql
mark_investor_interest_replied(p_id uuid,
    p_replied boolean default true)
returns void
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 8500 (latest `8500`) |
| Called from | `src/lib/queries.ts` → `markInvestorInterestReplied` |
| Notes from the SQL | Staff: someone answered it (or, p_replied false, undo that). |

#### `my_call_deals_to_confirm`

```sql
my_call_deals_to_confirm()
returns table ( deal_id uuid, person_id uuid, full_name text, avatar_url text, skill jsonb, amount numeric, deal_date date, confirm_by timestamptz )
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 6800 (latest `6800`) |
| Called from | `src/lib/queries.ts` → `listCallDealsToConfirm` |
| Notes from the SQL | my_call_deals_to_confirm: deals waiting on me, as the worker. |

#### `my_pin`

```sql
my_pin()
returns jsonb
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 8100 (latest `8100`) |
| Called from | `src/lib/account-auth.ts` → `getMyPin` |
| Notes from the SQL | The signed-in person's sign-in number and PIN length, or null. |

#### `my_pin_resets`

```sql
my_pin_resets()
returns table (id uuid, status text, created_at timestamptz, ready_at timestamptz)
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 8800 (latest `8800`) |
| Called from | `src/lib/queries.ts` → `listMyPinResets` |
| Notes from the SQL | The owner's side: see open requests on your account, and cancel one. |

#### `my_referral`

```sql
my_referral()
returns jsonb
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 7900 (latest `7900`) |
| Called from | `src/lib/queries.ts` → `getMyReferral` |
| Notes from the SQL | Member: my code, how many joined with it, who invited me |

#### `my_sign_in_methods`

```sql
my_sign_in_methods()
returns jsonb
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 9400 (latest `9400`) |
| Called from | `src/dev-harness.ts`<br>`src/lib/profile-changes.ts` → `getMySignInMethods` |
| Notes from the SQL | Which ways this account can confirm it's them pin_length: 4, or 6 for an older phone PIN, or null. password: an email account with a password (Google and phone-only accounts have none they know). email_hint: a confirmed email a code can go to, half hidden. |

#### `phone_account_exists`

```sql
phone_account_exists(p_phone text)
returns boolean
```

| | |
|---|---|
| Who can call | everyone |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 6000 → 8100 (latest `8100`) |
| Called from | `src/lib/phone-auth.ts` → `phoneAccountExists` |
| Notes from the SQL | Is this number already on a Duleko account? (6000, plus account_pins.) |

#### `phone_pin_length`

```sql
phone_pin_length(p_phone text)
returns int
```

| | |
|---|---|
| Who can call | everyone |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 8100 (latest `8100`) |
| Called from | `src/lib/account-auth.ts` → `phonePinLength` |
| Notes from the SQL | How many PIN boxes to show for a number on the sign-in screen. Says no more than phone_account_exists already does. |

#### `plan_account`

```sql
plan_account(p_profile uuid default null)
returns jsonb
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 9000 (latest `9000`) |
| Called from | `src/lib/queries.ts` → `getPlanAccount` |
| Notes from the SQL | A member's own plan (no argument), or anyone's for staff. |

#### `plan_of`

```sql
plan_of(p uuid)
returns text
```

| | |
|---|---|
| Who can call | everyone |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 9000 → 9300 (latest `9300`) |
| Called from | `src/lib/queries.ts` → `getPlanOf` |
| Notes from the SQL | 'free', 'standard' or 'premium'. Anyone may ask: the plan shows as a badge, and Premium is listed first. |

#### `public_activity_stats`

```sql
public_activity_stats()
returns jsonb
```

| | |
|---|---|
| Who can call | everyone |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 6900 → 7800 (latest `7800`) |
| Called from | `src/lib/queries.ts` → `getPublicActivityStats` |

#### `recent_call_deals`

```sql
recent_call_deals(p_limit integer default 30)
returns table ( deal_id uuid, status text, amount numeric, deal_date date, created_at timestamptz, skill_id text, hirer_id uuid, hirer_name text, worker_id uuid, worker_name text )
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 6900 (latest `6900`) |
| Called from | `src/lib/queries.ts` → `listRecentCallDeals` |
| Notes from the SQL | Staff: the latest call deals, to look over, and to remove a made-up one. |

#### `register_alert_device`

```sql
register_alert_device(p_key text)
returns void
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 5300 (latest `5300`) |
| Called from | `src/lib/phone-alerts.ts` → `startPhoneAlerts` |
| Notes from the SQL | After sign-in. A phone belongs to whoever signed in on it last, and starts from now - nothing from before it was set up. |

#### `remove_call_deal`

```sql
remove_call_deal(p_deal uuid)
returns void
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 6900 (latest `6900`) |
| Called from | `src/lib/queries.ts` → `removeCallDeal` |

#### `request_profile_change`

```sql
request_profile_change(p_field text,
    p_value text,
    p_reason text,
    p_note text,
    p_doc_type text,
    p_front text,
    p_back text default null)
returns uuid
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 9400 (latest `9400`) |
| Called from | `src/dev-harness.ts`<br>`src/lib/profile-changes.ts` → `sendProfileChange` |
| Notes from the SQL | request_profile_change: send a request p_field 'full_name' or 'age'. The photos are uploaded to the 'kyc' bucket first, in the member's own folder. Needs an identity check from the last 10 minutes, and uses it up. |

#### `respond_call_deal`

```sql
respond_call_deal(p_deal uuid,
    p_agree boolean)
returns void
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 6800 (latest `6800`) |
| Called from | `src/lib/queries.ts` → `respondCallDeal` |
| Notes from the SQL | respond_call_deal: the worker says yes (it counts now, and the rating is posted) or no (disputed: it never counts). |

#### `review_certificate`

```sql
review_certificate(p_certificate uuid,
    p_approve boolean,
    p_skill text default null,
    p_reason text default null,
    p_note text default null)
returns void
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 8300 (latest `8300`) |
| Called from | `src/lib/queries.ts` → `reviewCertificate` |
| Notes from the SQL | review_certificate: staff approve (for a skill) or reject (with a reason) |

#### `review_kyc`

```sql
review_kyc(p_submission uuid,
    p_approve boolean,
    p_reason text default null,
    p_note text default null)
returns void
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 6300 (latest `6300`) |
| Called from | `src/lib/queries.ts` → `reviewKyc` |
| Notes from the SQL | review_kyc: staff approve (gives the badge) or reject (with a reason) |

#### `search_workers`

```sql
search_workers(p_skill text default null,
    p_query text default null,
    p_province text default null,
    p_district text default null,
    p_municipality text default null,
    p_day date default null,
    p_available_only boolean default false,
    p_sort text default 'relevance',
    p_limit integer default 30,
    p_offset integer default 0,
    p_lat double precision default null,
    p_lng double precision default null,
    p_near_province text default null,
    p_near_district text default null,
    p_plan text default null)
returns table ( id uuid, full_name text, about text, avatar_url text, province text, district text, municipality text, ward integer, locality text, is_available boolean, rating numeric, rating_count integer, skills jsonb, free_on_day boolean, match_score integer, distance_km numeric, is_verified boolean, staff_role text, skill_verified boolean, plan text )
```

| | |
|---|---|
| Who can call | everyone |
| Runs as | the caller, under RLS |
| Defined in | 0300 → 1100 → 3500 → 5900 → 6100 → 6500 → 8300 → 8900 → 9000 (latest `9000`) |
| Called from | `src/lib/queries.ts` → `searchWorkers` |
| Notes from the SQL | 1 + 3. search_workers: unchanged, except that distances (and "nearest") are for signed-in members only - a guest could otherwise work out the squares from a few distances - and come in whole kilometres. |

#### `set_public_stats`

```sql
set_public_stats(p_visible boolean)
returns void
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 6900 (latest `6900`) |
| Called from | `src/lib/queries.ts` → `setPublicStats` |
| Notes from the SQL | Admins: show or hide the website's numbers. |

#### `settle_call_deal`

```sql
settle_call_deal(p_deal uuid,
    p_count boolean,
    p_note text default null)
returns void
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 8400 (latest `8400`) |
| Called from | `src/lib/queries.ts` → `settleCallDeal` |
| Notes from the SQL | settle_call_deal: staff decide a dispute, once |

#### `skill_counts`

```sql
skill_counts(p_district text default null)
returns table (skill_id text, worker_count bigint)
```

| | |
|---|---|
| Who can call | everyone |
| Runs as | the caller, under RLS |
| Defined in | 0300 → 8900 (latest `8900`) |
| Called from | `src/lib/queries.ts` → `skillCounts` |
| Notes from the SQL | Counts for the home screen: how many workers per skill nearby |

#### `staff_call_deals`

```sql
staff_call_deals(p_view text default 'disputed',
    p_since timestamptz default null,
    p_limit integer default 20,
    p_offset integer default 0)
returns table ( deal_id uuid, status text, amount numeric, deal_date date, created_at timestamptz, skill_id text, hirer_id uuid, hirer_name text, hirer_photo text, worker_id uuid, worker_name text, worker_photo text, rating integer, comment text, confirm_by timestamptz, worker_answered_at timestamptz, settlement text, settled_at timestamptz, settled_by_name text, settle_note text, total bigint )
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | the caller, under RLS |
| Defined in | 8400 (latest `8400`) |
| Called from | `src/lib/queries.ts` → `listStaffCallDeals` |

#### `staff_close_job_post`

```sql
staff_close_job_post(p_job_post_id uuid,
    p_reason text)
returns void
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 7200 → 7300 → 7400 (latest `7400`) |
| Called from | `src/lib/queries.ts` → `staffCloseJobPost` |

#### `staff_delete_job_post`

```sql
staff_delete_job_post(p_job_post_id uuid,
    p_reason text)
returns void
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 7200 → 7300 → 7400 (latest `7400`) |
| Called from | `src/lib/queries.ts` → `staffDeleteJobPost` |

#### `staff_edit_job_post`

```sql
staff_edit_job_post(p_job_post_id uuid,
    p_title text,
    p_details text,
    p_budget_min numeric,
    p_budget_max numeric,
    p_reason text)
returns void
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 7200 → 7300 → 7400 (latest `7400`) |
| Called from | `src/lib/queries.ts` → `staffEditJobPost` |
| Notes from the SQL | The three actions |

#### `staff_investor_interests`

```sql
staff_investor_interests(p_view text default 'new',
    p_limit integer default 20,
    p_offset integer default 0)
returns table ( id uuid, full_name text, email text, phone text, address text, message text, lang text, profile_id uuid, created_at timestamptz, replied_at timestamptz, replied_by_name text, total bigint )
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 8500 (latest `8500`) |
| Called from | `src/lib/queries.ts` → `listStaffInvestorInterests` |
| Notes from the SQL | staff_investor_interests: the Investors screen p_view 'new' (not replied yet, oldest first) or 'all' (newest first), one page at a time, every row carrying the view's total for the pager. |

#### `staff_pin_resets`

```sql
staff_pin_resets(p_view text default 'waiting',
    p_limit integer default 20,
    p_offset integer default 0)
returns 
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | the caller, under RLS |
| Defined in | 8800 (latest `8800`) |
| Called from | `src/lib/queries.ts` → `listStaffPinResets` |
| Notes from the SQL | staff_pin_resets: the PIN resets screen p_view 'waiting' (staff requests not decided yet, oldest first) or 'all' (every reset, email ones too, newest first). Each row carries what the account really holds, to compare with the answers. |

#### `staff_plan_overview`

```sql
staff_plan_overview()
returns jsonb
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 9000 (latest `9000`) |
| Called from | `src/lib/queries.ts` → `getStaffPlanOverview` |
| Notes from the SQL | Staff: how many on each plan, the paid ones, and payments waiting. |

#### `staff_plan_payment`

```sql
staff_plan_payment(p_payment uuid)
returns jsonb
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 9200 (latest `9200`) |
| Called from | `src/lib/queries.ts` → `getStaffPlanPayment` |

#### `staff_plan_subscriptions`

```sql
staff_plan_subscriptions()
returns jsonb
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 9200 (latest `9200`) |
| Called from | `src/lib/queries.ts` → `listStaffSubscriptions` |
| Notes from the SQL | Subscriptions: everyone who took a plan Every worker_plans row, newest start first: the member, the plan, when it started and ends (or ended early), how it came about (a confirmed payment, or staff), who approved it - the admin who confirmed the payment, or who set it - and the payment's amount. Staff group them by plan, and by now / ended, on Staff plans. |

#### `staff_profile_changes`

```sql
staff_profile_changes(p_view text default 'waiting',
    p_limit integer default 20,
    p_offset integer default 0)
returns 
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | the caller, under RLS |
| Defined in | 9400 (latest `9400`) |
| Called from | `src/dev-harness.ts`<br>`src/lib/profile-changes.ts` → `listStaffProfileChanges` |
| Notes from the SQL | staff_profile_changes: the Profile changes screen p_view 'waiting' (oldest first) or 'all' (newest first). Each row has the member as they are now, and the ID their badge came from, if any, to hold next to the new document. |

#### `staff_set_plan`

```sql
staff_set_plan(p_profile uuid,
    p_plan text,
    p_note text default null)
returns jsonb
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 9000 → 9100 → 9300 (latest `9300`) |
| Called from | `src/lib/queries.ts` → `staffSetPlan` |
| Notes from the SQL | Copied from 9000; only the alert when a plan is turned on changed. |

#### `submit_investor_interest`

```sql
submit_investor_interest(p_name text,
    p_email text,
    p_phone text,
    p_address text,
    p_message text,
    p_lang text default 'en')
returns void
```

| | |
|---|---|
| Who can call | everyone |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 8500 (latest `8500`) |
| Called from | `src/lib/queries.ts` → `submitInvestorInterest` |
| Notes from the SQL | submit_investor_interest: the form on /invest |

#### `submit_kyc`

```sql
submit_kyc(p_documents jsonb)
returns uuid
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 6300 → 7000 (latest `7000`) |
| Called from | `src/lib/queries.ts` → `submitKyc` |
| Notes from the SQL | submit_kyc: send the documents for checking p_documents: [{ "type": "citizenship", "front": "<path>", "back": "<path>" }, ...] The photos are uploaded to the 'kyc' bucket first; each path must be in the caller's own folder, so nobody can point at someone else's. |

#### `suspend_profile`

```sql
suspend_profile(target_profile_id uuid,
    p_reason text default null)
returns void
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 3500 (latest `3500`) |
| Called from | `src/lib/queries.ts` → `suspendProfile` |
| Notes from the SQL | Suspend / unsuspend - the browser cannot ban a Supabase auth user with the anon key, so (same reasoning, same pattern as delete_my_account in 2800) this runs as the definer and reaches into auth.users directly. banned_until in the future blocks sign-in and token refresh; null lifts it. An existing access token already in hand keeps working until it expires (up to ~1h) - Supabase re-checks the ban on refresh, not on every request, so this is "very soon", not literally instant. |

#### `unregister_alert_device`

```sql
unregister_alert_device(p_key text)
returns void
```

| | |
|---|---|
| Who can call | everyone |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 5300 (latest `5300`) |
| Called from | `src/lib/phone-alerts.ts` → `stopPhoneAlerts` |
| Notes from the SQL | On sign-out. The key alone is enough, so it works even after the session has already expired. |

#### `unsuspend_profile`

```sql
unsuspend_profile(target_profile_id uuid)
returns void
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 3500 (latest `3500`) |
| Called from | `src/lib/queries.ts` → `unsuspendProfile` |

#### `withdraw_job_offer`

```sql
withdraw_job_offer(p_offer_id uuid)
returns void
```

| | |
|---|---|
| Who can call | signed in |
| Runs as | owner (security definer); checks the caller itself |
| Defined in | 5800 (latest `5800`) |
| Called from | `src/lib/queries.ts` → `withdrawJobOffer` |

<!-- /GEN:rpcs -->

---

## Helper and server-only functions

Functions the app doesn't call directly: rule helpers used inside policies and other functions,
server-only functions for edge functions and cron, and text helpers for bilingual alerts.
Trigger functions are listed with their triggers in [Database](03-database.md#every-trigger).

"Who" reads: **everyone / signed in** = explicitly granted; **server only** = revoked from
clients (service role, Auth or cron only); **open by default** = no grant or revoke in the
migrations, so Supabase's default lets any client call it. Every "open by default" function is a
pure calculation or answers only about the caller (`is_staff()`, `can_call(target)`), so nothing
leaks, but a new function that reads other people's data must be revoked or check its caller.

<!-- GEN:internal -->
| Function | Arguments → returns | Who | Latest | Notes from the SQL |
|---|---|---|---|---|
| `account_password_matches` | `(p_user uuid, p_password text)` → `boolean` | service_role | 9400 | For the edge function only: does this password open this email account? |
| `activity_numbers` | `(since timestamptz)` → `jsonb` | server only | 7800 | The numbers since a moment (null = all time). Internal. |
| `activity_person` | `(p_id uuid)` → `jsonb` | server only | 7500 | A person, as the staff pages show them. Internal. |
| `alert_key_hash` | `(p_key text)` → `text` | open by default | 5300 |  |
| `area_coord` | `(v double precision)` → `double precision` | open by default | 6100 | The ~1 km square: the middle of a 0.01 degree cell (about 1.1 km north to south, 1 km east to west in Nepal). Like snap_coord, the same point always lands in the same cell, so asking again never narrows it down. |
| `auth_account_by_phone` | `(p_phone text)` → `table (id uuid, email text, email_confirmed boolean, has_pi…` | service_role | 8800 | The account that signs in with this number: a 4-digit PIN (8100) first, else an old 6-digit phone account (6000). |
| `auth_user_by_email` | `(p_email text)` → `table (id uuid, confirmed boolean)` | service_role | 8100 | The account with this email, if any, and whether the email is confirmed. |
| `auto_complete_reported_jobs` | `()` → `integer` | server only | 7700 | A report the hirer never answers completes the job after three days. |
| `auto_confirm_call_deals` | `()` → `integer` | server only | 6800 | After 7 days without an answer from the worker, a deal counts. Run hourly by pg_cron (below); safe to run any time. |
| `bank_name_of` | `(code text)` → `text` | open by default | 5700 | The names recorded with a fee payment, now covering the development banks. |
| `bs_date_text` | `(d date, lang text default 'en')` → `text` | open by default | 9100 |  |
| `bs_period_of` | `(d date)` → `text` | open by default | 5600 | The BS month ('2083-08') an AD day falls in. |
| `call_allowance_allows` | `(p_caller uuid, p_target uuid)` → `boolean` | server only | 9000 | Whether the allowance lets this caller through: exempt, unlimited, already counted this year, or calls left. |
| `call_is_exempt` | `(p_caller uuid, p_target uuid)` → `boolean` | server only | 9000 | 4. Direct calls Calls that never count against (or wait on) a worker's allowance. |
| `can_call` | `(target uuid)` → `boolean` | open by default | 8700 |  |
| `can_call_now` | `(target uuid)` → `boolean` | signed in | 9000 | can_call (8700) is "may this person call me" - the owner's choice. can_call_now adds the allowance: it decides who gets the number. |
| `can_chat_with` | `(target uuid)` → `boolean` | open by default | 3700 | Chat gate: anyone in welcome_senders can talk to everyone - same shape as the old is_official check, just table-driven so it supports more than one sender. |
| `can_edit_payment_methods` | `(owner uuid)` → `boolean` | open by default | 5600 | Whose accounts the signed-in member may change: their own, and an admin's Duleko ones. |
| `can_see_payment_methods` | `(target uuid)` → `boolean` | open by default | 9000 | Whether the signed-in member may see `target`'s payment details. |
| `can_view_contact` | `(target uuid)` → `boolean` | open by default | 2600 | Duleko MVP :: 1500 :: Friends can see contact + chat too can_view_contact gates both profile_contacts (the Call button) and messages (the Chat button) - it originally only allowed this once a work_engagement existed bet… |
| `can_write_payment_file` | `(object_name text)` → `boolean` | open by default | 5600 |  |
| `cert_reason_text` | `(code text, lang text)` → `text` | open by default | 8300 | A rejection reason as one sentence, in English or Nepali. |
| `claim_marketing_contact_syncs` | `(batch_size integer default 40)` → `table ( id uuid, profile_id uuid, email text, full_name tex…` | service_role | 3400 | Claim: same skip-locked pattern as claim_notification_deliveries, so two overlapping cron runs can never double-submit the same contact. Joins to auth.users/profiles here rather than at enqueue time, so a name or profil… |
| `claim_notification_deliveries` | `(batch_size integer default 40)` → `setof public.notification_deliveries` | service_role | 2500 | Claim: the edge function calls this instead of selecting directly, so two overlapping runs can never send the same message twice. |
| `current_plan_row` | `(p uuid)` → `public.worker_plans` | server only | 9000 | The plan row in force now, if any. |
| `current_profile_id` | `()` → `uuid` | everyone | 0100 | Identity helpers (SECURITY DEFINER so RLS policies never recurse) |
| `current_staff_role` | `()` → `text` | open by default | 3500 | Identity helpers (SECURITY DEFINER so RLS policies never recurse) - same pattern as current_profile_id()/is_blocked() in 0002. |
| `decline_other_job_offers` | `(post public.job_posts, keep uuid, chosen boolean)` → `void` | server only | 7000 | The poster chooses an offer, or closes the post Tell everyone whose offer is still waiting that the post is settled. |
| `deliver_welcome` | `(p_profile_id uuid)` → `void` | server only | 7000 | 2. The welcome: one alert (and its email), no chats |
| `district_label` | `(district text, lang text)` → `text` | open by default | 7100 |  |
| `duleko_fee_for` | `(price numeric)` → `integer` | open by default | 5600 | Duleko's fee on a job's agreed price, in whole rupees. Kept in step with feeFor() in src/lib/fees.ts, which only estimates it for display. |
| `fee_account` | `(p_worker uuid default null)` → `jsonb` | signed in | 5600 | A member's own fees (no argument), or any worker's for staff. |
| `fee_due_on` | `(p_period text)` → `date` | open by default | 5600 | A month's fees are due by the 15th of the month after: Kartik's by 15 Mangsir. |
| `fee_overview` | `()` → `jsonb` | signed in | 5600 | Staff: totals, and every worker with fees, most owed first. |
| `fee_rules` | `()` → `jsonb` | open by default | 5600 | The rule as the app shows it. |
| `fee_start_date` | `()` → `date` | open by default | 5600 |  |
| `fee_summary_for` | `(p_worker uuid)` → `jsonb` | server only | 9000 | Where a worker stands From their fees per month and their payments: periods each month with jobs, newest first: what it came to, how much is paid, and whether it is open (this month), due, overdue or paid charged every… |
| `fee_welcome_jobs` | `()` → `integer` | open by default | 5600 |  |
| `free_jobs_for` | `(p_worker uuid)` → `integer` | server only | 7900 | A worker's free jobs: the welcome jobs + one per referral either way |
| `is_admin_or_above` | `()` → `boolean` | open by default | 3500 |  |
| `is_engagement_party` | `(e_id uuid)` → `boolean` | open by default | 0100 |  |
| `is_profile_suspended` | `(target uuid)` → `boolean` | everyone | 5800 | Helper: is a profile suspended? (profile_suspensions is only readable by the person and staff, so policies can't just look.) |
| `is_staff` | `()` → `boolean` | open by default | 3500 |  |
| `is_staff_profile` | `(p uuid)` → `boolean` | server only | 9300 | Whether someone (anyone, not just the signed-in member) is staff. |
| `is_technical_admin` | `()` → `boolean` | open by default | 3500 |  |
| `job_budget_text` | `(lo numeric, hi numeric, lang text)` → `text` | open by default | 7000 | "Rs 1,000-1,500", "Rs 1,000", or nothing - for alert text. |
| `job_post_snapshot` | `(post public.job_posts)` → `jsonb` | open by default | 7400 | What the record keeps of a post. |
| `job_price_unit_text` | `(unit text, lang text)` → `text` | open by default | 8000 | " / hr", " / घण्टा" - appended to job_budget_text(); null for the whole job. |
| `km_between` | `(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)` → `double precision` | open by default | 5900 |  |
| `kyc_reason_text` | `(code text, lang text)` → `text` | open by default | 7000 | A rejection reason as one sentence, in English or Nepali. |
| `last_bidder` | `(p_engagement_id uuid)` → `uuid` | open by default | 2200 | Duleko MVP :: 0022 :: Fix "infinite recursion" on the bids insert policy bids_insert_turn's WITH CHECK queried public.bids from inside a policy ON public.bids - Postgres re-applies RLS to that inner query too, which re-… |
| `legacy_pin_matches` | `(p_user uuid, p_pin text)` → `boolean` | service_role | 8100 | An old 6-digit PIN (6000), checked without signing in again. |
| `moderation_reason` | `(p_reason text)` → `text` | open by default | 7400 | The reason, trimmed - or MOD_REASON_REQUIRED if it's too short to say anything. |
| `nepal_today` | `()` → `date` | open by default | 5600 |  |
| `new_member_no` | `(joined_at timestamptz default now())` → `text` | server only | 5100 | Same name and signature as 4900's, so the insert trigger picks the new format up as it is. |
| `new_profile_slug` | `()` → `text` | open by default | 3000 | Slug generation ~10 characters from random bytes: 36^10 possibilities, so guessing one is not a realistic way to find anybody. |
| `new_referral_code` | `(p_name text)` → `text` | server only | 7900 |  |
| `notify_plan_started` | `(p_plan_id uuid, p_by_staff boolean)` → `void` | server only | 9100 | The "plan started" alert, shared by a confirmed payment and an admin. A plan row that starts later than now is a renewal: a year added after the current one. |
| `phone_used_by_other` | `(p_phone text, p_user uuid)` → `boolean` | service_role | 8100 | Someone other than p_user already has this number (any of the three places). |
| `pin_reset_account_busy` | `(p_profile uuid)` → `boolean` | service_role | 8800 | Anything on this account worth taking over: a job, a chat, a call or a post. |
| `pin_reset_alert` | `(p_request uuid, p_event text)` → `void` | service_role | 8800 | p_event 'asked': a staff request was sent - warn the owner, tell staff. p_event 'done': the PIN was reset - tell the owner. |
| `plan_bonus_calls` | `(p uuid)` → `integer` | server only | 9000 | Extra calls from referrals made in this plan year (either side). |
| `plan_call_limit` | `(p uuid)` → `integer` | server only | 9000 | This plan year's call allowance with the referral bonus; null = unlimited. |
| `plan_calls_used` | `(p uuid)` → `integer` | server only | 9000 | Different people whose calls counted this plan year. |
| `plan_name` | `(p_plan text, p_lang text)` → `text` | open by default | 9000 | Plan names for alert text. |
| `plan_summary_for` | `(p uuid)` → `jsonb` | server only | 9300 | Where a member stands |
| `plan_window_start` | `(p uuid)` → `timestamptz` | server only | 9000 | Where this person's plan year began: a paid plan's start; on Free the last 12 months, but not before plans began or a paid plan ended. |
| `plans_started_at` | `()` → `timestamptz` | open by default | 9000 |  |
| `post_call_deal_review` | `(deal public.call_deals)` → `void` | server only | 6800 | A deal that counts posts its waiting rating as a review (once). |
| `profile_change_reject_text` | `(p_code text, p_field text, p_lang text)` → `text` | open by default | 9400 | Reasons, in words, for the alerts |
| `public_point` | `(target uuid)` → `table (lat double precision, lng double precision, exact bo…` | server only | 6100 | 2 + 3 + 4. Where a person shows to others: a shop at its spot, anyone else in their ~1 km square. No age limit: the point is a chosen place. |
| `record_post_moderation` | `(post public.job_posts, p_action text, p_reason text, p_after jsonb, p_link boolean)` → `void` | server only | 7400 | 7200's alert, now naming the right kind of post. |
| `referral_bonus_calls` | `()` → `integer` | open by default | 9000 |  |
| `requeue_stuck_contact_syncs` | `()` → `void` | service_role | 3400 | Anything stuck in 'sending' for over 10 minutes means the function died mid-flight; put it back in the queue (or bury it after 3 tries). |
| `requeue_stuck_deliveries` | `()` → `void` | service_role | 2500 | Anything stuck in 'sending' for over 10 minutes means the function died mid-flight; put it back in the queue (or bury it after 3 tries). |
| `round_down_nicely` | `(n numeric)` → `numeric` | open by default | 6900 | Everyone: rounded down, and only while switched on (else null). |
| `send_plan_reminders` | `()` → `void` | server only | 9300 | Daily: "your plan ends in 7 days", and "your plan ended" - unless the next year is already paid for. |
| `send_sms_hook` | `(event jsonb)` → `jsonb` | supabase_auth_admin | 6000 | The "Send SMS" auth hook: no SMS provider yet, so it refuses politely. |
| `snap_coord` | `(v double precision)` → `double precision` | open by default | 5900 | Snapping: the middle of a ~330 m x ~300 m cell. The same point always lands in the same cell, so asking again never narrows it down. |
| `staff_lock_post` | `(p_job_post_id uuid)` → `public.job_posts` | server only | 7400 | Staff only, either kind of post; locks the post for the change. |
| `start_worker_plan` | `(p_profile uuid, p_plan text, p_source text, p_payment uuid default null, p_note text default null, p_by uuid default nu…)` → `uuid` | server only | 9000 | Starts a year of `p_plan`. The same plan already running is renewed (the new year starts when the current one ends); a different plan replaces it from now. Returns the new row's id. |
| `text_has_phone_number` | `(body text)` → `boolean` | open by default | 4300 | Phone numbers in chat: 9+ digits in one run (spaces, dashes, dots, brackets allowed between them, Nepali digits counted). Welcome senders are exempt. |
| `text_rule_violation` | `(p_text text)` → `text` | open by default | 8200 |  |
| `unread_badge_count` | `(p_profile uuid)` → `integer` | server only | 5300 |  |
| `wide_area_coord` | `(v double precision)` → `double precision` | open by default | 6100 | ~5 km, for the counts guests see. |
<!-- /GEN:internal -->

---

## Direct table access

What the app reads and writes straight through PostgREST (everything else goes through RPCs).

| Table | Read | Write from the app |
|---|---|---|
| `profiles` | Everyone (public columns) | Own row: insert, update, delete. Guards: slug, member number, referral code, cover, locked verified name/age, text rules |
| `profile_contacts` | `can_call()` | Own row |
| `profile_locations` | Owner only | Own row |
| `user_skills`, `availability`, `certificates` | Everyone (rejected certificates: owner + staff) | Own rows |
| `skills` | Everyone | — (migrations only) |
| `work_engagements` | The two people | Insert as hirer; status changes through the transition guard |
| `bids` | The two people | Insert on a pending request, in turn |
| `reviews` | Everyone | One per reviewer per job, after completion |
| `job_posts` | Everyone (open posts); own posts any status | Insert (limits and text rules by trigger) |
| `job_offers` | The worker and the poster | — (RPCs only) |
| `job_post_places` | Poster | With the post |
| `friendships` | The two people | Request, accept, remove |
| `messages`, `message_reactions` | The two people | Send, edit (15 min), unsend, react |
| `notifications` | Own | Mark read |
| `notification_prefs` | Own | Email / SMS switches |
| `notices` | Everyone | Staff |
| `payment_methods` | `can_see_payment_methods()` | Own (up to 5, one primary); Duleko's own: admins |
| `fee_charges`, `fee_payments` | Own; staff all | Record a payment; staff confirm |
| `reports` | Staff | Insert |
| `kyc_submissions`, `kyc_documents` | Owner + staff | — (`submit_kyc`) |
| `presence` | Everyone (last seen only) | Own heartbeat |
| `staff_roles` | Everyone (for the staff badge and title) | Technical admins only (policy checks the role) |

---

## Realtime channels

| Channel | Kind | Listens to | Used by |
|---|---|---|---|
| `notifications:<profile id>` | Postgres changes | Inserts into `notifications` for you | Alerts screen |
| `notifications-badge:<profile id>` | Postgres changes | `notifications` for you | Unread badge in the nav |
| `conversations:<profile id>` | Postgres changes | `messages` involving you | Chat list |
| `messages:<pair key>` | Postgres changes | `messages`, `message_reactions` of one pair | An open chat |
| `typing:<profile id>` | Broadcast | Senders broadcast into the **recipient's** channel | "typing…" |

Presence (online dots) is polled from the `presence` table, not a channel.

---

## Error codes

The database raises short codes; the app translates them (`src/lib/supabase.ts` and the i18n
tables). PostgREST errors you may also see: `PGRST202` (function not found: migration not run or
argument names differ), `PGRST205` (table not found), `42501` (permission denied).

| Area | Code | Meaning |
|---|---|---|
| Accounts | `ACCOUNT_SUSPENDED` | The caller is suspended |
| | `NAME_LOCKED_VERIFIED`, `AGE_LOCKED_VERIFIED` | Verified details can't change |
| Text | `TEXT_HAS_PHONE`, `TEXT_HAS_EMOJI` | Hint carries the column |
| | `PHONE_NUMBER_NOT_ALLOWED` | A phone number in a chat message |
| Work | `Invalid status change: <from> -> <to>` | A transition the guard doesn't allow |
| Job board | `JOB_NOT_FOUND`, `JOB_NOT_OPEN`, `JOB_EXPIRED`, `JOB_DATE_PAST` | Post state or date |
| | `JOB_OWN_POST` | Offering on your own post |
| | `JOB_NOT_HIRING`, `JOB_NOT_SERVICE` | Wrong kind of post for the action |
| | `JOB_SKILL_REQUIRED`, `JOB_NEEDS_SKILLS`, `JOB_OFFER_NEEDS_SKILL` | Skill missing or not on your profile |
| | `JOB_BAD_AMOUNT`, `JOB_POST_LIMIT`, `JOB_OFFER_NOT_PENDING` | Amount, 5 open / 10 a day, offer state |
| Moderation | `MOD_REASON_REQUIRED`, `MOD_NO_CHANGE` | Reason missing (5–500 chars) / nothing changed |
| Calls | `CALL_NOT_ALLOWED` | `can_call` says no |
| | `CALL_NOT_FOUND`, `CALL_ALREADY_ANSWERED`, `CALL_BAD_ANSWER`, `CALL_BAD_AMOUNT` | Answering the after-call question |
| | `CALL_DEAL_NOT_FOUND`, `CALL_DEAL_OWN`, `CALL_DEAL_ANSWERED`, `CALL_DEAL_SETTLED` | Confirming or settling a deal |
| ID checks | `KYC_SIGN_IN`, `KYC_STAFF`, `KYC_PENDING`, `KYC_ALREADY_VERIFIED` | Who may send one |
| | `KYC_DOCUMENT_REQUIRED`, `KYC_BAD_DOCUMENT`, `KYC_FRONT_REQUIRED`, `KYC_BACK_REQUIRED`, `KYC_BAD_FILE` | What was sent |
| | `KYC_NOT_FOUND`, `KYC_ALREADY_REVIEWED`, `KYC_REASON_REQUIRED`, `KYC_BAD_REASON` | Staff review |
| Certificates | `CERT_LIMIT` | Already 5 |
| | `CERT_SKILL_REQUIRED`, `CERT_SKILL_NOT_LISTED` | Skill missing / not on the profile |
| | `CERT_NOT_FOUND`, `CERT_ALREADY_REVIEWED`, `CERT_REASON_REQUIRED`, `CERT_BAD_REASON` | Staff review |
| Plans | `PLAN_NOT_FOR_SALE`, `PLAN_PAYMENT_WAITING`, `FEE_ACCOUNT_REQUIRED` | Sending a plan payment |
| | `ADMIN_ONLY` | Changing a plan without being an admin |
| Old fee | `FEE_NOTHING_TO_PAY` | Old app builds trying to pay a fee after it ended |
| | `PAYMENT_METHOD_LIMIT` | Already 5 payment methods |
| Investors | `INVESTOR_INCOMPLETE`, `INVESTOR_BAD_EMAIL`, `INVESTOR_BAD_PHONE`, `INVESTOR_TOO_MANY` | Form checks and daily limits |

---

## Changing the API safely

1. **Add, don't change.** New arguments get defaults so old app builds keep working.
2. **Changing a return shape** needs `drop function` first, because Postgres can't
   `create or replace` into a different signature. Drop the old version in the same file so
   two overloads never make calls ambiguous (see `6500`).
3. **Grant explicitly.** End every new function with `grant execute … to authenticated` (or
   `anon` when guests need it), and `revoke … from public, anon, authenticated` for server-only
   ones.
4. **Check the caller inside** every `security definer` function.
5. **Raise a short code**, add its words to the i18n tables, and list it above.
6. Run the migration, check it's live (`PGRST202` means it isn't), then ship the frontend.
7. Refresh these docs: `node scripts/docs-reference.mjs`.

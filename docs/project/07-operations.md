# 7 · Operations

Step-by-step runbooks for shipping changes, everyday staff and admin tasks, health checks, and
troubleshooting.

[← Contents](README.md)

---

## Contents

1. [Ship a database change](#ship-a-database-change)
2. [Ship the website](#ship-the-website)
3. [Ship an edge function](#ship-an-edge-function)
4. [Ship an Android release](#ship-an-android-release)
5. [Add a skill](#add-a-skill)
6. [Add an alert kind](#add-an-alert-kind)
7. [Admin tasks](#admin-tasks)
8. [Health checks](#health-checks)
9. [Troubleshooting](#troubleshooting)
10. [Scripts](#scripts)
11. [Testing](#testing)

---

## Ship a database change

1. **Write the file** `supabase/migrations/20260101008800_short_name.sql` (next free number,
   steps of 100). Start it with:

   ```sql
   -- =====================================================================
   -- Duleko MVP :: 8800 :: Title
   -- =====================================================================
   -- Run after 8700.
   --
   -- What it does and why, in plain words.
   -- =====================================================================
   ```

2. **Make it safe to run twice:** `create … if not exists`, `create or replace`,
   `drop policy if exists` before `create policy`, `not exists` guards on inserts.
3. **RLS** on every new table, with its policies in the same file.
4. **Changing a function's return shape?** `drop function` first (Postgres can't replace into
   a new signature), and drop old overloads in the same file.
5. **Grants:** `grant execute … to authenticated` (or `anon`) for client functions;
   `revoke … from public, anon, authenticated` for server-only ones.
6. **Keep old Android builds working:** new arguments get defaults; guards translate old
   behaviour rather than rejecting it.
7. **Test** on a throwaway Postgres or PGlite with the earlier files applied.
8. **Run it by hand** in the Supabase SQL editor. **Never `supabase db push`**: some files are
   one-time broadcasts, and `db push` would replay anything the remote history doesn't know.
9. **Check it's live** with the anon key: a new table answers (200, or 401 if anon has no
   access) rather than `PGRST205`; a new RPC isn't `PGRST202`.
10. **Only then** push the frontend that needs it.
11. **Never edit a file that has already run.** Fix forward in a new one.
12. Refresh the docs: `node scripts/docs-reference.mjs`.

---

## Ship the website

- [ ] Every migration this change depends on has run and been checked live
- [ ] `npm run build` passes (type check including every i18n key, bundle, SEO pages, sitemap)
- [ ] Bumped `lastmod` in `src/lib/seo-pages.json` for any public page whose text changed
- [ ] Nothing secret or internal is staged (the repo is public)
- [ ] Push to `main` → Vercel deploys. If it doesn't start, push an empty commit

```bash
npm run build
```

---

## Ship an edge function

```bash
supabase functions deploy send-notifications
```

```bash
supabase functions deploy sync-brevo-contacts
```

```bash
supabase functions deploy account-auth --no-verify-jwt
```

`account-auth` **must** keep `--no-verify-jwt` (signed-out people call it). After deploying,
check the logs in Supabase → Edge Functions → Logs.

---

## Ship an Android release

1. Bump `versionCode` (next: **11**) and `versionName` (next: **1.7**) in
   `android/app/build.gradle`.
2. Build, sync and bundle:

```bash
npm run build
```

```bash
npx cap sync android
```

```bash
cd android && ./gradlew bundleRelease
```

   (or `npx cap open android` and build in Android Studio).
3. Copy the outputs to `release-builds/` as `duleko-v1.7-code11.aab` and `.apk`.
4. Install the APK on a real phone and check: email sign-in, PIN sign-in, Google sign-in, a
   phone alert with the app closed, the launcher badge, location/work area, the back button,
   the keyboard on a chat, saving the ID card.
5. Play Console → Production → new release → upload the `.aab`, add notes in `<en-US>` and
   `<ne-NP>` (≤ 500 characters each), roll out.

App icons and splash come from `assets/` through `@capacitor/assets`.

---

## Add a skill

1. New migration inserting into `skills` (`id`, `name_en`, `name_ne`, `category` = `trades` / `professional` / `personal`, `sort_order`).
   Safe to re-run (`on conflict do nothing` / `update`).
2. Add it to `src/components/duleko/site/skills.ts` (website) and give it an icon in
   `SkillIcon.tsx`.
3. Run the migration, then push.

## Add an alert kind

1. New migration: re-create `notifications_kind_check` with the full list plus the new kind
   (add it `not valid`), and the trigger or function that writes it, in both languages.
2. Add its text and icon in the i18n tables, and where it leads in
   `src/lib/notification-target.ts`.
3. If it should reach phones, check `device_alerts` includes it; if by SMS, add it to
   `app_settings.sms_kinds`.

---

## Admin tasks

### Give or change a staff role

Technical admins only (the `staff_roles_write` policy). In the SQL editor:

```sql
insert into public.staff_roles (profile_id, role, title_en, title_ne)
select id, 'moderator', 'Community Lead', '<Nepali title>'
from public.profiles where member_no = '<DLK-… number>'
on conflict (profile_id) do update set role = excluded.role,
  title_en = excluded.title_en, title_ne = excluded.title_ne;
```

Roles: `moderator`, `admin`, `technical_admin`. Remove with `delete from public.staff_roles
where profile_id = …`.

### Duleko's own payment account

Admins add it in the app (Profile → Payments, Duleko's accounts). It's a `payment_methods` row
with no `profile_id`. Workers see its QR on the website's Plans page when they buy a plan; an
account with no QR isn't offered, and with no QR at all the page says it's coming soon.

### Confirm a plan payment, or change a plan

`/staff/plans` → Plan payments to check → *It arrived* (the plan starts for one year) or
*Not received* with a reason. For cash or other payments, *Change a member's plan* → search →
pick the plan, add a note. Admins only. Fee payments sent before the fee ended show under
"Old fee payments to check" until checked.

Before confirming, *Details* on a payment shows everything about it: the screenshot full size,
the account it went into, the transaction ID, the member's phone and email (to ask them about
it), their plan now and what confirming will do, and their earlier plan payments. Answered
payments stay under *Checked payments*; *Subscriptions* shows who is on each plan, since when,
and who approved it. Any staff role can look; only admins confirm.

### Settle a disputed call deal

`/staff/deals` → To settle → **Count it** or **No deal**, with an optional note.

### Show numbers on the website

```sql
select public.set_public_stats(true);
```

(Admins only; run as a signed-in admin from the app's Staff tab, or set
`app_settings.public_stats_visible` in the table editor.)

### Suspend a member

`/moderation` or the profile menu (admins). Stored in `profile_suspensions`; the member's writes
fail with `ACCOUNT_SUSPENDED`.

### Someone forgot their PIN

They tap **Forgot PIN?** on the sign-in screen (`8800`). An account with an email gets a code
there and needs nobody. A phone-only account sends a request, which shows up at **Profile →
Staff → PIN resets** (`/staff/pins`) with an alert to every staff member.

1. Compare **They wrote** with **The account has**: name, area, skill, and the person they say
   they worked with. For an ID-checked account, compare the ID photo they just sent with the one
   from the account's ID check.
2. Mind the flags: several requests for the same number, many wrong PINs just before, or an
   account with jobs and chats (those get the 24-hour wait).
3. **Approve** or **Reject** with a reason. No call is needed; call only if unsure. You can't
   decide a request for your own account.

After approval the member chooses a new PIN on the phone that asked: after 24 hours, or at once
for an empty account. The owner is alerted and can cancel from Settings until then. Never ask a
member for their PIN, and never set one for them.

**Old 6-digit PIN, phone only:** the same Forgot PIN flow works and moves them to 4 digits. The
old SQL reset still works if ever needed:

  ```sql
  update auth.users
  set encrypted_password = extensions.crypt('Duleko-PIN-' || '<new 6 digits>', extensions.gen_salt('bf'))
  where phone = '977<number>';
  ```

### Someone asks to change their name or age

The member sends a request from their profile (`9400`) with one legal document, after
confirming it's them with their PIN, password or an email code. It shows up at **Profile →
Staff → Profile changes** (`/staff/changes`) with an alert to every staff member.

1. Read **Now** and **Asked for**, then the reason and the member's note.
2. Open the document photos. The new value must be on the document, written the same way.
   Compare the face and details with the ID from the member's last approved check, shown beside
   it.
3. Mind the flags: many requests in 30 days, earlier changes, a new account, or a document of a
   different person.
4. **Approve and change** (the profile changes at once and the badge stays) or **Reject** with a
   reason; "Other" needs a note, which the member reads. You can't decide your own request.

Nobody needs to remove a badge any more for a name or age change.

### Remove a referral

Delete the row in `referrals` (table editor). The free job goes with it.

---

## Health checks

Run in the SQL editor.

```sql
-- Outbox: anything failing or stuck?
select status, count(*) from public.notification_deliveries group by 1;
select channel, last_error, count(*) from public.notification_deliveries
where status = 'failed' group by 1, 2 order by 3 desc limit 10;

-- Emails sent today vs the limit
select count(*) from public.notification_deliveries
where channel = 'email' and status = 'sent' and sent_at >= date_trunc('day', now());

-- Brevo contact sync
select status, count(*) from public.marketing_contact_syncs group by 1;

-- Cron jobs and their last runs
select jobname, schedule, active from cron.job;
select jobname, status, return_message, start_time
from cron.job_run_details d join cron.job j using (jobid)
order by start_time desc limit 20;

-- Queues waiting on staff
select count(*) from public.kyc_submissions where status = 'pending';
select count(*) from public.certificates where status = 'pending';
select count(*) from public.call_deals where status = 'disputed' and settlement is null;

-- Growth
select count(*) as members, count(*) filter (where created_at > now() - interval '7 days') as this_week
from public.profiles;
```

Column names follow [Database](03-database.md); adjust if a query errors.

---

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| The app shows a setup screen | `.env.local` missing or empty | Copy `.env.example`, fill both `VITE_SUPABASE_*` |
| `PGRST202 … could not find the function` | Migration not run, or argument names differ | Run it; match argument names in `queries.ts` |
| `PGRST205` / `relation … does not exist` | A table's migration hasn't run | Run the missing migrations in order |
| `42501 permission denied` | The caller isn't allowed (e.g. staff-only) | Expected for members; check `staff_roles` for staff |
| `Invalid status change: accepted -> completed` | Jobs must be confirmed first | Confirm, then complete |
| Email sign-up says the code didn't send | Brevo key, sender, or the day's 300 used | `supabase secrets list`; Brevo → Transactional logs |
| PIN sign-in always fails after a redeploy | `PIN_PEPPER` empty or changed | Digest `e3b0c442…b855` = empty. Restore the original value; never generate a new one |
| Emails stopped for the day | `email_daily_limit` reached | Rows show `skipped`; resumes after 00:00 UTC (5:45 am Nepal) |
| An email or SMS never arrived | Provider rejected it | `select last_error from notification_deliveries where status = 'failed'` |
| Investor emails have no Reply-To | `send-notifications` older than `8500` | Redeploy it |
| Phone alerts arrive late | Android runs background jobs at most every 15 min | Expected; opening the app shows everything |
| "Mobile number sign-in isn't switched on yet" | Phone provider off, or phone confirmations on | See [dashboard settings](06-setup-and-config.md#supabase-dashboard-settings) |
| Google sign-in in the app lands on the website | `com.duleko.app://auth-callback` missing from Redirect URLs | Add it |
| Old map pins look exact | An old build wrote `profiles.lat/lng` before `5900` ran | Make sure `5900` and `6100` have run |
| Staff action on a post fails with `moderation_reason … does not exist` | `7200` stopped partway | Run `7400` (the repair) |
| Vercel didn't deploy a push | Vercel missed the webhook | Push an empty commit; check the repo is still public |

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server at <http://localhost:5173> |
| `npm run build` | `tsc --noEmit`, `vite build`, then `scripts/seo-build.mjs` (prerendered pages + sitemap) |
| `npm run typecheck` | Type-check only |
| `npm run preview` | Serve the production build locally |
| `node scripts/docs-reference.mjs` | Refresh the generated parts of `docs/project/` from the migrations |
| `node scripts/shrink-existing-photos.mjs` | One-time backfill resizing old uploads to WebP. Dry run by default, `--apply` to write. Needs `SUPABASE_SERVICE_ROLE_KEY` in the shell only |

---

## Testing

- **Types:** `npm run build` fails on any type error, including a missing i18n key.
- **Manual script:** [`docs/TESTING.md`](../TESTING.md) walks through every flow with two people
  (a worker and a hirer in two browsers). Run it against the live site before inviting new users.
- **SQL:** try a new migration on PGlite or a throwaway Postgres with the earlier files applied.
- **Live check:** after a migration, read the new tables and call the new RPCs with the anon key.
- **Screens that need a signed-in, staff or Android-only state:** a throwaway dev page plus
  headless Chrome gives reliable full-page screenshots.

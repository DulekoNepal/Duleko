# Duleko project documentation

The complete record of what Duleko is, what has been built, how it fits together, every API it
exposes, and everything needed to run, change and ship it.

*State as of **2 Nov 2026**, commit `77c65bc` (Release 1.6). The repo is public: these pages hold
no keys, passwords or private IDs, only where each one lives.*

---

## The chapters

| # | Chapter | Read it when you want to know... |
|---|---|---|
| 1 | [Product and features](01-product-and-features.md) | What Duleko does, feature by feature: the rules, limits, screens, data and API behind each one |
| 2 | [Architecture and code](02-architecture-and-code.md) | How the pieces fit: stack, request paths, privacy model, where every screen and helper lives, Android native code, website/SEO |
| 3 | [Database](03-database.md) | Every table and column, policies, triggers, storage buckets, cron jobs, settings, alert kinds |
| 4 | [API reference](04-api.md) | Every edge function action, every RPC (arguments, return shape, who may call it, where the app calls it), Realtime, error codes |
| 5 | [Changelog](05-changelog.md) | App releases, the build timeline, and all 87 migrations with what each one added |
| 6 | [Setup and configuration](06-setup-and-config.md) | Every service, key, secret, env var and dashboard setting the project needs |
| 7 | [Operations](07-operations.md) | Runbooks: ship a migration, the website, a function, an Android release; staff tasks; health checks; troubleshooting |
| 8 | [Open items and decisions](08-open-items.md) | What is unfinished or risky, and the product decisions already made (so they aren't re-asked) |

Chapters 3, 4 and 5 are partly generated from the SQL. After adding a migration, refresh them:

```bash
node scripts/docs-reference.mjs
```

Text between `<!-- GEN:… -->` markers is rewritten by that script; edit the text around the
markers, not inside them.

---

## Where things stand

| Area | State |
|---|---|
| Website | Live at **duleko.com** on Vercel. Every push to `main` deploys |
| Android | **1.6, versionCode 10**, released 31 Oct 2026. `com.duleko.app`, Android 7.0+ (SDK 24), targets SDK 36 |
| Database | Supabase Postgres. All 87 migrations (`0000`–`8700`) applied. Live check on 2 Nov 2026: every table from `8100`–`8700` answers, and 116 of 117 sampled members are on the "Everyone" call setting from `8700` |
| Edge functions | `account-auth`, `send-notifications`, `sync-brevo-contacts` |
| Git | `main` level with `origin/main` |
| Code size | ≈46k lines of TypeScript in 184 files, ≈12.5k lines of SQL, 579 lines of Java |
| **Next milestone** | Run `8900` and `9000` in the SQL editor, then ship worker plans (they replace the fee) |

### In numbers

<!-- GEN:stats -->
| Migrations | Tables | Functions | Called by the app | Triggers | Policies | Cron jobs in migrations |
|---|---|---|---|---|---|---|
| 92 | 49 | 198 | 56 | 70 | 80 | 3 |
<!-- /GEN:stats -->

*"Functions" counts every Postgres function, including trigger functions and small helpers.
"Called by the app" counts the ones the React app or the Android background job calls.*

---

## Duleko in one paragraph

Duleko (डुलेको) is a bilingual (English / नेपाली) local skills marketplace for Nepal, started in
Kapilvastu. Everyone has one profile: add a skill and you can be found as a worker; anyone can
hire anyone. People find workers by skill and place (list or map) or post a job and let workers
send offers. Both sides agree a price, the worker does the job, the hirer confirms it, and both
rate each other. Duleko never moves money: workers show their bank or wallet details. Workers get
5 direct calls a year free and can buy a yearly Standard or Premium plan on the website for more. Trust comes from staff-checked IDs
and certificates (a green or orange badge), reviews, and strict privacy rules on phone numbers
and locations. It runs as a website and an Android app on free tiers.

---

## Glossary

| Term | Meaning |
|---|---|
| Member / profile | A signed-in person. One `profiles` row per auth user |
| Worker, hirer | Roles in one job, not account types. In the database: `worker_profile_id`, `employer_profile_id` |
| Work request / engagement | A job between two people (`work_engagements`): pending → accepted → confirmed → completed |
| Bid | A price counter-offer on a pending work request (`bids`) |
| Job post | A board post (`job_posts`). Kind `hire` ("I need someone") or `offer` ("I offer a service") |
| Job offer | A worker's price on a hiring post (`job_offers`) |
| Call deal | Work agreed over a phone call and reported in the app (`call_deals`) |
| Work area | The place a member picked on a map (`profile_locations`); never live GPS |
| KYC / ID check | A staff check of a government ID photo; the source of the verified badge |
| Full / half badge | Green = ID and a certificate approved; orange = only one of them |
| BS | Bikram Sambat, Nepal's calendar. Shown by default, stored as AD |
| Staff tiers | `moderator` < `admin` < `technical_admin` (`staff_roles`) |
| Outbox | A table a trigger writes and an edge function drains (`notification_deliveries`, `marketing_contact_syncs`) |
| Phone alert | An Android notification raised by the app's own background job, with no push service |

---

## House rules that apply everywhere

- **Rules live in the database.** Anything about safety or money is enforced by a trigger,
  policy or RPC. The UI check is a convenience.
- **Never break older Android builds.** People update slowly, and the database is shared.
- **Migrations are run by hand in the SQL editor, in order, before the frontend that needs
  them.** Never `supabase db push`. Never edit a file that has already run.
- **Every user-facing string exists in English and Nepali** (always तपाईं, never तिमी).
- **Every Supabase call goes through `src/lib/queries.ts`** or a small `src/lib/*` helper.
- **Dates are stored as AD day keys** (`2026-11-17`) and shown in BS by default.
- **The repo is public.** No secrets, internal trackers or private IDs in commits.

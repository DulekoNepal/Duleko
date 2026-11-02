# 6 · Setup and configuration

Every service, account, key, secret, environment variable and dashboard setting Duleko needs,
and how to set the project up from nothing.

[← Contents](README.md)

> **The repo is public.** Nothing on this page is a secret; it says where each secret lives.
> Never commit a key, password, keystore or `.env` file.

---

## Contents

1. [Services and accounts](#services-and-accounts)
2. [Keys and secrets](#keys-and-secrets)
3. [Environment variables](#environment-variables)
4. [Supabase dashboard settings](#supabase-dashboard-settings)
5. [Edge function secrets](#edge-function-secrets)
6. [Vault and cron](#vault-and-cron)
7. [Vercel](#vercel)
8. [Google sign-in](#google-sign-in)
9. [Android signing and Play Console](#android-signing-and-play-console)
10. [Set up from nothing](#set-up-from-nothing)
11. [Running costs](#running-costs)

---

## Services and accounts

| Service | Used for | Plan | Manage at |
|---|---|---|---|
| **Supabase** | Postgres, Auth, Storage, Realtime, edge functions, cron. Region: Southeast Asia (Singapore) | Free | [supabase.com/dashboard](https://supabase.com/dashboard/projects) |
| **Vercel** | Hosting duleko.com (team *DulekoNepal*, Hobby) | Free | [vercel.com/dashboard](https://vercel.com/dashboard) |
| **GitHub** | Code: `DulekoNepal/Duleko`. **Must stay public**: on the Hobby plan Vercel refuses to deploy pushes by other authors to a private repo | Free | [github.com/DulekoNepal/Duleko](https://github.com/DulekoNepal/Duleko) |
| **Brevo** | Alert emails, sign-up codes, marketing contact list | Free (300 emails/day) | [app.brevo.com](https://app.brevo.com) |
| **Google Cloud** | OAuth client for Google sign-in | Free | [console.cloud.google.com/apis/credentials](https://console.cloud.google.com/apis/credentials) |
| **Google Play Console** | Android releases and store listing | One-time fee (paid) | [play.google.com/console](https://play.google.com/console) |
| **Domain registrar** | `duleko.com`, pointed at Vercel | Yearly | Your registrar |
| OpenStreetMap / Nominatim | Map tiles, district centres, area names | Free (fair use) | — |
| Sparrow SMS / Twilio | SMS alerts | Pay per message; **off** | Only if switched on |

---

## Keys and secrets

| Secret | What it is | Lives in | Where to get it |
|---|---|---|---|
| Supabase project URL | `https://<ref>.supabase.co` | `.env.local`, Vercel | [Supabase → API keys](https://supabase.com/dashboard/project/_/settings/api-keys) |
| Supabase anon key | Public client key (RLS protects data) | `.env.local`, Vercel | Same page |
| Supabase service role key | Full access; bypasses RLS | Vault (`notify_service_key`), your shell for one-off scripts. **Never** a `VITE_` variable or a file | Same page |
| `PIN_PEPPER` | 64 hex characters keying every 4-digit PIN hash and email code | Edge function secrets only | Generate once (below). **Never change it**: every 4-digit PIN would stop working |
| Brevo API key | Sends email, adds contacts | Edge function secrets | [Brevo → API keys](https://app.brevo.com/settings/keys/api) |
| Brevo list id | The marketing list contacts go to | Edge function secrets | Brevo → Contacts → Lists |
| Google OAuth client id + secret | Google sign-in | Supabase → Auth → Providers → Google | [Google Cloud → Credentials](https://console.cloud.google.com/apis/credentials) |
| SMS credentials | Sparrow token or Twilio SID/token | Edge function secrets | Provider dashboard |
| Android upload keystore (`*.jks`) + passwords | Signs every Play Store build | `android/keystore.properties` (gitignored) on your computer, **plus an offline backup** | Created once with `keytool` |

Generate a pepper with Node (on Windows PowerShell, `$(openssl …)` once left it empty):

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## Environment variables

Frontend (`.env.local` locally, Vercel → Settings → Environment Variables in production):

| Variable | Required | Example | Notes |
|---|---|---|---|
| `VITE_SUPABASE_URL` | yes | `https://<ref>.supabase.co` | |
| `VITE_SUPABASE_ANON_KEY` | yes | `eyJ…` | Public by design |
| `VITE_SITE_URL` | no | `https://duleko.com` | Canonical address in shared profile links; without it links use whatever host the app is open on |

If `.env.local` is missing, the app shows a setup screen instead of a blank page. Copy
`.env.example` to start.

Scripts (shell only, never a file): `SUPABASE_SERVICE_ROLE_KEY` for
`scripts/shrink-existing-photos.mjs`.

---

## Supabase dashboard settings

| Where | Setting | Why |
|---|---|---|
| Authentication → URL Configuration | **Site URL** `https://www.duleko.com` | Where auth emails and Google return |
| | **Redirect URLs**: the site, and `com.duleko.app://auth-callback` | Google sign-in on the web and in the Android app |
| Authentication → Sign In / Providers → Email | On | Email accounts (codes come from `account-auth`, not Supabase's own) |
| Authentication → Sign In / Providers → Phone | On, **"Enable phone confirmations" off** | Mobile + PIN accounts without SMS |
| Authentication → Sign In / Providers → Google | On, with the OAuth client | Google sign-in |
| Authentication → Auth Hooks → **Send SMS hook** | Postgres, schema `public`, function `send_sms_hook` | The dashboard won't keep Phone on without an SMS provider unless this hook is set. It sends nothing |
| Database → Extensions | `pg_trgm`, `pg_cron`, `pg_net` (and `pgcrypto`) | Search, scheduling, calling functions |
| Storage | The six buckets are created by migrations | — |

---

## Edge function secrets

```bash
supabase secrets set BREVO_API_KEY=<key> NOTIFY_EMAIL_FROM="Duleko <no-reply@duleko.com>" SITE_URL=https://www.duleko.com
```

```bash
supabase secrets set BREVO_LIST_ID=<number>
```

```bash
supabase secrets set PIN_PEPPER=<64 hex characters>
```

Optional SMS (pick one; leave `SMS_PROVIDER` unset to keep SMS off):

```bash
supabase secrets set SMS_PROVIDER=sparrow SPARROW_TOKEN=<token> SPARROW_FROM=Duleko
```

```bash
supabase secrets set SMS_PROVIDER=twilio TWILIO_ACCOUNT_SID=<sid> TWILIO_AUTH_TOKEN=<token> TWILIO_FROM=<+1…>
```

Check what's set (shows digests, not values): `supabase secrets list`. A digest of
`e3b0c442…b855` means the value is **empty**.

---

## Vault and cron

The function URLs and the service key live in Vault, never in a migration (the repo is public).
Run once in the SQL editor:

```sql
select vault.create_secret('https://<ref>.supabase.co/functions/v1/send-notifications', 'notify_function_url');
select vault.create_secret('https://<ref>.supabase.co/functions/v1/sync-brevo-contacts', 'brevo_sync_function_url');
select vault.create_secret('<service role key>', 'notify_service_key');
```

Then schedule the two outbox drains (the hourly jobs are created by migrations `6800` and
`7700`):

```sql
select cron.schedule('drain-notification-outbox', '* * * * *', $cron$
  select public.requeue_stuck_deliveries();
  select net.http_post(
    url     := (select decrypted_secret from vault.decrypted_secrets where name = 'notify_function_url'),
    headers := jsonb_build_object(
                 'Content-Type', 'application/json',
                 'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets
                                                 where name = 'notify_service_key')),
    body    := '{}'::jsonb
  );
$cron$);

select cron.schedule('drain-marketing-contact-syncs', '* * * * *', $cron$
  select public.requeue_stuck_contact_syncs();
  select net.http_post(
    url     := (select decrypted_secret from vault.decrypted_secrets where name = 'brevo_sync_function_url'),
    headers := jsonb_build_object(
                 'Content-Type', 'application/json',
                 'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets
                                                 where name = 'notify_service_key')),
    body    := '{}'::jsonb
  );
$cron$);
```

---

## Vercel

| Setting | Value |
|---|---|
| Framework / build | Vite; build command `npm run build`; output `dist` |
| Environment variables | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SITE_URL` |
| Domain | `duleko.com` and `www.duleko.com` |
| `vercel.json` | `cleanUrls`; one-year immutable cache on `/assets/*`; SPA fallback to `/` |
| Deploys | Every push to `main`. If a push is ignored, an empty commit triggers it |

---

## Google sign-in

1. Google Cloud → Credentials → OAuth client (Web). Authorised redirect URI:
   `https://<ref>.supabase.co/auth/v1/callback`.
2. Paste the client id and secret into Supabase → Authentication → Providers → Google.
3. Add the site and `com.duleko.app://auth-callback` to Supabase's Redirect URLs.
4. The Android manifest already handles `com.duleko.app://auth-callback`.

---

## Android signing and Play Console

- `android/keystore.properties` (gitignored) holds `storeFile`, `storePassword`, `keyAlias`,
  `keyPassword`. Without it, release builds are unsigned (fine for local testing).
- **Back up the keystore and its passwords offline.** Losing them means no more updates to the
  same Play Store listing.
- Play Console: the app is `com.duleko.app`. Releases go to Production with notes in `<en-US>`
  and `<ne-NP>` blocks (500 characters each). Store graphics are in `store-assets/`; icons and
  splash sources in `assets/`.

---

## Set up from nothing

1. Install **Node 20+**; for Android, **Android Studio** with a JDK; for functions, the
   **Supabase CLI**.
2. Clone and install:

```bash
git clone https://github.com/DulekoNepal/Duleko.git
```

```bash
cd Duleko && npm install
```

3. Create a Supabase project (Singapore), then copy the env file and fill in the two
   `VITE_SUPABASE_*` values:

```bash
cp .env.example .env.local
```

4. Run **every** file in `supabase/migrations/` in the SQL editor, **in filename order**. Read
   each file's comment block first: some send one-time messages to every member.
5. Do the [dashboard settings](#supabase-dashboard-settings), set the
   [function secrets](#edge-function-secrets), deploy the three functions, and set up
   [Vault and cron](#vault-and-cron).
6. Make yourself technical admin in the SQL editor (see [Operations](07-operations.md#give-or-change-a-staff-role)).
7. Start the app at <http://localhost:5173>:

```bash
npm run dev
```

---

## Running costs

| Service | Plan | Limit that matters |
|---|---|---|
| Supabase | Free | 500 MB database, 1 GB storage, 500k edge function calls a month; projects pause after a week with no traffic |
| Vercel | Hobby | 100 GB bandwidth a month |
| Brevo | Free | **300 emails a day**, shared by alerts and sign-up codes (Duleko stops alerts at 280) |
| OpenStreetMap | Free | Fair-use tile and Nominatim policy; district centres are cached per device |
| SMS | Pay per message | ≈ NPR 1–2 (Sparrow) or ≈ NPR 7 (Twilio); off |
| Google Play | One-time | — |
| Domain | Yearly | — |

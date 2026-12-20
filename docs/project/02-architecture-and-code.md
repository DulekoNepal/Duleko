# 2 · Architecture and code

How the pieces fit together, and where everything lives in the repo.

[← Contents](README.md)

---

## Contents

1. [Tech stack](#tech-stack)
2. [System diagram](#system-diagram)
3. [Design principles](#design-principles)
4. [How a request travels](#how-a-request-travels)
5. [Privacy and security model](#privacy-and-security-model)
6. [Repository layout](#repository-layout)
7. [Routes and screens](#routes-and-screens)
8. [`src/lib`: the helpers](#srclib-the-helpers)
9. [`src/hooks`](#srchooks)
10. [`src/components`](#srccomponents)
11. [Android native code](#android-native-code)
12. [Website and SEO](#website-and-seo)
13. [Performance](#performance)

---

## Tech stack

| Layer | Choice | Version |
|---|---|---|
| UI | React, TypeScript, Tailwind CSS (`@tailwindcss/vite`), `lucide-react` icons | React 19, TS 5.6, Tailwind 4 |
| Routing | TanStack Router, code-based route tree in `src/router.tsx` | 1.x |
| Server state | TanStack Query | 5.x |
| Forms | `react-hook-form` + `zod` | 7.x / 3.x |
| Maps | Leaflet + `leaflet.markercluster`, OpenStreetMap tiles, Nominatim | 1.9 |
| QR | `qrcode` | 1.5 |
| Backend | Supabase: Postgres, Auth, Storage, Realtime, Edge Functions (Deno) | `supabase-js` 2.x |
| Postgres extras | RLS on every table, `pg_trgm`, `pg_cron`, `pg_net`, Vault | |
| Email / SMS | Brevo; optional Sparrow SMS or Twilio | |
| Mobile | Capacitor (Android), Java for phone alerts and the gallery | 8.x |
| Build | Vite, then `scripts/seo-build.mjs` | Vite 6 |
| Hosting | Vercel (Hobby, team *DulekoNepal*) | |

Capacitor plugins: App, Browser, Clipboard, Filesystem, Geolocation, Share, Splash Screen,
Status Bar, and `@capawesome/capacitor-badge`.

---

## System diagram

```mermaid
flowchart LR
  subgraph Clients
    W["Website + web app<br/>duleko.com"]
    A["Android app<br/>com.duleko.app"]
  end

  subgraph Supabase
    AUTH[Auth<br/>email, phone, Google]
    PG[("Postgres<br/>RLS + triggers + RPCs")]
    RT[Realtime]
    ST[Storage<br/>6 buckets]
    CRON["pg_cron + pg_net"]
    F0[["account-auth"]]
    F1[["send-notifications"]]
    F2[["sync-brevo-contacts"]]
  end

  BREVO[(Brevo)]
  SMS[(Sparrow / Twilio<br/>optional)]
  OSM[(OpenStreetMap<br/>+ Nominatim)]
  G[(Google OAuth)]

  W & A -- "supabase-js<br/>anon key + user JWT" --> AUTH & PG & ST
  W & A -- "sign-up codes, PINs" --> F0
  F0 --> AUTH & PG
  F0 -- "4-digit codes" --> BREVO
  PG -- changes --> RT --> W & A
  A -- "PhoneAlertsWorker<br/>every 15 min" --> PG
  CRON -- every minute --> F1 & F2
  CRON -- hourly --> PG
  F1 --> BREVO & SMS
  F2 --> BREVO
  W & A --> OSM
  AUTH --> G
```

---

## Design principles

1. **The database is the source of truth for rules.** Status changes, who may accept or
   confirm, who may see a number or a place, plan call limits, limits and alert fan-out are triggers,
   RLS policies and RPCs. Older Android builds stay in use, so the server can't trust any one
   client.
2. **The anon key is public by design.** Row Level Security protects data, not key secrecy.
   Anything sensitive is either RLS-scoped or behind a `security definer` function that checks
   the caller.
3. **Outboxes, not side effects.** Triggers write rows (`notification_deliveries`,
   `marketing_contact_syncs`); edge functions drain them. A provider outage never blocks a write
   and nothing is lost.
4. **Free tier first.** Supabase, Vercel and Brevo free plans; phone alerts without a push
   service. The one paid extra (SMS) is off.
5. **Backwards compatible.** New columns are optional, old RPC shapes are dropped carefully,
   and guards translate old client behaviour (old location writes, workers completing jobs,
   cover uploads).
6. **Privacy by coarsening.** Locations are areas, not points; distances are whole km; guests
   see counts, not people.

---

## How a request travels

| Kind of call | Path | Example |
|---|---|---|
| Read a public list | App → PostgREST → table under RLS | Open job posts, skills, profiles |
| Do something with a rule | App → `supabase.rpc()` → `security definer` function that checks the caller | `make_job_offer`, `review_kyc` |
| Simple own-row write | App → table insert/update under RLS → triggers check and fan out | Edit profile, send a message |
| Sign-up / PIN | App → `supabase.functions.invoke("account-auth")` → session token back | Email code, PIN sign-in |
| Live updates | Realtime channel on table changes or broadcast | New message, unread badge |
| Background (Android) | Java worker → `POST /rest/v1/rpc/device_alerts` with the anon key and a device key | Phone alerts |
| Scheduled | pg_cron → SQL function or `net.http_post` to an edge function | Outbox drain, auto-complete |

Errors come back as short codes (`JOB_NOT_OPEN`, `TEXT_HAS_PHONE`…) that
`src/lib/supabase.ts` and the i18n tables turn into words. See [API](04-api.md#error-codes).

---

## Privacy and security model

| Data | Who can read it |
|---|---|
| Public profile (name, photo, skills, rating, reviews, approved certificates) | Everyone, guests included |
| Phone number (`profile_contacts`) | Decided by `can_call()`: the owner's "Who can call me" choice |
| Payment details | The other side of an accepted / confirmed / completed job, and anyone `can_call` allows |
| Work area (`profile_locations`) | Only the owner. Members see the middle of its ~1 km square (exact for a shop); guests see ~5 km counts. The other side of an active job can open it |
| A post's exact place (`job_post_places`) | The poster; the chosen worker through the work request |
| Chats, alerts, engagements, bids, friendships | Only the people involved |
| Staff roles, verifications, suspensions | Separate tables nobody can write from the app, so no one can grant themselves a badge or role |
| ID photos (`kyc` bucket) | Owner and staff, through 10-minute signed links |
| Sign-in secrets (`account_pins`, `auth_email_codes`) | No client role at all; only `account-auth` with the service key |
| Investor messages, moderation records | Staff only |

Other safeguards: random `public_slug` for shared links; phone numbers rejected in chat and in
public text; 4-digit PINs hashed with a secret pepper and locked after wrong tries; email-code
send limits; photos resized on the device; Android signing files and all `.env*` gitignored; the
service-role key only in Vault and function secrets. Report security issues privately to
dulekonepal@gmail.com.

---

## Repository layout

```text
duleko/
├── src/                     React app (website + web app + Android web layer)
│   ├── main.tsx             Entry: providers, referral capture, theme
│   ├── App.tsx              Shell, session gate, setup screen
│   ├── router.tsx           Every route (TanStack Router)
│   ├── styles.css           Tailwind theme, brand colours, cover animations
│   ├── routes/              One file per screen; site/ for public pages
│   ├── components/
│   │   ├── duleko/          Domain components, grouped by area
│   │   └── ui/              Small primitives
│   ├── hooks/               Session, guest mode, presence, typing, plans, location, alerts
│   └── lib/                 Data access, i18n, calendars, rules, native glue
├── supabase/
│   ├── migrations/          87 SQL files, run in order by hand
│   └── functions/           account-auth, send-notifications, sync-brevo-contacts
├── android/                 Capacitor project + Java (alerts, gallery)
├── scripts/                 seo-build, seo-content, shrink-existing-photos, docs-reference
├── docs/                    This documentation, blueprint, roadmap, test script
├── public/                  Icons, manifest, robots.txt, sitemap.xml
├── assets/                  App icon and splash sources (@capacitor/assets)
├── store-assets/            Play Store graphics
├── release-builds/          Signed .aab/.apk per version (gitignored)
├── capacitor.config.ts      App id, splash, status bar
├── vercel.json              cleanUrls, asset caching, SPA fallback
└── vite.config.ts, tsconfig.json, package.json
```

---

## Routes and screens

Every route is in `src/router.tsx`. All but Home and the landing page are lazy-loaded.

### Member app

| Route | Screen (`src/routes/`) | Search params | Notes |
|---|---|---|---|
| `/home` | `HomeScreen` | | Skills, featured and nearby people, posts, map card, calls reminder |
| `/search` | `SearchScreen` | `skill`, `q`, `district`, `day`, `available`, `sort` | `sort`: relevance, rating, newest, nearest |
| `/map` | `MapScreen` | | Members: people; guests: area counts |
| `/worker/$workerId` | `WorkerScreen` | | Anyone's profile |
| `/worker/$workerId/skills` | `SkillsScreen` → `WorkerSkillsScreen` | | Skills and what Duleko checked |
| `/skills` | `SkillsScreen` → `MySkillsScreen` | | Your own skills |
| `/jobs` | `JobsScreen` | `kind`, `district`, `skill` | Old `tab=mine/offers` redirect to `/work` |
| `/jobs/$jobId` | `JobsScreen` → `JobScreen` | | One post |
| `/work` | `WorkScreen` | `role` (worker/employer), `view`, `job`, `from` | My Work |
| `/chats` | `ChatsScreen` | | Conversation list |
| `/chat/$otherId` | `ChatScreen` | | One chat |
| `/friends` | `FriendsScreen` | | |
| `/notifications` | `NotificationsScreen` | | Alerts |
| `/notices`, `/notices/$noticeId` | `NoticesScreen` → `NoticeBoardScreen`, `NoticeScreen` | | |
| `/profile` | `ProfileScreen` | | Tabs live in `components/duleko/profile` |
| `/plans` | `PlansScreen` | | `/fees` redirects here |
| `/verify` | `VerifyScreen` | `step` (id/certificates) | |
| `/welcome` | redirect → `/` | | Old address |

### Staff

| Route | Screen |
|---|---|
| `/staff/verify` | `KycQueueScreen` |
| `/staff/activity` | `ActivityScreen` |
| `/staff/activity/$kind` | `ActivityDetailScreens` → `ActivityListScreen` |
| `/staff/activity/$type/$itemId` | `ActivityDetailScreens` → `ActivityItemScreen` |
| `/staff/deals` | `CallDealsScreen` |
| `/staff/plans` | `StaffPlansScreen` |
| `/staff/investors` | `InvestorsScreen` |
| `/staff/pins` | `PinResetsScreen` |
| `/moderation` | `ModerationScreen` |

### Website (`src/routes/site/`)

| Route | Page |
|---|---|
| `/` | `LandingPage` (loaded up front) |
| `/about`, `/about/$slug` | `AboutPage`, `FounderPage` |
| `/mission`, `/motivation` | `MissionPage`, `MotivationPage` |
| `/individuals`, `/businesses`, `/partners` | `AudiencePages` |
| `/invest` | `InvestPage` |
| `/safety`, `/privacy`, `/terms`, `/registration-policy` | `SafetyPage`, `PrivacyPage`, `TermsPage`, `RegistrationPolicyPage` |

`AuthScreen` and `OnboardingScreen` are shown by the app shell when needed, not as routes.

---

## `src/lib`: the helpers

| File | Lines | What it's for |
|---|---|---|
| `queries.ts` | 2,735 | **Every Supabase table read/write and RPC call** in the app |
| `supabase.ts` | 147 | The one Supabase client; error-code to message mapping; "is configured" check |
| `types.ts` | 640 | Domain types (profiles, jobs, plans, staff tiers…) |
| `account-auth.ts` | 272 | Calls the `account-auth` function: email codes, PIN sign-up/in/check/set, forgotten-PIN resets |
| `phone-auth.ts` | 75 | Mobile number + PIN helpers, old 6-digit PIN format |
| `google-sign-in.ts` | 147 | Google sign-in on the web and through a Custom Tab on Android |
| `saved-login.ts` | 66 | "Remember my login on this phone" |
| `referral.ts` | 66 | Referral codes and invite links |
| `work.ts` | 77 | `stepOf`: where a job stands for you, and whether it's waiting on you |
| `plans.ts` | 37 | Plan names, features, calls left; `CAN_BUY_PLANS` is false in the Android app |
| `banks.ts` | 166 | Nepal's banks and wallets, logos |
| `price-units.ts` | 33 | Per hour/day/km… labels, in step with the database |
| `call-tracking.ts` | 58 | Remembers the last Call tap to tell a real call from a mis-tap |
| `activity.ts` | 22 | Order and labels of the activity numbers |
| `text-rules.ts` | 42 | No phone numbers or emojis, same rules as `8200` |
| `notification-target.ts` | 124 | Where an alert leads (list and phone alert alike) |
| `phone-alerts.ts` | 115 | Registering the phone and talking to the Java plugin |
| `native-android.ts` | 64 | Back button, status bar |
| `keyboard.ts` | 73 | Keeps the focused field above the on-screen keyboard |
| `share.ts` | 70 | Native share sheet, clipboard fallback |
| `geolocation.ts` | 18 | Capacitor geolocation wrapper |
| `geocode.ts` | 160 | District centres from Nominatim, cached per device |
| `nepal.ts` | 252 | Provinces, 77 districts, municipalities of launch districts (EN/NE) |
| `bs-calendar.ts` | 134 | Bikram Sambat conversion, BS 2070–2090 |
| `sun.ts` | 97 | Sun position over Pokhara for the covers |
| `profileCard.ts` | 407 | The Professional ID card image |
| `image.ts` | 88 | Resize and re-encode photos to WebP before upload |
| `seo.ts`, `seo-pages.json` | 73 | Head tags per page; titles, descriptions, `lastmod` |
| `theme.ts` | 107 | Light / dark / system |
| `utils.ts` | 193 | Formatting and small helpers |
| `i18n.tsx` + `i18n-*.ts` | ≈4,700 | Every string in English and Nepali, split by area: auth, badges, calls, invest, jobs, kyc, payments, profile, referral, site, work |

---

## `src/hooks`

| Hook | What it gives |
|---|---|
| `use-session` | The auth session and the signed-in profile |
| `use-guest-mode` | Whether "Explore Duleko" was chosen |
| `use-home-area` | The district (or all Nepal) Home is showing |
| `use-my-location` | Your own saved work area, for distances |
| `use-plan-account` | Your plan and calls left (plans page, reminders, Payments tab, your profile) |
| `use-presence` | Who among a set of profiles is online (polled) |
| `use-typing` | Typing indicator over your own broadcast channel |
| `use-phone-alerts` | Mounts phone alerts once in the app shell |
| `use-media-query`, `use-toast` | Layout branching, toasts |

---

## `src/components`

| Folder | Holds |
|---|---|
| `duleko/` (root) | Layout and shell, worker list and cards, skill grid and icons, request/review/report/cancel dialogs, negotiation panel, engagement rows and progress, availability calendar, chat bubble and conversation list, friends panel, settings list, verified badge, place search, location consent, welcome screens, emergency contacts, `JobDoneCheckPrompt`, `SignInGate` |
| `duleko/jobs/` | Board parts, `PostJobDialog`, My Work lists |
| `duleko/calls/` | Call-deal parts, `SettleDealDialog` |
| `duleko/kyc/` | ID-check parts, certificate step and staff checks |
| `duleko/map/` | `DulekoMap`, `HomeMapCard`, `WorkAreaPicker`, `use-map-view` |
| `duleko/payments/` | Bank logos, payment cards and forms, plan badge, calls reminder, plan payment dialog |
| `duleko/profile/` | `ProfileHero`, `DulekoCover`, tabs (Overview, Calendar, Payments, Settings, Staff), editors, invite dialog, ID card download |
| `duleko/site/` | Website header, footer, nav, team, skills catalogue, social links |
| `ui/` | Avatar, badge, button, card, collapsible, dialog, field, menu, OTP input, pager, photo lightbox, segmented control, states, switch |

---

## Android native code

| File | Lines | Does |
|---|---|---|
| `MainActivity.java` | 21 | Registers the custom plugins |
| `PhoneAlertsPlugin.java` | 153 | JS bridge: store the device key, schedule/cancel the worker, set the badge |
| `PhoneAlertsWorker.java` | 293 | WorkManager job: calls `device_alerts(key)`, posts notifications, sets the launcher count |
| `GalleryPlugin.java` | 112 | Saves the ID card into a "Duleko" album |

**Manifest:** permissions `INTERNET`, `POST_NOTIFICATIONS`, coarse and fine location,
`WRITE_EXTERNAL_STORAGE` (Android ≤ 9 only). Deep link `com.duleko.app://auth-callback` for
Google sign-in. `windowSoftInputMode="adjustResize"`.

**Config:** `capacitor.config.ts`: app id `com.duleko.app`, splash 800 ms on white, status bar
does not overlay the WebView. SDK: min 24, target/compile 36 (`android/variables.gradle`).

---

## Website and SEO

`duleko.com` is the same single-page app. After `vite build`, `scripts/seo-build.mjs` writes one
HTML file per public page, each with its own title, description, keywords, canonical, Open Graph
and Twitter tags, JSON-LD (organization, founder, website, app, page, breadcrumb), and the page's
text as plain HTML inside `#root`. It also writes `sitemap.xml` (with team photos) into `dist/`
and `public/`. Titles live in `src/lib/seo-pages.json`, page text in `scripts/seo-content.mjs`.
Bump a page's `lastmod` when its text changes.

`vercel.json`: `cleanUrls` (so `/about` serves `about.html`), one-year immutable caching for
hashed `/assets/*`, and an SPA fallback for every other path.

---

## Performance

- 27+ routes lazy-loaded; only Home and the landing page up front.
- Photos resized on the phone and stored as WebP with long cache headers
  (`scripts/shrink-existing-photos.mjs` backfilled old uploads).
- Search, distance and map filtering happen in SQL; the client never downloads the directory.
- `map_people` takes a bounding box and a limit; pins are clustered.
- Presence is polled, not one subscription per card.
- The theme is applied before first paint; public pages ship prerendered HTML.

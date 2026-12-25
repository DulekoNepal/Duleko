# 8 · Open items and decisions

What's unfinished or risky, and the product decisions already made, with their dates, so they
aren't asked again.

[← Contents](README.md)

---

## Open items

Ordered by urgency.

| # | Item | Why it matters | What to do |
|---|---|---|---|
| 1 | **Duleko's official QR for plans** | Worker plans are live (`9000`, 20 Dec 2026), but the pay dialog only offers Duleko accounts with a QR; without one it says "available soon" | An admin adds the QR to Duleko's account (Staff plans → Duleko's accounts). Run `9100` for the clearer "your plan is on" alert, then `9200` (staff payment details and Subscriptions) before pushing the staff screen that uses it. Send and confirm one test payment; post a notice that the fee has ended |
| 2 | 4-digit PIN sign-in not confirmed live | Email sign-up passed a live test on 28 Oct; a 4-digit PIN sign-in hadn't been tested then | Sign up and sign in with a number + PIN on duleko.com and in the 1.6 app; also add a number + PIN to an email account |
| 3 | **Ship Forgot PIN (`8800`)** | Built and checked on a test page on 4 Nov, not yet live: without the migration and redeploy, Forgot PIN fails | Run `8800` in the SQL editor, then `supabase functions deploy account-auth --no-verify-jwt`, then push. Test both ways live (an email account and a phone-only one); release 1.7 for the app |
| 4 | **Name and age requests: live test, then Android 1.9** | Live on the website since 25 Dec 2026 (`9400` run, `account-auth` redeployed). The 1.8 app has no request sheet: after a profile's first 24 hours, a member without an ID check who edits their name or age sees the raw code `NAME_CHANGE_NEEDS_REQUEST` or `AGE_CHANGE_NEEDS_REQUEST` | Test live: send a name change and approve it at `/staff/changes`; send another and reject it. Release 1.9 so the app gets the request sheet |
| 5 | `send-notifications` redeploy for `8500` | Without it investor emails arrive with no Reply-To | Redeploy once if not done since 30 Oct |
| 6 | Referral farming | No phone check, so fake accounts can earn free jobs | Watch `referrals`; if abused, cap rewards or reward only after the new member's first completed job |
| 7 | Root `README.md` partly out of date | "At a glance" counts, 6-digit PIN text, the migration list stops at `6400`, the Android badge says 1.2 | Refresh it and point to `docs/project/` for the full lists |
| 8 | Old cover files | The `covers` bucket still holds uploads nobody sees | Empty it from Storage |
| 9 | `blocked_users` | Unused since friends replaced blocking (`0800`) | Drop it in a future migration |
| 10 | Website numbers off | `public_stats_visible` starts off | `set_public_stats(true)` once the numbers look good |
| 11 | SMS off | Each text costs money | Decide later; the code and settings are ready |
| 12 | Test account in `auth.users` | A sign-up test account from 28 Oct is still there | Delete it when no longer needed |

---

## Decisions already made

| Date | Decision | Detail |
|---|---|---|
| Sep 2026 | **One profile for everyone** | No separate worker and employer accounts; add a skill to be hired |
| Sep 2026 | **Database enforces the rules** | Triggers, RLS and RPCs; the UI is a convenience |
| Sep 2026 | **Free tier first; no push service** | Android phone alerts poll `device_alerts` every 15 minutes instead of Firebase |
| 10 Oct | **Fees** | Workers pay a marginal 5% → 4% → 3% monthly fee, from 1 Mangsir 2083 (17 Nov 2026), first 5 jobs free. Duleko never holds money; workers show their own bank/wallet details |
| 11 Oct | **Map privacy** | Members-only people map at ~1 km squares, guest counts at ~5 km, a work area picked once (never live GPS), exact only for shops, private job places |
| 11 Oct | **`/jobs` vs `/work`** | The board is for browsing and posting only; My Work holds your jobs, offers, posts and history |
| 11 Oct | **Phone + PIN, no SMS code** | SMS costs money; a PIN with rate limits instead |
| 13 Oct | **Badges only from ID checks** | Hand-given badges removed; founders' welcome chats replaced by one welcome alert. `welcome_senders` stays (it lets members chat with Sunil and Sanjay) |
| 18 Oct | **First-release feedback** (Sunil's seven items) | Call preference under the phone number; Home skills as open cards; hiring vs offering posts (not renaming); call tracking with "Did you have a deal?", worker confirms or 7-day auto-count, no fee on call deals, website numbers with a cap, rounding and an off switch; Download app button; skill taps nearest first with no area filter; verified name and age locked |
| 20 Oct | **Hirer confirms the job is done** | Worker reports, hirer confirms; auto-complete after 3 days |
| 20 Oct | **Remembered login** | Saves who you are, never the PIN |
| 20 Oct | **Referral codes** | `SANJ42` style, +1 free job each side, no cap, within 7 days of joining |
| 20 Oct | **Price units** | Optional per hour/day/month/km/litre/kg/piece/sq ft; hiring blue, offering orange |
| 4 Nov | **Forgot PIN without SMS or calls** | Email accounts reset by email code; phone-only members ask the team, who approve from the answers (and ID photo if ID-checked); 24-hour wait with an owner alert and Cancel, none for an empty account; finished only on the phone that asked |
| 27 Oct | **Email-first sign-up** | 4-digit code by Brevo then a password; new PINs are 4 digits, never the Supabase password, checked in `account-auth` with lockouts |
| 27 Oct | **No phone numbers or emojis** in public text | Chats keep their own phone rule; emojis allowed in chat |
| 30 Oct | **Duleko-made covers and a two-level badge** | No cover uploads. Green = ID + certificate, orange = one of them. Line colour carries the meaning |
| 30 Oct | **Staff settle disputed call deals** | Once, as counted or no deal |
| 30 Oct | **Account setup in three steps** | Name + mobile, place, skills; the rest moved to Profile |
| 30 Oct | **Investor form** | Saved, emailed to the official inbox with Reply-To, alerts staff; staff's personal email copies dropped |
| 30 Oct | **Get verified with two buttons** | ID check and Duleko certification; up to 5 certificates |
| 31 Oct | **Who can call me** | Everyone by default and every member moved to it; Friends = friends + open work requests; Accepted work only blocks friends too; "nobody" retired |
| 31 Oct | **Covers follow the time of day** | Hills at dawn for members, Phewa Lake for staff, real Nepal sun position |
| 25 Dec | **Name and age change only by request** | One legal document plus the PIN, password or an emailed code; staff approve at `/staff/changes` and the badge stays. Free without a request: a new profile's first 24 hours (unless ID-checked), spaces and capitals, filling an empty age, adding a year after a birthday. One waiting request per field, 3 in 30 days; staff can't decide their own (`9400`) |

---

## Writing and style rules

- **Nepali:** always तपाईं, never तिमी. House terms: साथी (friend), टोली (team), वैकल्पिक
  (optional), लगइन (log in). Postpositions join the word ("रामले"), no comma before वा, numbers in
  Nepali digits in Nepali text.
- **Commits** describe the change for a person, e.g. *"Who can call me: Everyone by default, new
  friends + work request choice"*.
- **Designs** are confirmed from a mockup before building.
- **Pushes** to `main` deploy straight to production; run migrations first.

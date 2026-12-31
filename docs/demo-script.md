# Demo Video Script — ResourceBridge (timed 2:40, cap 3:00)

Booklet §3.3 (exact): one playable **Public** YouTube/Google Drive video,
**≤3:00 including titles/credits**, Bangla or English narration/captions,
watchable without requesting access. Suggested flow: Problem & People →
Why This Idea → Key Features (live: input → processing → visible result,
label simulated parts) → Practical Impact (quantify; distinguish test results
from estimates) → Business Model & Adoption. This script targets **2:40**
(160s; 20s buffer). English narration below (~145 wpm); burn in/screen-title
captions as backup. Record the **live deployed site only** —
https://resourcebridge-edge.2023100000453.workers.dev/ (`/app` workspace) —
no mocks, no Next.js build, no local-only screens.

## Pre-record setup (do all, rehearse once untimed)

**Login (actual steps, every role — `edge/seed.sql`, no registration):** open
`/app` on the live site → top “Log in to your workspace” form → type the
role’s email + password → **Log in** (session cookie set, workspace panels
appear) → to switch role use **Log out** in the header, then log in again.

| Role | Email | Password | Used live for |
|---|---|---|---|
| Requester | `requester@resourcebridge.demo` | `RequesterDemo!2026` | search, match, book, propose |
| Provider | `provider@resourcebridge.demo` | `ProviderDemo!2026` | approve booking, create listing |
| Moderator | `moderator@resourcebridge.demo` | `ModeratorDemo!2026` | activate listing |
| Admin | `admin@resourcebridge.demo` | `AdminDemo!2026` | moderation queue + user list flash |
| Provider 2 / Requester 2 | `provider2@…` / `requester2@…` (`…Demo!2026`) | — | judges’ isolation checks; not on camera |

**Browser:** two profiles/windows side-by-side (left=requester, right=provider→
moderator→admin by logout/login); zoom 125%; notifications/DND on; clear prior
camera-made bookings if rehearsal polluted the live DB (or use fresh dates).
**On-screen label throughout:** “Synthetic demo data — no real lending.”
**Dates (seeded availability to 2027-12-31):** match/book in **Jan 2027**.
Projector = resource #2, qty 4; seeded approved booking 2027-01-10
09:00–17:00 UTC. In Dhaka (UTC+6) type **15:00–23:00** local = same window.
**Fallbacks:** if a live create fails, use seeded pending bookings #2/#3 on
camera and say so; if overlap message hides, retype qty 4 same window.
Organisations, availability-calendar and utilisation panels are all in the
signed-in `/app` workspace (no API-only screens needed); the calendar shows
per-UTC-day remaining = total − peak booked (defaults: 2027-01-01→2027-01-14).

## Timed script (160s)

| Time | On screen (live `/app`) | Narration (English) |
|---|---|---|
| **00:00–00:18** (18s) Title + Problem | Title card: “ResourceBridge — SDG 17 Target 17.17 (Domain C), Bangladesh” + synthetic-data label; cut to `/` directory | “ResourceBridge, for SDG 17, Target 17.17. In Bangladeshi communities, halls, projectors, laptops and mentor hours sit idle — while schools and clubs nearby cannot find them. All data here is synthetic demo data.” |
| **00:18–00:33** (15s) Why this idea | Stay on `/`; scroll active listings (projector, laptops, coding mentor) | “Today this runs on phone calls and word of mouth: no capacity check, so double-bookings; no reason to trust a match; no moderation. We built one shared, checked directory.” |
| **00:33–00:58** (25s) Live match | Public search “projector / equipment / Dhaka” → login **Requester** → Matching: q=`projector screen classroom`, category equipment, Dhaka, Jan-2027 dates, qty 1 → ranked cards | “Live: as Requester, I describe the need. The matcher scores category, keywords, location, dates and remaining capacity — and explains every point in English or বাংলা. Ineligible or full resources are excluded.” |
| **00:58–01:23** (25s) Live booking + overlap guard | Book projector qty 1 (valid Jan-2027 window) → success/pending in Bookings. Then attempt qty 4 overlapping the seeded approved 2027-01-10 window → error message visible | “I book one projector — it starts pending. Now the guard: asking for four units on the already-approved day is rejected on screen — capacity is checked at peak concurrency, at booking and again at approval.” *(Demonstrated live; leave the valid pending booking for the next shot.)* |
| **01:23–01:43** (20s) Live approval + proposal | Logout → login **Provider** → Bookings: Approve the pending projector booking → status approved. Glance at Proposals: Accept seeded/open proposal addressed to provider | “As the owning Provider, I approve my own resource’s booking — moderators cannot approve for me. Providers likewise accept proposals addressed to them; requesters withdraw their own.” |
| **01:43–02:03** (20s) Live listing + moderation + roles | Provider: Offer a resource (e.g. “Science kit — demo”, Chattogram, free) → Submit → My resources shows **pending**. Login **Moderator** → Moderation queue → Activate → public directory shows it. Quick cut: **Admin** login → user list visible | “New listings start pending. A Moderator activates this one; it now appears publicly. Admins additionally list users — but seeded demo accounts are protected and cannot be suspended. Least role that can do each job, enforced server-side.” |
| **02:03–02:20** (17s) Impact: demonstrated vs estimate | Dashboard counts; resource card market-rate line. Caption cards: **DEMONSTRATED** / **ESTIMATE** | “Demonstrated here: ranked reasons, checked approval, overlap rejection, moderation. Estimate only: this projector lists at 500 taka a day versus an 800-taka demo market benchmark — about 300 taka a day estimated saving. A benchmark, not billing; we claim no measured time saved.” |
| **02:20–02:40** (20s) Business model + close/credits | Title card: model bullets; `/docs` link; credits: “Codex GPT-6 orchestration/deployment · OpenCode CLI 2.4.1 `opencode/muse-ember-1.1-free` Worker/tests/docs/demo · `edge/` Worker+D1 only · synthetic demo data” | “Free to borrow and lend. Schools, NGOs and universities would fund it through optional institutional memberships and reporting; partners adopt via campus and community networks; the team maintains it on Cloudflare’s free tier. Honest limits — no payments, messages or notifications yet — are on `/docs`. Thank you.” |

**Timing check:** 18+15+25+25+20+20+17+20 = **160s (2:40)**. Keep titles inside
the 3:00 cap; end credits ≤00:10 of the last segment if needed — never exceed.

## Recording handoff (Team Leader + Codex)

1. The live build is already deployed/verified (see `TASKS.md`); record this
   same build. Public watch link, no access request; EN narration
   (this script) or captions; keep synthetic-data + estimate labels visible.
   Playwright E2E passed 28/28 and live smoke passed 66/66 against the deployed build.
2. Team Leader inserts the verified video URL into the portal at final
   handoff (no URL invented in `SUBMISSION.md`); final SHA via
   `git rev-parse HEAD` after final push (never hardcode it in advance).
3. Stop before **18:00 Dhaka, 31 Dec 2026** — no uploads/edits after cutoff.

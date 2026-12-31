# ResourceBridge Edge (MVP)

An original **Cloudflare Worker + D1** implementation of ResourceBridge for Bangladesh community sharing: members list equipment, venues and mentor time; requesters search, get **explainable matches** (including organization profile, shared objectives and BDT budget), and book; providers approve; moderators moderate. Vanilla JavaScript throughout — **zero runtime npm dependencies**, free-tier friendly (one Worker + one D1 database, no KV/Queues/R2, no external APIs, no build step).

Live pages: `/` (public directory), `/app` (workspace), `/docs` (documentation).
API base: `/api/...`. Health: `/api/health`.

Money is **Bangladesh taka in poisha** (100 poisha = BDT 1) everywhere in the UI and APIs (`price_per_day_bdt_poisha`, `budget_bdt_poisha`).

## Demo credentials (pre-created — no registration needed)

Synthetic judge accounts seeded by `seed.sql`; log in at `/app` immediately:

| Role | Email | Password |
|---|---|---|
| Admin | `admin@resourcebridge.demo` | `AdminDemo!2026` |
| Moderator | `moderator@resourcebridge.demo` | `ModeratorDemo!2026` |
| Provider | `provider@resourcebridge.demo` | `ProviderDemo!2026` |
| Provider 2 | `provider2@resourcebridge.demo` | `Provider2Demo!2026` |
| Requester | `requester@resourcebridge.demo` | `RequesterDemo!2026` |
| Requester 2 | `requester2@resourcebridge.demo` | `Requester2Demo!2026` |

Self-registration for requester/provider also works at `/app`; admin/moderator accounts can never be self-registered. Roles actually implemented (enforced server-side on every route): `requester`, `provider`, `moderator`, `admin`.

**Demo protection:** the six seeded accounts above cannot be suspended by an admin, and the nine seeded demo resources cannot be hard-deleted — judge logins/data keep working throughout evaluation. Non-demo accounts/resources are unaffected.

## Run the tests (Node 22, no Cloudflare account needed)

```bash
cd edge
npm test            # node --test tests/*.test.mjs
npm run check       # syntax check of the Worker sources
```

`tests/helpers.mjs` wraps Node 22's built-in `node:sqlite` in a D1-compatible adapter, applies the exact `schema.sql` + `seed.sql` to a fresh in-memory database per test env, and drives the real Worker `fetch` handler. Coverage includes: demo logins and demo protection, wrong-password/rate-limit, registration rules, CSRF header, public search, listing moderation (including moderation-bypass regressions), **peak-concurrency booking races on create/approve including concurrent rival approvals**, scoped roles (moderator cannot approve bookings/accept proposals), organization profiles, explainable matching (scores/objectives/budget/actual remaining/estimated BDT savings), availability calendar, utilization, and the `/`, `/app`, `/docs` pages.

## Deploy to Cloudflare (free tier)

```bash
# 1. Create the D1 database, then paste database_id into wrangler.toml
npx wrangler d1 create resourcebridge-edge-db

# 2. Apply schema + synthetic demo seed
npx wrangler d1 execute resourcebridge-edge-db --file=schema.sql
npx wrangler d1 execute resourcebridge-edge-db --file=seed.sql

# 3. Deploy (entry src/index.js, D1 binding: DB)
npx wrangler deploy

# Local dev instead:  npx wrangler dev   (use --local on the d1 execute steps)
```

Wrangler is invoked via `npx` (official Cloudflare CLI) — it is **not** a bundled dependency of this project and `npm install` is never required. This repo change made no deployment and used no external credentials.

## Layout

```
edge/
  wrangler.toml          Worker + D1 binding config
  schema.sql             D1/SQLite schema (users, sessions, resources, bookings, proposals, organizations)
  seed.sql               synthetic demo users/listings/bookings/proposals/organizations
  src/index.js           Worker: routing, auth (PBKDF2 sessions), RBAC APIs, atomic booking writes
  src/matching.js        pure explainable-matching scorer + peak-concurrency + BDT estimates (unit-tested)
  src/pages.js           HTML/CSS/JS page templates (EN/বাংলা toggle)
  tests/                 Node 22 node:test suites (api, matching, pages)
  scripts/hash-password.mjs   regenerate a seed password hash
```

## How the core rules work

- **Sessions:** login verifies PBKDF2-HMAC-SHA256 (100k iterations, per-user salt), stores only the SHA-256 hash of a random session token server-side (7-day expiry, revoked on logout/suspension), and sets an `HttpOnly` cookie. Cookie-authenticated mutations must send `X-ResourceBridge-Action: 1`; 10 failed logins/10 min per email → `429`.
- **Booking capacity (peak, atomic):** capacity is enforced at **peak concurrent** approved quantity inside the requested window, never by summing disjoint intervals (e.g. a 10-unit resource approved 6 in the morning + 6 in the afternoon has peak 6, so a whole-day request for 4 fits: 6+4=10). Creation is a single atomic `INSERT … SELECT … WHERE NOT EXISTS (over-capacity probe)` and approval a single conditional `UPDATE … WHERE status='pending' AND NOT EXISTS (…)` on D1/SQLite, so there is no JS check-then-write race: the second of two concurrent rival approvals matches 0 rows and returns `409`, staying pending. The probe checks the window start plus every overlapping approved booking's start instant against the resource's *current* total quantity. Pending bookings do not reserve units — provider approval arbitrates them.
- **Matching:** base score = category (≤40) + keywords (≤30) + location (≤20) + availability (≤15) + free bonus (5) + capacity-at-peak (≤10); when supplied, shared objectives add ≤20 and budget fit ≤10 (max 120–150). Every point returns a bilingual reason. `GET /api/matches` accepts `organization_id` (district/objectives/BDT budget from the profile), explicit `objectives`/`max_budget_bdt_poisha`, and returns actual remaining availability (`availableQuantity`/`peakBookedQuantity`), `estimatedCostBdtPoisha`, and `estimatedSavingsBdtPoisha`. **Savings are a clearly labelled estimate**: `(typical market rate − listed price) × units × started days`, using the seeded/provider-declared market benchmark — never a billing figure, and never scored. Resources outside the window, over budget, or short at peak are excluded.
- **Organizations:** signed-in users create organization profiles (school/college/university/NGO/community centre/youth club/clinic/library/other — seeded examples include a Dhaka community learning centre, a Sylhet youth coding club and a Chattogram school science club) with district, description, shared objectives and a BDT budget. Profiles are publicly listable; only the owner (or admin) can edit. Single-owner in this MVP — no multi-member org RBAC.
- **Calendar & utilization:** `GET /api/resources/:id/availability?from=&to=` returns per-day (UTC, ≤62 days) remaining = total − peak booked. `GET /api/stats/utilization?from=&to=` (≤366 days) returns per-resource utilization % plus total labelled estimated BDT savings for approved bookings in range. The dashboard also exposes scoped estimated savings.
- **Moderation:** provider listings start `pending`; only admin/moderator can activate/suspend. Providers may only pause their own active listing or resume their own paused listing **without edits**; a substantive provider edit to a live/paused listing sends it back to `pending` for re-moderation (no bait-and-switch, no suspended→paused→active bypass), and quantity cannot shrink below peak approved concurrency. Only the owning provider approves/rejects bookings or accepts proposals; moderators/admins may cancel bookings and reject proposals for safety but cannot act on a provider's behalf. Admins additionally list/suspend (non-demo, non-admin) users and hard-delete (non-demo) listings.

## D1 / SQLite compatibility

Only core SQLite is used through D1 prepared statements: parameter-bound queries, `INSERT … SELECT`, conditional `UPDATE` with `EXISTS`/`UNION`/`GROUP BY … HAVING` probe subqueries, and `LIMIT/OFFSET`. Guarded writes are each **one atomic statement**, so safety does not rely on interactive multi-statement transactions (not exposed by D1 like a classic SQL client) or on `db.batch()`. The exact `schema.sql` and the same statements execute under Node 22 `node:sqlite` in the test harness, which regression-tests the SQL locally without a Cloudflare account. Verified locally against SQLite; not tested against a live D1 instance in this change (no deployment was performed).

## Disclosures (also in `/docs`)

- **Generative AI:** this codebase was drafted with assistance from an AI coding model (**Muse Ember 1.1 Free**, via the OpenCode CLI) from the team's brief and `docs/competition.md`. All code, schema, seed data and tests were written/generated for this project in this session and verified by the test suite. No code was copied from existing projects or templates.
- **Dependencies:** none at runtime. No npm packages, CDNs, fonts, images, or third-party APIs/datasets are used or loaded by the Worker.
- **Tooling (not shipped):** Wrangler CLI via `npx` for deployment; Node 22 built-ins (`node:sqlite`, `node:test`) for tests.
- **Data:** all users/listings/bookings/organizations are synthetic demo data (`seed.sql`), including demo market-rate benchmarks used only for the labelled savings estimate.

## Known limitations

Demo-grade auth (no email verification, password reset, or MFA); pending bookings do not reserve units until approved; no payments/deposits, messaging, maps, notifications or identity verification (budgets are planning caps, not escrow); organization profiles are single-owner (no multi-member RBAC); matching is a transparent heuristic, not ML; utilization/savings use UTC day buckets and started-day billing estimates; API error messages are English-only (all controls are bilingual EN/বাংলা); login-attempt rows are not auto-pruned; seeded availability ends 2027-12-31. See `/docs` §7 for the full list.

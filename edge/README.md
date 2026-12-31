# ResourceBridge Edge (MVP)

An original **Cloudflare Worker + D1** implementation of ResourceBridge for Bangladesh community sharing: members list equipment, venues and mentor time; requesters search, get **explainable matches** (including organization profile, shared objectives and BDT budget), and book; providers approve; moderators moderate. Vanilla JavaScript throughout — **zero runtime npm dependencies**, free-tier friendly (one Worker + one D1 database, no KV/Queues/R2, no external APIs, no build step).

Live (deployed and verified over HTTPS): https://resourcebridge-edge.2023100000453.workers.dev/
— `/` (public directory), `/app` (workspace), `/docs` (documentation).
API base: `/api/...`. Health: `/api/health` (verified `db: true`). Cloudflare
D1 (`resourcebridge-edge-db`, APAC) is seeded; deployed via Wrangler **4.177.0**.
Repo: https://github.com/jitu72/ResourceBridge · Context: `../PROJECT_CONTEXT.md`.

Money is **Bangladesh taka in poisha** (100 poisha = BDT 1). DB columns are
`*_poisha` (`price_per_day_poisha`, `market_rate_per_day_poisha`, `budget_poisha`);
API/UI fields use `*_bdt_poisha` (`price_per_day_bdt_poisha`,
`market_rate_per_day_bdt_poisha`, `budget_bdt_poisha`, `max_budget_bdt_poisha`) —
both spellings are accepted on input.

## Demo credentials (pre-created — no registration needed)

Synthetic judge accounts seeded by `seed.sql`. To log in: open the live
`/app` (or deploy locally), use the top “Log in to your workspace” form
(email + password → **Log in**); switch accounts via **Log out** in the
header. For speed, the **Quick sign-in for judges** buttons at the top of
`/app` sign you in through the same real log-in endpoint, one per demo
account in the table below (Admin, Moderator, Provider, Provider 2,
Requester, Requester 2), and show a signed-in status with your name and role;
the manual email/password form works exactly as before. No registration needed:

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

Verified on **Node v22.23.4**: `npm test` = **46/46 pass**, `npm run check`
passes (38 pre-existing tests plus regressions for the brand tagline/audiences, directory-first landing, authorized row buttons, CSP-safe styles/table wrapping, judge quick sign-in, polytechnic/business org types, the D1 migration upgrade, and the seed supplement). Playwright E2E and live smoke completed successfully. Playwright: 28/28 pass. Live smoke: 66/66 pass, with its synthetic test listing left paused.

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

Wrangler is invoked via `npx` (official Cloudflare CLI) — it is **not** a bundled dependency of this project and `npm install` is never required. The live deployment above was made with Wrangler **4.177.0** (D1 schema + seed applied first, then `wrangler deploy`).

## Upgrading an existing database (polytechnic/business org types)

A fresh database created from the current `schema.sql` already accepts
`polytechnic` and `business` organization types. An existing database created
from the older schema needs the separate non-destructive migration below
(it rebuilds `organizations`, copies every row verbatim, and widens the
CHECK — re-running `schema.sql` alone will **not** widen it). Apply it
before deploying the updated Worker; full notes are in `migrations/README.md`
and the header of the SQL file. From the repository root:

```bash
npx wrangler d1 export resourcebridge-edge-db --output=backup-before-0001.sql   # recommended backup
npx wrangler d1 execute resourcebridge-edge-db --file=edge/migrations/0001_add_polytechnic_business_org_types.sql
npx wrangler d1 execute resourcebridge-edge-db --command="SELECT org_type, COUNT(*) AS n FROM organizations GROUP BY org_type ORDER BY org_type;"
npx wrangler deploy
```

Optional synthetic supplement (after `seed.sql` on a fresh DB, or after the
migration above on an existing DB; idempotent — guarded by title/name, uses
no fixed ids, creates no accounts, and labels everything "Synthetic demo"):

```bash
npx wrangler d1 execute resourcebridge-edge-db --file=edge/seed-supplement.sql
```

## Layout

```
edge/
  wrangler.toml          Worker + D1 binding config
  schema.sql             D1/SQLite schema (users, sessions, resources, bookings, proposals, organizations)
  seed.sql               synthetic demo users/listings/bookings/proposals/organizations
  seed-supplement.sql    OPTIONAL idempotent synthetic institutional supplement (labs/equipment/training listings + profiles; apply after seed.sql)
  migrations/            D1 migrations for existing databases (0001: polytechnic/business org types) + README with exact commands
  src/index.js           Worker: routing, auth (PBKDF2 sessions), RBAC APIs, atomic booking writes
  src/matching.js        pure explainable-matching scorer + peak-concurrency + BDT estimates (unit-tested)
  src/pages.js           HTML/CSS/JS page templates (EN/বাংলা toggle)
  tests/                 Node 22 node:test suites (api, matching, pages)
  scripts/hash-password.mjs   regenerate a seed password hash
```

## How the core rules work

- **Sessions:** login verifies PBKDF2-HMAC-SHA256 (100k iterations, per-user salt), stores only the SHA-256 hash of a random session token server-side (7-day expiry, revoked on logout/suspension), and sets an `HttpOnly` cookie. Cookie-authenticated mutations must send `X-ResourceBridge-Action: 1`; 10 failed logins/10 min per email → `429`.
- **Booking capacity (peak, atomic):** capacity is enforced at **peak concurrent** approved quantity inside the requested window, never by summing disjoint intervals (e.g. a 10-unit resource approved 6 in the morning + 6 in the afternoon has peak 6, so a whole-day request for 4 fits: 6+4=10). Creation is a single atomic `INSERT … SELECT … WHERE NOT EXISTS (over-capacity probe)` and approval a single conditional `UPDATE … WHERE status='pending' AND NOT EXISTS (…)` on D1/SQLite, so there is no JS check-then-write race: the second of two concurrent rival approvals matches 0 rows and returns `409`, staying pending. The probe checks the window start plus every overlapping approved booking's start instant against the resource's *current* total quantity. Pending bookings do not reserve units — provider approval arbitrates them.
- **Matching:** base score (max 120) = category (40 exact / 20 partial) + keywords (≤30, 10 per hit) + location (≤20) + availability (≤15; 5 when no dates supplied) + free bonus (5) + capacity-at-peak (≤10); shared objectives (≤20) and budget fit (≤10) are added **only when supplied**, raising maxScore to ≤150 accordingly. Every point returns a bilingual reason. `GET /api/matches` accepts `organization_id` (district/objectives/BDT budget from the profile), explicit `objectives`/`max_budget_bdt_poisha`, and returns actual remaining availability (`availableQuantity`/`peakBookedQuantity`), `estimatedCostBdtPoisha`, and `estimatedSavingsBdtPoisha`. **Savings are a clearly labelled estimate**: `(typical market rate − listed price) × units × started days`, using the seeded/provider-declared market benchmark — never a billing figure, and never scored. Resources outside the window, over budget, or short at peak are excluded.
- **Organizations:** signed-in users create organization profiles (school/college/university/polytechnic/NGO/business/community centre/youth club/clinic/library/other — seeded examples include a Dhaka community learning centre, a Sylhet youth coding club and a Chattogram school science club) with district, description, shared objectives and a BDT budget. Profiles are publicly listable; only the owner (or admin) can edit. Single-owner in this MVP — no multi-member org RBAC. Fresh databases get the polytechnic/business types from `schema.sql`; existing databases need `migrations/0001_add_polytechnic_business_org_types.sql` (see "Upgrading an existing database" below).
- **Calendar & utilization (panels in `/app` workspace after login, not API-only):** the Availability calendar panel calls `GET /api/resources/:id/availability?from=&to=` (per-day UTC, ≤62 days, remaining = total − peak booked). The Utilisation panel calls `GET /api/stats/utilization?from=&to=` (≤366 days; per-resource utilization % plus total labelled estimated BDT savings). Organisation profiles likewise have a create/list panel in `/app`. The dashboard also exposes scoped estimated savings.
- **Moderation:** provider listings start `pending`; only admin/moderator can activate/suspend. Providers may only pause their own active listing or resume their own paused listing **without edits**; a substantive provider edit to a live/paused listing sends it back to `pending` for re-moderation (no bait-and-switch, no suspended→paused→active bypass), and quantity cannot shrink below peak approved concurrency. Only the owning provider approves/rejects bookings or accepts proposals; moderators/admins may cancel bookings and reject proposals for safety but cannot act on a provider's behalf. Admins additionally list/suspend (non-demo, non-admin) users and hard-delete (non-demo) listings.

## D1 / SQLite compatibility

Only core SQLite is used through D1 prepared statements: parameter-bound queries, `INSERT … SELECT`, conditional `UPDATE` with `EXISTS`/`UNION`/`GROUP BY … HAVING` probe subqueries, and `LIMIT/OFFSET`. Guarded writes are each **one atomic statement**, so safety does not rely on interactive multi-statement transactions (not exposed by D1 like a classic SQL client) or on `db.batch()`. The exact `schema.sql` and the same statements execute under Node 22 `node:sqlite` in the test harness, which regression-tests the SQL locally without a Cloudflare account. The same schema/seed are also deployed on live D1 (APAC) and `/api/health` reports `db: true`; Playwright E2E and live smoke completed successfully. Playwright: 28/28 pass. Live smoke: 66/66 pass, with its synthetic test listing left paused.

## Disclosures (also in `/docs`)

- **Human team:** supplied the team brief/requirements (the only specific human contribution documented here); the human Team Leader owns the portal submission. No other human-coding claim is made.
- **Generative AI / orchestration:** Codex GPT-6 — orchestration/deployment. OpenCode CLI **2.4.1** — `opencode/muse-ember-1.1-free` (Muse Ember 1.1 Free): shipped Worker, unit tests, docs, demo script and smoke work; `opencode/flint-v1.1-free`: geographic module task reached the free usage limit; `opencode/crux-alpha-free`: alternate Next.js draft **discarded unused — no contribution to the shipped app**. All shipped code, schema, seed and tests were written/generated for this project; no code copied from existing projects/templates.
- **Dependencies:** none at runtime. No npm packages, CDNs, webfonts, images, or third-party APIs/datasets are used or loaded by the Worker (pages/assets are project-authored vanilla HTML/CSS/JS served from `/assets/*`).
- **Tooling (not shipped):** Wrangler **4.177.0** via `npx` for deployment; Node ≥22 built-ins (`node:sqlite`, `node:test`; verified v22.23.4) for tests.
- **Data:** all users/listings/bookings/organizations are synthetic demo data (`seed.sql`), including invented market-rate benchmarks used only for the labelled savings/cost estimates (never billing).

## Known limitations

Demo-grade auth (no email verification, password reset, or MFA); pending bookings do not reserve units until approved; no payments/deposits, messaging, notifications or identity verification (budgets are planning caps, not escrow); organization profiles are single-owner (no multi-member RBAC); matching is a transparent heuristic, not ML; utilization/savings use UTC day buckets and started-day billing estimates; API error messages are English-only (all controls are bilingual EN/বাংলা); login-attempt rows are not auto-pruned; seeded availability ends 2027-12-31. See `/docs` §7 for the full list.

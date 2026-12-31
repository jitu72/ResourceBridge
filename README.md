# ResourceBridge — SDG 17, Target 17.17 (Domain C), Bangladesh

Community sharing of equipment, venues and mentor time for schools, community
centres, youth clubs, libraries and NGOs. Providers list what they can lend;
requesters search, get **explainable matches**, and book; providers approve;
moderators/admins keep the directory safe. Overlapping bookings beyond
capacity are blocked.

**Domain:** C — SDG 17 “Partnerships for the Goals” · **Target 17.17:**
encourage and promote effective public, private and civil-society partnerships.

> **Single shipping app: `edge/` — Cloudflare Worker + D1.** No Next.js app
> ships. A discarded Next draft (see Disclosures) contributed nothing to it.

| Item | Detail |
|---|---|
| Live site | https://resourcebridge-edge.2023100000453.workers.dev/ · workspace `/app` · this documentation at `/docs` · health `/api/health` (verified `db: true`) |
| Deployment | Cloudflare Worker + D1 (`resourcebridge-edge-db`, APAC), seeded with synthetic demo data, deployed via Wrangler **4.177.0** |
| Documentation | Live `/docs` on the site above; ground truth in `PROJECT_CONTEXT.md` |
| Source | https://github.com/jitu72/ResourceBridge (`edge/` is the shipped app) |
| Portal | https://csspark.ieeecsseu.org/ — the **human Team Leader owns the portal submission**; final commit pushed and video URL supplied at that external handoff, on/before **31 Dec 2026, 18:00 Dhaka** (no SHA or video URL is hardcoded here) |
| Data | **100% synthetic demo data** (`edge/seed.sql`); labelled cost/savings estimates only |

## Run and test

Requires **Node >= 22** (`edge/package.json` engines); verified on
**Node v22.23.4**. Zero runtime npm dependencies; no install step.

```bash
cd edge
npm test        # node --test tests/*.test.mjs — 38/38 pass (verified)
npm run check   # node --check on the three Worker sources
```

Playwright E2E and live smoke checks completed successfully. Playwright: **28/28 pass**. Live smoke: **66/66 pass**, with its synthetic test listing left paused.

BridgeAI and Resource Map architecture, security, model disclosure and limitations are documented in [AI_DISCLOSURE.md](AI_DISCLOSURE.md). BridgeAI is disabled safely unless a server-side OpenRouter key is configured.

## Deploy (already deployed; repeat only to redeploy)

```bash
cd edge
npx wrangler d1 execute resourcebridge-edge-db --file=schema.sql
npx wrangler d1 execute resourcebridge-edge-db --file=seed.sql
npx wrangler deploy   # main: src/index.js, D1 binding: DB; Wrangler 4.177.0 used
```

## Login (pre-created demo accounts — no registration needed)

Open `/app`, use the **“Log in to your workspace”** form at the top (email +
password → **Log in**). A session cookie is set; use **Log out** in the header
to switch accounts. Self-registration as requester/provider also exists at
`/app` (the collapsible “Create an account” form, password ≥10); admin and
moderator accounts cannot self-register.

| Role | Email | Password |
|---|---|---|
| Admin | `admin@resourcebridge.demo` | `AdminDemo!2026` |
| Moderator | `moderator@resourcebridge.demo` | `ModeratorDemo!2026` |
| Provider | `provider@resourcebridge.demo` | `ProviderDemo!2026` |
| Provider 2 | `provider2@resourcebridge.demo` | `Provider2Demo!2026` |
| Requester | `requester@resourcebridge.demo` | `RequesterDemo!2026` |
| Requester 2 | `requester2@resourcebridge.demo` | `Requester2Demo!2026` |

Seeded demo accounts (and seeded resources 1–9) are protected: admins cannot
suspend/delete them. Live `/docs` repeats these credentials and per-role
exercises.

## How it works

- **Matching** (`edge/src/matching.js`): base ≤120 — category 40 (exact;
  20 partial) + keywords ≤30 + location 20 + availability ≤15 (5 when no
  dates given) + free bonus 5 + peak capacity 10 — plus shared objectives ≤20
  and budget fit ≤10 **only when supplied** (max ≤150). Every point returns a
  bilingual (EN/বাংলা) reason. Capacity uses **peak concurrently-approved
  quantity** in the window; disjoint bookings never sum. Outside-window,
  over-budget or insufficient-capacity resources are excluded.
- **Bookings:** creation and approval both enforce peak capacity atomically
  (single SQL statement, `409` with no state change on violation). Approval
  is a conditional `UPDATE … WHERE status='pending'`; only the owning
  provider approves/rejects.
- **Workspace panels (all in `/app` after login):** organisations (create/
  list + match selector), availability calendar (per-day UTC remaining =
  total − peak booked), utilisation and estimated BDT savings, dashboards.
- **Money:** BDT poisha throughout (100 poisha = ৳1). DB columns are
  `*_poisha` (`price_per_day_poisha`, `market_rate_per_day_poisha`,
  `budget_poisha`); API/UI fields use `*_bdt_poisha` (both accepted on
  input). Estimated costs/savings are **labelled estimates** vs
  provider-declared demo market benchmarks (`savingsIsEstimate: true`) —
  never billing figures, and savings never affect the score.
- **Auth:** PBKDF2-HMAC-SHA256 (100k iterations), SHA-256-hashed session
  tokens (7-day `HttpOnly`), `X-ResourceBridge-Action: 1` header required on
  cookie mutations, `429` after 10 failed logins/10 min per email.

## Dependencies, runtime and assets

| Component | Detail |
|---|---|
| Runtime deps | **None** (`edge/package.json` v0.1.0, zero deps, no lockfile). No CDN, webfonts, images or third-party APIs; pages/assets are vanilla HTML/CSS/JS authored for this project and served by the Worker from `/assets/*` |
| Tests/dev | Node ≥22 built-ins only (`node:sqlite`, `node:test`); verified on v22.23.4 |
| Platform | Cloudflare Workers + D1 only (hosting/TLS/database): Worker `compatibility_date = "2024-11-01"`, D1 binding `DB`. Wrangler 4.177.0 via `npx` for deployment — a tool, not a bundled/runtime dependency |

## Disclosures

- **Human team:** supplied the team brief/requirements (the only specific
  human contribution documented here); the human **Team Leader owns the
  portal submission**. No other human-coding claim is made.
- **Codex GPT-6:** orchestration and deployment.
- **OpenCode CLI 2.4.1**, exact model IDs used with it:
  - `opencode/muse-ember-1.1-free` (Muse Ember 1.1 Free) — shipped Worker,
    unit tests, these docs, demo script and smoke work.
  - `opencode/flint-v1.1-free` — Playwright E2E work, 28/28 pass; live smoke 66/66 pass.
  - `opencode/crux-alpha-free` — explored an alternate Next.js draft that
    was **discarded unused**: no contribution to the shipped `edge/` app.
- **Synthetic data only.** All users, listings, bookings, proposals and
  organisations are invented demo data; market-rate benchmarks are invented
  demo values used solely for the labelled savings estimate. The demo
  passwords above are the required judge test accounts; no real credentials
  are committed. Cloudflare supplies the platform only.

## Known limitations (summary — details in live `/docs` §7)

Demo-grade auth (no email verification, reset or MFA); no payments,
messaging, notifications or identity verification; human moderation
required; heuristic (not ML) matching; UTC dates; seeded availability ends
2027-12-31; free-tier ceilings.

## Files

`README.md` (this file) · `PROJECT_CONTEXT.md` (concise ground truth) ·
`TASKS.md` (remaining handoff) · `SUBMISSION.md` (portal fields) ·
`docs/demo-script.md` (2:40 video script) · `edge/` (the app; see
`edge/README.md`).

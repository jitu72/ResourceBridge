# Project Context — ResourceBridge

Ground truth from `edge/src/{index,pages,matching}.js`, `edge/{schema,seed}.sql`,
`edge/wrangler.toml`, `edge/package.json` and `edge/tests/`. Live site:
https://resourcebridge-edge.2023100000453.workers.dev/ (`/`, `/app`, `/docs`,
`/api/health` verified, `db: true`).

## Identity and use cases

- **Domain C — SDG 17 “Partnerships for the Goals”, UN Target 17.17**
  (effective public/private/civil-society partnerships).
- **Providers:** schools, community centres, youth clubs, libraries, NGOs and
  individuals lending halls, equipment and mentor time.
  **Requesters:** students, teachers, community groups and NGOs needing a
  resource for a stated window.
- **Problem:** idle halls/projectors/laptops/kit/mentor hours coexist with
  unmet nearby needs; phone/word-of-mouth discovery has no capacity check
  (double-booking), no match reasons and no moderation.

## Architecture (single shipping app)

One Cloudflare Worker (`edge/src/index.js`) + one D1 database; vanilla JS,
**zero runtime dependencies**, no build step, no KV/Queues/R2, no external
APIs. Worker-served pages (`edge/src/pages.js`): `/` directory, `/app`
workspace, `/docs`, `/assets/app.js|styles.css`. EN/বাংলা toggle (localStorage).

```
edge/  wrangler.toml (compatibility_date 2024-11-01, D1 binding DB)
       schema.sql    users, sessions, auth_attempts, resources, bookings,
                     proposals, organizations
       seed.sql      synthetic demo data (see below)
       src/index.js  routing, PBKDF2 auth, sessions, RBAC APIs, moderation, stats
       src/matching.js  pure scorer: peakConcurrentQuantity, estimateBDT,
                     scoreResource, rankMatches
       src/pages.js  HTML/CSS/vanilla-JS UI + /docs page
       tests/        api/matching/pages suites + node:sqlite D1 shim (helpers.mjs)
```

Deployed via Wrangler **4.177.0** to Cloudflare D1 (APAC), seeded; see
`edge/README.md` for commands. Attribution/dependencies: `README.md` §Disclosures.

## Data model

- `users.role ∈ requester|provider|moderator|admin`; `status ∈ active|suspended`.
- `resources`: quantity, `price_per_day_poisha` + `market_rate_per_day_poisha`
  (BDT poisha; **API/UI alias `*_bdt_poisha`**, both accepted on input),
  availability window, `status ∈ pending|active|paused|suspended` (public: active only).
- `bookings`: `pending|approved|rejected|cancelled`, quantity + UTC window.
- `proposals`: `open|accepted|rejected|withdrawn`, optional provider/resource/budget
  (`budget_poisha` in DB, `budget_bdt_poisha` in API).
- `organizations`: single owner account (no multi-member RBAC), district,
  shared objectives, budget (`budget_poisha`/`budget_bdt_poisha`); feeds matching.
- **Seed (all synthetic):** 6 users, 9 resources (8 active + 1 paused),
  3 bookings (1 approved projector 2027-01-10; 2 pending), 2 open proposals,
  3 organisations. Market benchmarks are invented demo values.
  Availability 2026-01-01 → 2027-12-31.

## Core rules

- **Auth:** PBKDF2-HMAC-SHA256, 100k iterations, per-user salt; only SHA-256 of
  the random token stored; 7-day `HttpOnly; SameSite=Lax` cookie (Secure on
  HTTPS); revoked on logout/suspension. Cookie mutations require
  `X-ResourceBridge-Action: 1` (Bearer clients exempt). ≥10 failures/10 min
  per email → `429`. Registration: requester/provider only, password ≥10.
- **Matching:** base 120 = category ≤40 (exact 40, partial 20) + keywords ≤30
  (10/hit) + location ≤20 + availability ≤15 (5 if no dates) + free 5 +
  capacity ≤10; +objectives ≤20 and +budget ≤10 only when supplied (max ≤150).
  Bilingual reasons per component. Excluded: outside window, estimated cost
  over budget cap, or peak capacity insufficient. **Peak** = max concurrently
  approved quantity at any instant in the window (disjoint bookings don't sum).
- **Estimates (labelled):** cost = listed price × qty × started days;
  savings = max(0, market − listed) × qty × started days, only if market >
  listed; `savingsIsEstimate: true`. Planning estimates, never billing; savings
  are never scored.
- **Overlap:** create (`INSERT … SELECT … WHERE NOT EXISTS`) and approve
  (conditional `UPDATE … WHERE status='pending' AND NOT EXISTS`) evaluate the
  peak predicate atomically in one SQL statement; violation → `409`, no change.
- **Listings:** create → `pending` (admin-created may start active). Owner may
  pause `active→paused` / resume `paused→active` **without edits**; substantive
  owner edit of live/paused listing → back to `pending`. Quantity can't drop
  below peak approved. Only moderator/admin activate/suspend; only admin
  hard-deletes, and seeded resources 1–9 are protected. Seeded demo users
  cannot be suspended. Only the owning provider approves/rejects bookings or
  accepts proposals; moderators/admins may cancel bookings / reject proposals
  but never act on a provider's behalf.

## Roles (server-enforced on every route)

- **Requester:** search/match, create/cancel own bookings, create/withdraw proposals.
- **Provider:** create listings (→pending), pause/resume own, approve/reject/
  cancel own-resource bookings, accept/reject proposals addressed to them.
- **Moderator:** activate/suspend listings, moderation queue, cancel any
  booking, reject/close proposals. Cannot approve bookings or accept proposals
  for a provider; cannot manage users.
- **Admin:** moderator powers + list/suspend (non-demo, non-admin) users,
  hard-delete non-seeded listings.
- Anonymous: `/`, active `/api/resources`, `/api/matches`, `/api/organizations`,
  `/api/resources/:id/availability` (active), `/api/stats/utilization`, `/api/health`.

## `/app` workspace and API

After login at `/app`, the workspace includes **panels for organisations**
(create/list, match organisation selector), **availability calendar**
(resource picker; per-day UTC remaining = total − peak booked; API ≤62 days),
**utilisation** (API ≤366 days; % + labelled estimated savings), matching,
directory, booking, proposals, provider listings, moderation and admin users.
BridgeAI is an authenticated optional `POST /api/bridge-ai` requirement extractor with deterministic fallback. `GET /api/explore` adds Haversine filtering and synthetic coordinates for the Resource Map. API: `GET /api/health`; `POST /api/auth/{register,login,logout}`, `GET /api/auth/me`;
`GET|POST /api/resources`, `GET|PATCH|DELETE /api/resources/:id`,
`GET /api/resources/:id/availability`; `GET /api/matches` (incl.
`organization_id`, `objectives`, `max_budget_bdt_poisha`);
`GET|POST /api/bookings`, `PATCH /api/bookings/:id`;
`GET|POST /api/proposals`, `PATCH /api/proposals/:id`; `GET /api/dashboard`;
`GET|POST /api/organizations`, `GET|PATCH /api/organizations/:id`;
`GET /api/stats/utilization`; `GET /api/admin/moderation`, `GET|PATCH /api/admin/users[/:id]`.

## Tests and limitations

`cd edge && npm test` on Node **v22.23.4**: **38/38 pass**; `npm run check`
passes. Coverage: logins/RBAC, 401/403/429, registration, public search,
listing lifecycle, booking overlap on create+approve (incl. concurrent rival
approvals), proposals, dashboards, matching scores/exclusions, orgs,
calendar, utilisation, pages/assets/404/health. Playwright E2E and live smoke completed successfully. Playwright: **28/28 pass**. Live smoke: **66/66 pass**, with its synthetic test listing left paused.

Limitations: demo-grade auth (no verification/reset/MFA); no payments,
messaging, notifications or identity verification. Resource Map uses synthetic coordinates and straight-line distance (handover off-app);
human moderation, text-only listings); heuristic not ML matching; UTC dates;
login-attempt rows never auto-pruned; free-tier ceilings; seeded windows end
2027-12-31; organisations single-owner.

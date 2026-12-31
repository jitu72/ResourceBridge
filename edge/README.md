# ResourceBridge Edge (MVP fallback)

An original, deployable **Cloudflare Worker + D1** implementation of ResourceBridge:
community members list equipment, venues and mentor time; requesters search,
get **explainable matches**, and book; providers approve; admins/moderators
moderate. Vanilla JavaScript throughout — **zero runtime npm dependencies**,
free-tier friendly (one Worker + one D1 database, no KV/Queues/R2, no external
APIs, no build step).

Live pages: `/` (public directory), `/app` (workspace), `/docs` (documentation).
API base: `/api/...`. Health: `/api/health`.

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

Self-registration for requester/provider also works at `/app`; admin/moderator
accounts can never be self-registered. Roles actually implemented (enforced
server-side on every route): `requester`, `provider`, `moderator`, `admin`.

## Run the tests (Node 22, no Cloudflare account needed)

```bash
cd edge
npm test            # node --test tests/*.test.mjs
npm run check       # syntax check of the Worker sources
```

`tests/helpers.mjs` wraps Node 22's built-in `node:sqlite` in a D1-compatible
adapter, applies the exact `schema.sql` + `seed.sql` to a fresh in-memory
database per test env, and drives the real Worker `fetch` handler. Coverage:
demo logins for every role, wrong-password/rate-limit, registration rules,
CSRF header, public search, listing moderation flow, booking overlap on both
create and approve (409), proposal RBAC, role-scoped dashboards, matching
scores/reasons, and the `/`, `/app`, `/docs` pages.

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

Wrangler is invoked via `npx` (official Cloudflare CLI) — it is **not** a
bundled dependency of this project and `npm install` is never required.

## Layout

```
edge/
  wrangler.toml          Worker + D1 binding config
  schema.sql             D1/SQLite schema (users, sessions, resources, bookings, proposals)
  seed.sql               synthetic demo users/listings/bookings/proposals
  src/index.js           Worker: routing, auth (PBKDF2 sessions), RBAC APIs
  src/matching.js        pure explainable-matching scorer (unit-tested)
  src/pages.js           HTML/CSS/JS page templates (EN/বাংলা toggle)
  tests/                 Node 22 node:test suites (api, matching, pages)
  scripts/hash-password.mjs   regenerate a seed password hash
```

## How the core rules work

- **Sessions:** login verifies PBKDF2-HMAC-SHA256 (100k iterations, per-user
  salt), stores only the SHA-256 hash of a random session token server-side
  (7-day expiry, revoked on logout/suspension), and sets an `HttpOnly`
  cookie. Cookie-authenticated mutations must send
  `X-ResourceBridge-Action: 1`; 10 failed logins/10 min per email → `429`.
- **Overlap prevention:** at booking creation and approval, the sum of
  *approved* overlapping quantities (`start < reqEnd AND end > reqStart`)
  plus the requested quantity must not exceed the resource quantity, else
  `409` and no state change. Approval is a conditional
  `UPDATE … WHERE status='pending'`.
- **Matching:** score = category (≤40) + keywords (≤30) + location (≤20) +
  availability (≤15) + free bonus (5) + capacity (≤10); every point returns a
  bilingual reason. Ineligible resources (outside window / insufficient
  units) are excluded.
- **Moderation:** provider listings start `pending`; only admin/moderator can
  activate or suspend. Admins additionally list/suspend users and hard-delete
  listings.

## Disclosures (also in `/docs`)

- **Generative AI:** this codebase was drafted with assistance from an AI
  coding model (**Muse Ember 1.1 Free**, via the OpenCode CLI) from the
  team's brief and `docs/competition.md`. All code, schema, seed data and
  tests were written/generated for this project in this session and verified
  by the test suite. No code was copied from existing projects or templates.
- **Dependencies:** none at runtime. No npm packages, CDNs, fonts, images,
  or third-party APIs/datasets are used or loaded by the Worker.
- **Tooling (not shipped):** Wrangler CLI via `npx` for deployment; Node 22
  built-ins (`node:sqlite`, `node:test`) for tests.
- **Data:** all users/listings/bookings are synthetic demo data (`seed.sql`).

## Known limitations

Demo-grade auth (no email verification, password reset, or MFA); booking
creation is check-then-insert (approval is conditional — add a transaction/
lock before heavy concurrent production use); no payments, messaging, maps,
notifications or identity verification; matching is a transparent heuristic,
not ML; dates are UTC ISO-8601; login-attempt rows are not auto-pruned;
seeded availability ends 2027-12-31. See `/docs` §7 for the full list.

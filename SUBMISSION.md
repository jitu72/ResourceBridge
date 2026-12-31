# Submission — portal-ready fields

Portal: https://csspark.ieeecsseu.org/ · One entry per team; the **human
Team Leader owns the portal submission**. All links, credentials, video and
repo must be the **exact same version**. Final commit pushed on/before
**31 Dec 2026, 18:00 Dhaka** (see handoff notes at the end).

## Project Info

- **Project title:** ResourceBridge
- **Domain:** C — SDG 17 Partnerships for the Goals · **UN Target:** 17.17
  (encourage/promote effective public, private and civil-society partnerships)
- **Intended users:** Bangladesh community providers (schools, community
  centres, youth clubs, libraries, NGOs, individuals) lending halls,
  equipment and mentor time; requesters (students, teachers, community
  groups, NGOs) who need them for a defined window.
- **Problem statement:** Idle community resources coexist with unmet needs.
  Discovery by phone/word-of-mouth has no capacity check (double-booking), no
  explanation for why a resource fits, and no moderation — so partnerships
  under SDG 17.17 fail to form reliably.
- **Working features (live `edge/` Worker + D1):** public bilingual
  (EN/বাংলা) directory at `/`; workspace at `/app` with dashboards,
  organisations, availability calendar, utilisation/estimated-savings panels;
  explainable matching with per-point reasons (base ≤120, ≤150 with
  objectives/budget supplied; peak-concurrency capacity; availability/budget
  exclusion); booking request→provider approve/reject/cancel with atomic
  overlap prevention (`409`); proposals; provider listings with moderation
  lifecycle (`pending→active/paused/suspended`); role-based access throughout;
  documentation at `/docs`.
- **Known limitations:** demo-grade auth (no email verification/reset/MFA);
  no payments/messaging/notifications/identity verification; human
  moderation; heuristic (not ML) matching; UTC dates; seeded availability
  ends 2027-12-31. Details: live `/docs` §7 and `PROJECT_CONTEXT.md`.

## Live Application Link

https://resourcebridge-edge.2023100000453.workers.dev/
(workspace `/app`; documentation `/docs`; health `/api/health` verified
`db: true`; publicly accessible over HTTPS with no sign-up or payment needed
to browse — demo logins below for role features)

## Role-Based Demo Credentials (no registration needed)

Log in at `/app` via the top **“Log in to your workspace”** form (email +
password → Log in); switch accounts with **Log out** in the header.

| Role | Email | Password |
|---|---|---|
| Admin | `admin@resourcebridge.demo` | `AdminDemo!2026` |
| Moderator | `moderator@resourcebridge.demo` | `ModeratorDemo!2026` |
| Provider | `provider@resourcebridge.demo` | `ProviderDemo!2026` |
| Provider 2 | `provider2@resourcebridge.demo` | `Provider2Demo!2026` |
| Requester | `requester@resourcebridge.demo` | `RequesterDemo!2026` |
| Requester 2 | `requester2@resourcebridge.demo` | `Requester2Demo!2026` |

Synthetic data only (`edge/seed.sql`). Seeded accounts/resources are
protected (admin cannot suspend/delete them). Self-registration
(requester/provider, password ≥10) also works at `/app`; admin/moderator
cannot self-register.

## Demo Video Link

To be supplied by the Team Leader at the final external handoff, after
recording the live build per `docs/demo-script.md` (Public YouTube/Google
Drive, ≤3:00 including titles/credits, target 2:40, English narration or
captions, synthetic-data/estimate labels on screen). Paste the verified URL
into the portal then — no URL is invented here.

## Documentation + Source + Tests

- **Docs:** https://resourcebridge-edge.2023100000453.workers.dev/docs
  (live, same build), plus repo `README.md` + `PROJECT_CONTEXT.md`.
- **Source:** https://github.com/jitu72/ResourceBridge — single shipped app
  is `edge/` (Cloudflare Worker + D1), not Next.js.
  Final commit ID: enter the output of `git rev-parse HEAD` obtained **after**
  the final push (handoff step — a SHA cannot be hardcoded inside its own commit).
- **Run/test:** Node ≥22 (verified v22.23.4); `cd edge && npm test` →
  **46/46 pass**; `npm run check` passes. Playwright E2E **28/28 pass** and live smoke **66/66 pass**. The smoke listing was left paused.
- **Deploy:** Wrangler **4.177.0** via `npx` (tool only, not a runtime
  dependency): `wrangler d1 execute … schema.sql`, `… seed.sql`,
  `wrangler deploy`. D1 seeded in APAC; `/api/health` verified `db: true`.
- **Dependencies:** none at runtime (`edge/package.json` v0.1.0, zero deps,
  no lockfile); no CDN/fonts/images/third-party APIs. Tests use Node
  built-ins (`node:sqlite`, `node:test`). Worker `compatibility_date 2024-11-01`.

## Impact + Business Model

- **Demonstrated/tested:** ranked explainable matches; pending→approved
  bookings; overlap blocked at peak concurrency with `409`; moderation
  pending→active; organisations/calendar/utilisation panels in `/app`; RBAC denials.
- **Estimate only (labelled):** BDT savings vs provider-declared demo market
  benchmarks, e.g. projector listed ৳500/day vs benchmark ৳800/day → ~৳300/day
  estimated saving (`savingsIsEstimate: true`). Not cash saved, not billing;
  no measured time-saved claim.
- **Model (plan, not current revenue):** free lending/access for community
  users; funded by optional institutional memberships (schools/NGOs/
  universities pay for organisation profiles, utilisation reporting and
  priority support) plus university/community sponsorship of hosting.
  Adoption via campus, school and NGO/community-centre partners in
  Bangladesh districts; maintained by the team on Cloudflare free tier initially.

## Disclosures

Human team: supplied the team brief/requirements (the only specific human
contribution documented here); the human Team Leader owns this portal
submission. Codex GPT-6: orchestration/deployment. OpenCode CLI 2.4.1 —
`opencode/muse-ember-1.1-free`: shipped Worker, unit tests, docs, demo
script and smoke work; `opencode/flint-v1.1-free`: Playwright work, 28/28 pass; live smoke 66/66 pass; `opencode/crux-alpha-free`: discarded Next.js draft,
no contribution to the shipped app. All data synthetic; costs/savings are
labelled estimates. No real credentials committed (demo accounts above are
the required judge test accounts). Cloudflare Workers + D1 supply hosting,
TLS and database only. Stop all edits by 18:00 Dhaka, 31 Dec 2026.

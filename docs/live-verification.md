# Live verification — deployed ResourceBridge Edge

- **Base URL verified:** `https://resourcebridge-edge.2023100000453.workers.dev`
- **Script:** `edge/scripts/live-smoke.mjs` (Node `fetch` only, zero dependencies)
- **Rerun:** `node edge/scripts/live-smoke.mjs` (exit `0` = all checks pass, `1` = any FAIL/BLOCKED/problem; problems are printed, never hidden)
- **Node:** `v22.23.4` · **Runs:** two consecutive full runs, both `PASS 66/66, FAIL=0, BLOCKED=0`
- **Scope honoured:** only the six public synthetic demo logins; normal supported inputs only (no fuzzing, no wrong-password/lockout probing, no suspend/delete attempts on seeded rows); no deployment, no Git, no production credentials. Seeded resources/users/organizations were only **read**. Each run creates exactly one uniquely labelled (`LIVE-SMOKE-<token>`) listing, exercises it, then the owner **pauses** it.

## Run summary (exact timestamps)

| Run | Label token | Start (UTC / Dhaka) | End (UTC / Dhaka) | Duration | Created (resource / booking A / booking B / proposal) | Result |
|---|---|---|---|---|---|---|
| 1 | `ls202612310834438d40f760ef` | `2026-12-31T08:34:43.384Z` / 14:34:43 | `2026-12-31T08:35:05.131Z` / 14:35:05 | 21,747 ms | 11 / 5 / 6 / 3 | PASS 66/66, exit 0 |
| 2 (canonical below) | `ls202612310835403941b8b621` | `2026-12-31T08:35:40.517Z` / 14:35:40 | `2026-12-31T08:36:01.239Z` / 14:36:01 | 20,722 ms | 12 / 7 / 8 / 4 | PASS 66/66, exit 0 |

Both runs: booking window `2027-02-14T09:00:00.000Z..2027-02-14T17:00:00.000Z` (today +45 days, 8h = 1 started day), listing availability `2027-02-07T09:00:00.000Z..2027-03-16T17:00:00.000Z`, quantity 1, price 10,000 poisha/day, market benchmark 20,000 poisha/day. Booking C (create over approved capacity) correctly produced **no row** in both runs. Final listing status both runs: `paused`. Timestamps below are run-2 UTC (Dhaka = UTC+6).

## Observed outcomes — run 2

### Public pages, health, docs

| Check | Observed | At (UTC) |
|---|---|---|
| `pub-01` `GET /api/health` | 200 `{ok:true, db:true, service:"resourcebridge-edge"}` | 08:35:40.807 |
| `pub-02` `GET /` | 200 `text/html`, contains `id="homeSearch"` | 08:35:40.823 |
| `pub-03` `GET /app` | 200 `text/html`, contains `id="loginForm"` | 08:35:40.844 |
| `pub-04` `GET /docs` | 200 `text/html`, contains “Demo credentials” | 08:35:40.863 |
| `pub-05` `GET /assets/app.js` | 200 JS, contains `/api/auth/login` | 08:35:40.883 |
| `pub-06` `GET /assets/styles.css` | 200 CSS, contains `:root` | 08:35:40.897 |
| `pub-07` `/docs` credentials | all 6 demo emails + passwords published on `/docs` present | 08:35:40.913 |
| `pub-08` public directory | 200, ids `[9,8,6,5,4,3,2,1]`, all `active`, seeded paused id 7 absent | 08:35:41.074 |
| `pub-09` label uniqueness pre-check | public search `q=<token>` → `total=0` before creation | 08:35:41.244 |

### Actual login + dashboard — all six roles

Every login returned 200 with correct email/role/`status:"active"`, a Bearer token, and an `HttpOnly; SameSite=Lax` `rb_session` cookie; `GET /api/auth/me` echoed the same user. Dashboard counts are snapshots at that instant (they include run-1 script rows left paused/approved and one pre-existing parallel booking — see Caveats); scope assertions (provider `mine`, requester bookings/proposals) held exactly.

| Role (user id) | Login / me / dashboard (UTC) | Dashboard observed (pre-create) |
|---|---|---|
| admin@… (1, admin) | 08:35:41.621 / .718 / 42.390 | resources 10, bookings {pending 2, approved 3, rejected 1, cancelled 0}, openProposals 2, pendingResources 0, est. savings 70,000 poisha, `savingsIsEstimate:true` |
| moderator@… (2, moderator) | 08:35:43.287 / .376 / 43.951 | same global counts as admin (moderator scope = all) |
| provider@… (3, provider) | 08:35:44.659 / .751 / 45.266 | own resources 5 (4 seeded + run-1 paused 11), bookings {1,3,1,0}, est. savings 70,000 |
| provider2@… (4, provider) | 08:35:45.891 / .985 / 46.518 | own resources 5 (seeded), bookings {1,0,0,0}, est. savings 0 |
| requester@… (5, requester) | 08:35:47.093 / .186 / 47.723 | active resources 8, bookings {1,3,0,0}, est. savings 70,000 |
| requester2@… (6, requester) | 08:35:48.432 / .521 / 49.057 | active resources 8, bookings {1,0,1,0}, est. savings 0 |

Role-specific observed: admin `GET /api/admin/users` (08:35:42.544) 200, exactly the 6 demo emails, no `password_hash`/`password_salt`; admin + moderator `GET /api/admin/moderation` (08:35:42.932 / 44.332) 200 with all four arrays; provider/provider2 `?mine=1` rows all `provider_id`=own id (08:35:45.501 / 46.748); requester/requester2 bookings and proposals lists all `requester_id`=own id (08:35:47.885–49.390). Cookie-session `GET /api/auth/me` as provider: 200 (08:35:49.477). Logout revocation: provider2 logout 200 then `/me` 401 (08:35:49.737); provider likewise at the end (08:36:00.549).

### Listing lifecycle + moderation

- **Create as provider** (`create-01`, 08:35:49.983): `POST /api/resources` → **201**, id **12**, `status:"pending"`, `provider_id:3`, quantity 1, title `[LIVE-SMOKE-ls202612310835403941b8b621] Synthetic classroom projector (test only)`.
- Pending is private (`create-02/03/04`, 08:35:50.140/.235/.386): public search `total=0`; anonymous `GET /api/resources/12` → 404 `not_found`; owner GET → 200 `pending`.
- **Moderation queues contain it**: moderator (08:35:50.738) and admin (08:35:51.119) `pendingResources=[12]`. **Moderator activates** (`mod-activate`, 08:35:51.441): PATCH → 200 `active`. Public single + search then find it (`mod-03`, 08:35:51.687).

### Organizations, matching, calendar

- **Org (seeded, read-only; no org row created)** (`org-01/02`, 08:35:51.782/.868): public list ids `[3,1,2]`; `GET /api/organizations/1` → Dhaka Community Learning Centre, district Dhaka, `budget_bdt_poisha:5000000`. Creating a test org was deliberately avoided: there is no delete endpoint, so it would leave an undeletable row; the seeded org is exercised read-only via `organization_id=1` matching instead.
- **Matching, explicit params** (`match-01`, 08:35:52.632): hit present, **score 95/120** — breakdown category 40, keywords 10, location 20, availability 15, price 0, capacity 10; `availableQuantity:1`, estimated cost 10,000 poisha, estimated savings 10,000 poisha with `savingsIsEstimate:true`; every reason carries both `en` and `bn`.
- **Matching with `organization_id=1`** (`match-02`, 08:35:53.429): organization echoed id 1, hit present, **score 85/150** (`maxScore:150`, objectives 20 pts, budget 10 pts) — consistent with `/docs` “120–150” wording.
- **Calendar after approval** (`cal-01`, 08:35:56.083): `GET /api/resources/12/availability` 3 UTC buckets — 2027-02-13 peak 0/remaining 1, **2027-02-14 peak 1/remaining 0**, 2027-02-15 peak 0/remaining 1.
- **Matching at peak capacity** (`match-03`, 08:35:57.564): busy window (2027-02-14) → test id **absent** (excluded); disjoint next-day window → present, `availableQuantity:1`, score 35.

### Bookings — approval, both conflict paths, rejection

- Booking A, requester (08:35:53.763): 201 **pending**, id **7**, provider 3. Booking B, requester2, same window (08:35:54.079): 201 **pending**, id **8** (pending does not reserve — matches `/docs`).
- **Approve A** by owning provider (08:35:54.456): 200 `approved`.
- **Approve B → conflict** (08:35:54.970): **409** `overlap` — “Overlap: approving would exceed capacity at peak concurrency (1 already approved at the busiest instant + 1 requested > 1 available). Booking left pending.” B verified still `pending` (08:35:55.222), then provider **rejects B** → 200 `rejected` (08:35:55.538).
- **Create C over approved capacity** (08:35:55.926): **409** `overlap` — “Overlap: at the busiest instant in that window 1 unit(s) are already approved, leaving 0 actually available; 1 were requested.” No booking row created.

### Proposal + acceptance, utilization, dashboard after approval

- **Proposal** (08:35:57.946): requester → 201 `open`, id **4**, `provider_id:3`, `resource_id:12`, labelled `[LIVE-SMOKE-…]`. **Accept** by addressed provider (08:35:58.275): 200 `accepted`.
- **Utilization** (`util-01`, 08:35:58.997), range 2027-02-14→16, queried before pausing: row for resource 12 — `utilizationPercent:16.67`, `bookedUnitDays:0.33`, `capacityUnitDays:2`, `estimatedSavingsBdtPoisha:10000`, `savingsIsEstimate:true` (totals resources 9, 0.67%).
- **Provider dashboard after approval** (08:35:59.608): resources 6 (5 prior + test 12), bookings {pending 1, approved 4, rejected 2, cancelled 0}, est. savings 80,000 poisha.

### Cleanup (archive)

- Owner **pause** (`pause-01`, 08:35:59.912): 200 `paused`. Verified (`pause-02`, 08:36:00.309): public search `total=0`, anonymous single GET 404, owner GET 200 `paused`. Sessions logged out (provider explicitly verified revoked; others best-effort in `finally`). Run-1 listing 11 was paused identically (08:35:03.499Z). A `finally` pause/suspend fallback in the script covers mid-flow failures.

## Post-run state snapshot — 2026-12-31 14:36:16 Asia/Dhaka (08:36:16Z)

Read-only re-check: admin “mine=all” listing ids/statuses `11:paused, 12:paused` (provider 3), seeded `1–6,8,9:active`, `7:paused`; public ids `[9,8,6,5,4,3,2,1]`; public search `q=ls20261231` → `total=0`. Script-created rows remaining, all clearly labelled: bookings **5,7 approved** and **6,8 rejected** (on resources 11,12), proposals **3,4 accepted**. No booking C exists. Admin dashboard then: resources 11, bookings {pending 2, approved 4, rejected 2, cancelled 0}, pendingResources 0.

## Docs-vs-behaviour comparison

Live `/docs` matched every positively tested behaviour: demo credentials table (all six present and working), pending→moderation activation, peak-concurrency (not sum) overlap wording and error messages, matching ceiling 120 base / 150 with organization+budget, and the organizations / availability / utilization API rows (all three exercised successfully above). Negative-RBAC wording in `/docs` (e.g. moderator may not approve a booking on a provider's behalf) is consistent with `edge/src/index.js`, but was **not** probed live here — see exclusions below.

## Problems, caveats, exclusions (reported, not faked)

1. **Script checks: no failures.** 66/66 PASS in both runs; no BLOCKED checks. Nothing below was counted as a pass.
2. **Concurrent live activity during run 1 (not this script).** At 08:34:45Z admin dashboard already showed a transient resource id 10 (`pendingResources:1`, provider “mine” included id 10 at 08:34:48Z); by 08:35:14Z a moderator GET of id 10 returned 404 (it had been deleted by someone else). A pre-existing approved booking id 4 on seeded resource 2 (“Rehearsal (not final take) classroom demo”) also predates/parallels these runs. This script created/modified/deleted none of those rows; global dashboard counts are therefore snapshots, which is why the script asserts exact values only for its own rows and `>=`/presence for globals.
3. **Client probe note (not an app failure).** An exploratory Python `urllib` request (default UA) to HTML/API paths received Cloudflare 403s at ~08:34Z, while `curl` and Node `fetch` (default and script UA) returned 200 throughout. The deliverable uses Node `fetch`, which the deployment accepts.
4. **Deliberately not tested live** (scope: supported normal inputs, no adversarial probing): wrong-password/429 lockout, missing-CSRF-header 403, RBAC 403 denials, admin suspend/protect-demo rules, hard-delete, self-registration. These rest on local tests/source, not on this live run.
5. **Surface limits:** pages/docs were verified by fetching live HTML/assets and asserting content (no browser rendering/click-paths — fetch-only per brief); mutations used the supported Bearer-session path (cookie `/me` also verified), not browser form submits. Organization creation was read-only by design (see above). Paused test listings/bookings/proposals remain visible to logged-in demo roles as labelled `[LIVE-SMOKE-…]` history; they are invisible publicly.

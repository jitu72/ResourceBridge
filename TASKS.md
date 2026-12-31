# Tasks — remaining handoff (stop all edits by 18:00 Dhaka, 31 Dec 2026)

Portal: https://csspark.ieeecsseu.org/ — the **human Team Leader owns the
portal submission** (one entry, every field, same version everywhere).
Booklet cutoff: final commit pushed on/before 31 Dec 2026, 18:00 Dhaka.
This pass made no Git operations, deployments or uploads.

## Done and verified

- [x] Shipped app is `edge/` only (Cloudflare Worker + D1); discarded Next
  draft (`opencode/crux-alpha-free`) contributed nothing to it.
- [x] Deployed live and verified publicly over HTTPS:
  https://resourcebridge-edge.2023100000453.workers.dev/ , `/app`, `/docs`,
  `/api/health` → `db: true`. D1 seeded in APAC via Wrangler 4.177.0.
- [x] App tests verified: Node v22.23.4, `npm test` **38/38 pass**,
  `npm run check` passes.
- [x] Docs reconciled with code: live URL, BDT field naming (DB `*_poisha`
  vs API `*_bdt_poisha`), matching ≤150 rules, peak-concurrency calendar,
  `/app` panels for organisations/calendar/utilisation (not API-only),
  actual login instructions, exact AI/tool disclosures in `README.md` + `/docs`.

## Ongoing (results not yet claimed)

- [x] Playwright E2E and live smoke checks completed successfully. Playwright: 28/28 pass. Live smoke: 66/66 pass, with its synthetic test listing left paused.

## External handoff — Team Leader (before 18:00 Dhaka)

- [ ] Record the demo video from `docs/demo-script.md` against the live build
  (≤3:00 incl. titles/credits, target 2:40, Public YouTube/Drive, English
  narration/captions, synthetic-data and estimate labels on screen); paste
  the verified video URL into the portal at submission.
- [ ] Final commit/push of this exact version; obtain the SHA with
  `git rev-parse HEAD` **after** the push and enter it in the portal
  (never hardcode it in a commit). Keep repo, deployment and video Public.
- [ ] Submit one portal entry (fields in `SUBMISSION.md`); re-open every link
  as a judge would and confirm it is the same version. **No edits after 18:00.**

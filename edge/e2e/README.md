# ResourceBridge Edge — Playwright e2e suite

End-to-end tests for the real edge Worker (`edge/src/index.js`) running on
Wrangler **local** mode with a **local D1** database.

## Run

```bash
cd edge/e2e
node run.mjs          # or: npm test
```

The driver (`run.mjs`):

1. creates an isolated temp dir under `/tmp/opencode` (fresh D1 state per run),
2. starts `npx wrangler dev --port <free> --persist-to <tmp>` (Wrangler 4.177.0),
3. applies `edge/schema.sql` and `edge/seed.sql` via
   `npx wrangler d1 execute <db> --local --persist-to <tmp>`,
4. runs the Playwright suite (installed `@playwright/test` 1.65.0) against that
   server,
5. kills the dev server (process group + pattern sweep) and removes the temp dir.

Optional extra Playwright args are passed through, e.g.
`node run.mjs --grep "directory"`.

## Tooling versions (this environment)

- Node `v22.23.4`
- Wrangler `4.177.0` (via npx)
- `@playwright/test` `1.65.0` (installed in `edge/e2e/node_modules`)
- Chromium for Testing `158.0.8127.18` (playwright chromium revision `1254`),
  already present in `/home/jitu/.cache/ms-playwright`. If missing, run
  `npx playwright install chromium` (or set `PLAYWRIGHT_BROWSERS_PATH`).

## Layout

- `run.mjs` — driver: start Wrangler local dev + seed local D1, run tests, clean up.
- `playwright.config.js` — test config; `baseURL` comes from `E2E_BASE_URL`
  (set by the driver).
- `tests/utils.mjs` — demo accounts and UI login helpers.
- `tests/public.spec.mjs` — `/`, `/app`, `/docs`, assets, health, 404s.
- `tests/auth.spec.mjs` — login for every demo role (manual form + quick-login
  buttons), wrong password, self-registration, admin self-register denial.
- `tests/directory.spec.mjs` — public home search, /app directory search
  (keyword / category / free-only), paused resources hidden.
- `tests/booking.spec.mjs` — booking request via the UI, capacity/overlap
  rejection, owner-only approval (UI + API).
- `tests/matching.spec.mjs` — match form UI, bilingual explainable reasons,
  quantity/capacity exclusion.
- `tests/language.spec.mjs` — EN/বাংলা toggle, persistence, account locale.
- `tests/mobile.spec.mjs` — 375x667 viewport: no horizontal overflow, form fit.

## Known product issues found (see BUGS.md)

See `BUGS.md` for the concrete product bugs discovered by this suite.

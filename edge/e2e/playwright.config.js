import { defineConfig } from '@playwright/test';

// The driver (run.mjs) starts Wrangler local dev + D1, then runs the suite
// with E2E_BASE_URL pointing at the freshly started local server.
// Default viewport is desktop (1280x800); the mobile spec overrides it.
export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  expect: { timeout: 5_000 },
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:8799',
    viewport: { width: 1280, height: 800 },
    trace: 'on-first-retry',
  },
});

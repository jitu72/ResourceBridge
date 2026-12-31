import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const qualityRoot = join(here, '..');
const edgeRoot = join(qualityRoot, '..');
const outdir = join(qualityRoot, 'dist');

// Dry-run only: bundle locally, publish nothing. Provider credential env vars
// are stripped so this proves the build needs no account and cannot upload.
const env = { ...process.env, WRANGLER_SEND_METRICS: 'false' };
for (const key of Object.keys(env)) {
  if (/^(CLOUDFLARE_|CF_|WRANGLER_.*_(TOKEN|KEY|SECRET)|.*API_TOKEN$)/.test(key) && key !== 'WRANGLER_SEND_METRICS') {
    delete env[key];
  }
}

const wranglerJs = join(qualityRoot, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const result = spawnSync(
  process.execPath,
  [
    wranglerJs,
    'deploy',
    '--dry-run',
    '--config',
    join(edgeRoot, 'wrangler.toml'),
    '--outdir',
    outdir,
  ],
  { cwd: edgeRoot, env, stdio: 'inherit' },
);

if (result.error) {
  console.error(`wrangler dry-run failed to start: ${result.error.message}`);
  process.exit(1);
}
if (result.status !== 0) process.exit(result.status ?? 1);
if (!existsSync(outdir) || readdirSync(outdir).length === 0) {
  console.error(`wrangler dry-run produced no output in ${outdir}`);
  process.exit(1);
}
console.log(`wrangler deploy --dry-run OK; bundle written to ${outdir} (nothing published)`);

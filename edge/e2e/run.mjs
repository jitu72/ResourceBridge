// Driver for the ResourceBridge edge e2e suite.
// 1. Creates an isolated temp dir under /tmp/opencode (fresh D1 state per run).
// 2. Starts `wrangler dev` (local mode) on a free localhost port.
// 3. Applies edge/schema.sql + edge/seed.sql to the local D1.
// 4. Runs the Playwright suite (playwright.config.js) against that server.
// 5. Kills the dev server (process group + pattern sweep) and removes temp state.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const edgeRoot = path.resolve(here, '..');
const TMP_BASE = '/tmp/opencode';

let devProcess = null;

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const port = srv.address().port;
      srv.close(() => resolve(port));
    });
  });
}

function readDatabaseName(configPath) {
  const text = fs.readFileSync(configPath, 'utf8');
  const m = text.match(/database_name\s*=\s*"([^"]+)"/);
  if (!m) throw new Error('database_name not found in ' + configPath);
  return m[1];
}

function runCmd(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(args[0], args.slice(1), {
      cwd: edgeRoot,
      env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.on('close', (code) => {
      if (code === 0) resolve({ code, stdout: out, stderr: err });
      else reject(new Error(`Command failed (${code}): ${args.join(' ')}\nSTDOUT:\n${out}\nSTDERR:\n${err}`));
    });
    child.on('error', reject);
  });
}

async function waitForUrl(url, timeoutMs) {
  const start = Date.now();
  for (;;) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch (_) { /* not up yet */ }
    if (Date.now() - start > timeoutMs) throw new Error('Timed out waiting for ' + url);
    await new Promise((r) => setTimeout(r, 500));
  }
}

function killByPattern(pattern) {
  return new Promise((resolve) => {
    const p = spawn('pkill', ['-f', pattern], { stdio: 'ignore' });
    p.on('close', () => resolve());
    p.on('error', () => resolve());
  });
}

function killProcessGroup(child) {
  if (!child || !child.pid) return Promise.resolve();
  try { process.kill(-child.pid, 'SIGTERM'); } catch (_) { /* already gone */ }
  return new Promise((resolve) => {
    const start = Date.now();
    const check = () => {
      let alive = true;
      try { process.kill(-child.pid, 0); } catch (_) { alive = false; }
      if (!alive || Date.now() - start > 5000) {
        if (alive) { try { process.kill(-child.pid, 'SIGKILL'); } catch (_) { /* noop */ } }
        return resolve();
      }
      setTimeout(check, 100);
    };
    check();
  });
}

// Kill the wrangler dev session even though workerd may daemonize into its
// own session/process group.
async function shutdown() {
  if (devProcess) await killProcessGroup(devProcess);
  await killByPattern('wrangler dev');
  await killByPattern('workerd');
  await new Promise((r) => setTimeout(r, 300));
}

async function main() {
  const port = await freePort();
  const baseUrl = `http://localhost:${port}`;
  const tmpDir = fs.mkdtempSync(path.join(TMP_BASE, 'rb-e2e-'));
  const devLogPath = path.join(tmpDir, 'dev.log');
  const dbName = readDatabaseName(path.join(edgeRoot, 'wrangler.toml'));

  const dev = spawn('npx', ['wrangler', 'dev', '--port', String(port), '--persist-to', tmpDir, '--show-interactive-dev-session=false'], {
    cwd: edgeRoot,
    env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' },
    stdio: ['ignore', fs.openSync(devLogPath, 'a'), fs.openSync(devLogPath, 'a')],
    detached: true,
  });
  devProcess = dev;

  try {
    await waitForUrl(baseUrl + '/api/health', 90_000);
    // Fresh local D1: apply the exact schema + synthetic seed.
    await runCmd(['npx', 'wrangler', 'd1', 'execute', dbName, '--local', '--persist-to', tmpDir, '--file=' + path.join(edgeRoot, 'schema.sql')]);
    await runCmd(['npx', 'wrangler', 'd1', 'execute', dbName, '--local', '--persist-to', tmpDir, '--file=' + path.join(edgeRoot, 'seed.sql')]);

    // Sanity check: the local D1 is seeded (health must report db: true).
    const health = await (await fetch(baseUrl + '/api/health')).json();
    if (!health.ok || health.db !== true) throw new Error('Local D1 is not seeded: ' + JSON.stringify(health));

    // Run the Playwright suite.
    const pwCli = path.join(here, 'node_modules', '@playwright', 'test', 'cli.js');
    const extraArgs = process.argv.slice(2);
    const pwArgs = extraArgs.length ? ['test', ...extraArgs] : ['test', '--config', path.join(here, 'playwright.config.js')];
    const testProc = spawn(process.execPath, [pwCli, ...pwArgs], {
      cwd: here,
      env: { ...process.env, E2E_BASE_URL: baseUrl },
      stdio: 'inherit',
    });
    await new Promise((resolve, reject) => {
      testProc.on('close', (code) => (code === 0 ? resolve() : reject(new Error('Playwright tests failed with exit code ' + code))));
      testProc.on('error', reject);
    });
  } finally {
    await shutdown();
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (_) { /* best effort */ }
  }
}

process.on('SIGINT', () => { void shutdown().then(() => process.exit(130)); });
process.on('SIGTERM', () => { void shutdown().then(() => process.exit(143)); });

main().catch((err) => {
  console.error('e2e driver failed:', err && err.stack ? err.stack : err);
  process.exit(1);
});

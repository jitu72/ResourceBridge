// Test harness: a minimal D1-compatible adapter over Node 22 built-in sqlite.
// Applies the exact production schema.sql + seed.sql to a fresh :memory: DB
// per env, then drives the real Worker fetch handler. No dependencies.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import worker from '../src/index.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const schemaSql = readFileSync(join(root, 'schema.sql'), 'utf8');
const seedSql = readFileSync(join(root, 'seed.sql'), 'utf8');

class TestStatement {
  constructor(db, sql) {
    this.db = db;
    this.sql = sql;
    this.params = [];
  }
  bind(...args) {
    this.params = args;
    return this;
  }
  async all() {
    const stmt = this.db.prepare(this.sql);
    const results = this.params.length ? stmt.all(...this.params) : stmt.all();
    return { results: results, success: true, meta: {} };
  }
  async first() {
    const stmt = this.db.prepare(this.sql);
    const row = this.params.length ? stmt.get(...this.params) : stmt.get();
    return row === undefined ? null : row;
  }
  async run() {
    const stmt = this.db.prepare(this.sql);
    const info = this.params.length ? stmt.run(...this.params) : stmt.run();
    return {
      success: true,
      meta: {
        changes: Number(info.changes || 0),
        last_row_id: info.lastInsertRowid === undefined || info.lastInsertRowid === null ? null : Number(info.lastInsertRowid),
      },
    };
  }
}

class TestD1 {
  constructor(db) { this.db = db; }
  prepare(sql) { return new TestStatement(this.db, sql); }
  async exec(sql) { this.db.exec(sql); return { count: 0 }; }
  async batch(statements) {
    const results = [];
    for (const stmt of statements) results.push(await stmt.run());
    return results;
  }
}

export function createTestEnv() {
  const db = new DatabaseSync(':memory:');
  db.exec(schemaSql);
  db.exec(seedSql);
  return { DB: new TestD1(db), _db: db };
}

// Drive the Worker exactly as Cloudflare would (Request in, Response out).
export async function call(env, method, path, opts) {
  const options = opts || {};
  const headers = Object.assign({}, options.headers || {});
  let body;
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }
  if (options.token) headers['Authorization'] = 'Bearer ' + options.token;
  if (options.cookie) headers['Cookie'] = options.cookie;
  if (options.csrf !== false && (method === 'POST' || method === 'PATCH' || method === 'DELETE' || method === 'PUT')) {
    if (!('X-ResourceBridge-Action' in headers)) headers['X-ResourceBridge-Action'] = '1';
  }
  const req = new Request('http://test' + path, { method: method, headers: headers, body: body });
  const res = await worker.fetch(req, env);
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch (e) { data = null; }
  return { status: res.status, data: data, text: text, res: res };
}

export async function login(env, email, password) {
  const r = await call(env, 'POST', '/api/auth/login', { body: { email: email, password: password }, csrf: false });
  if (r.status !== 200) throw new Error('login failed for ' + email + ': ' + r.status + ' ' + r.text);
  return { user: r.data.user, token: r.data.token, cookie: 'rb_session=' + r.data.token, res: r.res };
}

export const DEMO = {
  admin: { email: 'admin@resourcebridge.demo', password: 'AdminDemo!2026' },
  moderator: { email: 'moderator@resourcebridge.demo', password: 'ModeratorDemo!2026' },
  provider: { email: 'provider@resourcebridge.demo', password: 'ProviderDemo!2026' },
  provider2: { email: 'provider2@resourcebridge.demo', password: 'Provider2Demo!2026' },
  requester: { email: 'requester@resourcebridge.demo', password: 'RequesterDemo!2026' },
  requester2: { email: 'requester2@resourcebridge.demo', password: 'Requester2Demo!2026' },
};

// ResourceBridge Edge — Cloudflare Worker entry point.
// Original implementation for this project. Zero runtime dependencies:
// Web Crypto (PBKDF2 / SHA-256) + D1 are platform built-ins.
//
// Routes:
//   GET  /  /app  /docs            HTML pages (bilingual, accessible)
//   GET  /assets/app.js|styles.css
//   GET  /api/health
//   POST /api/auth/register|login|logout   GET /api/auth/me
//   GET|POST /api/resources        PATCH|DELETE /api/resources/:id
//   GET  /api/matches              explainable matching
//   GET|POST /api/bookings         PATCH /api/bookings/:id (approve/reject/cancel)
//   GET|POST /api/proposals        PATCH /api/proposals/:id (accept/reject/withdraw)
//   GET  /api/dashboard
//   GET|POST /api/organizations    GET|PATCH /api/organizations/:id
//   GET  /api/resources/:id/availability   GET /api/stats/utilization
//   GET  /api/admin/moderation     GET|PATCH /api/admin/users[/:id]

import { HOME_HTML, APP_HTML, DOCS_HTML, APP_JS, STYLES_CSS } from './pages.js';
import { rankMatches, peakConcurrentQuantity, estimateBDT, startedDays } from './matching.js';
import { parseGeo, applyGeography } from './geo.js';
import { extractRequirements } from './bridge-ai.js';
import { MAPLIBRE_MJS, MAPLIBRE_CSS, MAPLIBRE_WORKER_MJS } from './maplibre-assets.js';

const SESSION_DAYS = 7;
const PBKDF2_ITERATIONS = 100000;
const SESSION_COOKIE = 'rb_session';

class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
function fail(status, code, message) { throw new HttpError(status, code, message); }

/* ---------- crypto helpers (Web Crypto: Worker + Node 22) ---------- */

function bytesToHex(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, '0');
  return out;
}
function hexToBytes(hex) {
  const out = new Uint8Array(Math.floor(hex.length / 2));
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}
function randomHex(nBytes) {
  const buf = new Uint8Array(nBytes);
  crypto.getRandomValues(buf);
  return bytesToHex(buf);
}
export async function hashPassword(password, saltHex) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(String(password)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: hexToBytes(saltHex), iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    key, 256,
  );
  return bytesToHex(new Uint8Array(bits));
}
async function sha256Hex(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(text)));
  return bytesToHex(new Uint8Array(digest));
}
function safeEqual(a, b) {
  const sa = String(a); const sb = String(b);
  if (sa.length !== sb.length) return false;
  let diff = 0;
  for (let i = 0; i < sa.length; i++) diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  return diff === 0;
}

/* ---------- small utilities ---------- */

function nowIso() { return new Date().toISOString(); }
function addDaysIso(days) { return new Date(Date.now() + days * 86400000).toISOString(); }
function isoOrNull(value, field) {
  if (value === null || value === undefined || value === '') return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) fail(400, 'validation', field + ' must be a valid date/time.');
  return d.toISOString();
}
function reqString(body, field, max) {
  const v = body && typeof body[field] === 'string' ? body[field].trim() : '';
  if (!v) fail(400, 'validation', field + ' is required.');
  if (v.length > (max || 500)) fail(400, 'validation', field + ' is too long.');
  return v;
}
function optString(body, field, max) {
  const v = body && typeof body[field] === 'string' ? body[field].trim() : '';
  if (v.length > (max || 2000)) fail(400, 'validation', field + ' is too long.');
  return v;
}
function reqInt(body, field, min, max) {
  const n = Number(body && body[field]);
  if (!Number.isInteger(n)) fail(400, 'validation', field + ' must be an integer.');
  if (min !== undefined && n < min) fail(400, 'validation', field + ' is too small.');
  if (max !== undefined && n > max) fail(400, 'validation', field + ' is too large.');
  return n;
}
function optInt(body, field, fallback, min, max) {
  if (!body || body[field] === undefined || body[field] === null || body[field] === '') return fallback;
  return reqInt(body, field, min, max);
}
function publicUser(row) {
  if (!row) return null;
  return { id: row.id, email: row.email, name: row.name, role: row.role, status: row.status, locale: row.locale, created_at: row.created_at };
}
function isModeratorRole(role) { return role === 'admin' || role === 'moderator'; }

// Seeded judge demo accounts/resources are protected: admins must not be
// able to suspend/delete them out from under judges during evaluation.
const DEMO_PROTECTED_EMAILS = new Set([
  'admin@resourcebridge.demo', 'moderator@resourcebridge.demo',
  'provider@resourcebridge.demo', 'provider2@resourcebridge.demo',
  'requester@resourcebridge.demo', 'requester2@resourcebridge.demo',
]);
const DEMO_RESOURCE_IDS = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9]);
const ORG_TYPES = ['school', 'college', 'university', 'polytechnic', 'ngo', 'business', 'community_centre', 'youth_club', 'clinic', 'library', 'other'];

// All money is BDT poisha (100 poisha = BDT 1): *_bdt_poisha / *_poisha fields.
function pickIntField(body, fields, fallback, min, max) {
  for (const f of fields) if (body && body[f] !== undefined && body[f] !== null && body[f] !== '') return reqInt(body, f, min, max);
  return fallback;
}
function publicResource(row) {
  if (!row) return row;
  return Object.assign({}, row, {
    price_per_day_bdt_poisha: row.price_per_day_poisha,
    market_rate_per_day_bdt_poisha: row.market_rate_per_day_poisha,
  });
}
async function withGeo(env, row) {
  if (!row) return row;
  const geo = await dbFirst(env, 'SELECT COALESCE(rl.latitude, ol.latitude) AS latitude, COALESCE(rl.longitude, ol.longitude) AS longitude, o.name AS institution_name, o.org_type AS institution_type FROM resources r LEFT JOIN resource_locations rl ON rl.resource_id = r.id LEFT JOIN resource_institutions ri ON ri.resource_id = r.id LEFT JOIN organizations o ON o.id = ri.organization_id LEFT JOIN organization_locations ol ON ol.organization_id = o.id WHERE r.id = ?', row.id);
  return publicResource(Object.assign({}, row, geo || {}));
}
function publicProposal(row) {
  if (!row) return row;
  return Object.assign({}, row, {
    budget_bdt_poisha: row.budget_poisha
  });
}
function publicOrganization(row) {
  if (!row) return row;
  const out = Object.assign({}, row, { budget_bdt_poisha: row.budget_poisha });
  delete out.owner_status; // internal join fields must not leak publicly
  delete out.owner_email;
  return out;
}
function round2(n) { return Math.round(Number(n) * 100) / 100; }
function parseRange(url, defaultDays) {
  const fromRaw = url.searchParams.get('from') || url.searchParams.get('start_at');
  const toRaw = url.searchParams.get('to') || url.searchParams.get('ends_at');
  let from = fromRaw ? isoOrNull(fromRaw, 'from') : null;
  let to = toRaw ? isoOrNull(toRaw, 'to') : null;
  if ((fromRaw && !from) || (toRaw && !to)) fail(400, 'validation', 'from/to must be valid dates.');
  if (!from && !to) { to = nowIso(); from = new Date(Date.now() - defaultDays * 86400000).toISOString(); }
  else if (!from) { from = new Date(new Date(to).getTime() - defaultDays * 86400000).toISOString(); }
  else if (!to) { to = new Date(new Date(from).getTime() + defaultDays * 86400000).toISOString(); }
  if (to <= from) fail(400, 'validation', 'to must be after from.');
  return { from: from, to: to };
}

/* ---------- DB helpers (D1-compatible prepared statements only) ---------- */

async function dbAll(env, sql, ...params) {
  const res = await env.DB.prepare(sql).bind(...params).all();
  return res.results || [];
}
async function dbFirst(env, sql, ...params) {
  const stmt = env.DB.prepare(sql).bind(...params);
  if (typeof stmt.first === 'function') return stmt.first();
  const res = await stmt.all();
  return (res.results && res.results[0]) || null;
}
async function dbRun(env, sql, ...params) {
  return env.DB.prepare(sql).bind(...params).run();
}
function insertedId(result) {
  const meta = (result && result.meta) || {};
  const id = meta.last_row_id !== undefined ? meta.last_row_id : meta.lastInsertRowid;
  return id === undefined || id === null ? null : Number(id);
}
function changedCount(result) {
  const meta = (result && result.meta) || {};
  return Number(meta.changes || 0);
}

/* ---------- HTTP helpers ---------- */

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
};
function jsonResponse(data, status, extraHeaders) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, SECURITY_HEADERS, extraHeaders || {}),
  });
}
function htmlResponse(html) {
  return new Response(html, {
    status: 200,
    headers: Object.assign({
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: https://tiles.openfreemap.org; connect-src 'self' https://tiles.openfreemap.org; worker-src 'self' blob:; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
    }, SECURITY_HEADERS),
  });
}
function errorResponse(err) {
  if (err instanceof HttpError) {
    return jsonResponse({ error: { code: err.code, message: err.message } }, err.status);
  }
  return jsonResponse({ error: { code: 'internal_error', message: 'Internal server error.' } }, 500);
}
async function parseJsonBody(req) {
  const text = await req.text();
  if (!text.trim()) return {};
  try { return JSON.parse(text); } catch (e) { fail(400, 'validation', 'Request body must be valid JSON.'); }
}
function parseCookies(req) {
  const header = req.headers.get('Cookie') || '';
  const out = {};
  header.split(';').forEach(function (part) {
    const idx = part.indexOf('=');
    if (idx > 0) out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  });
  return out;
}
function sessionCookieHeader(req, token, maxAgeSeconds) {
  const url = new URL(req.url);
  const secure = url.protocol === 'https:' || req.headers.get('X-Forwarded-Proto') === 'https';
  let cookie = SESSION_COOKIE + '=' + token + '; HttpOnly; Path=/; SameSite=Lax; Max-Age=' + maxAgeSeconds;
  if (secure) cookie += '; Secure';
  return cookie;
}

/* ---------- sessions / auth ---------- */

async function getSession(req, env) {
  let token = null;
  let via = null;
  const authz = req.headers.get('Authorization') || '';
  if (authz.toLowerCase().startsWith('bearer ')) { token = authz.slice(7).trim(); via = 'bearer'; }
  if (!token) {
    const cookies = parseCookies(req);
    if (cookies[SESSION_COOKIE]) { token = cookies[SESSION_COOKIE]; via = 'cookie'; }
  }
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const row = await dbFirst(
    env,
    'SELECT s.id AS session_id, s.expires_at, u.id, u.email, u.name, u.role, u.status, u.locale, u.created_at'
    + ' FROM sessions s JOIN users u ON u.id = s.user_id'
    + ' WHERE s.token_hash = ? AND s.revoked = 0 AND s.expires_at > ?',
    tokenHash, nowIso(),
  );
  if (!row || row.status !== 'active') return null;
  return { user: publicUser(row), sessionId: row.session_id, tokenHash: tokenHash, via: via };
}

async function createSession(req, env, userId) {
  const token = randomHex(32);
  const tokenHash = await sha256Hex(token);
  await dbRun(env, 'INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (?, ?, ?)', userId, tokenHash, addDaysIso(SESSION_DAYS));
  return { token: token, cookie: sessionCookieHeader(req, token, SESSION_DAYS * 86400) };
}

function requireSession(session) {
  if (!session) fail(401, 'unauthenticated', 'Log in required.');
  return session;
}
function requireRole(session, roles, message) {
  requireSession(session);
  if (!roles.includes(session.user.role)) fail(403, 'forbidden', message || 'Your role may not do this.');
  return session;
}
function enforceCsrf(req, session) {
  // Cookie-authenticated mutations must send a custom header a cross-site
  // form cannot set. Bearer-token API clients are not ambiently authenticated.
  if (session && session.via === 'cookie' && req.headers.get('X-ResourceBridge-Action') !== '1') {
    fail(403, 'csrf', 'Missing X-ResourceBridge-Action header (CSRF protection).');
  }
}

/* ---------- domain queries ---------- */

// Approved bookings overlapping [startIso,endIso). Peak (not sum) capacity
// accounting is done in JS via peakConcurrentQuantity for read paths, and
// atomically in SQL (single statement) for create/approve writes below.
async function approvedBookingsInWindow(env, resourceId, startIso, endIso, excludeBookingId) {
  let sql = "SELECT id, start_at, ends_at, quantity FROM bookings WHERE resource_id = ? AND status = 'approved' AND start_at < ? AND ends_at > ?";
  const params = [resourceId, endIso, startIso];
  if (excludeBookingId) { sql += ' AND id != ?'; params.push(excludeBookingId); }
  return dbAll(env, sql, ...params);
}
async function peakApprovedQty(env, resourceId, startIso, endIso, excludeBookingId) {
  const rows = await approvedBookingsInWindow(env, resourceId, startIso, endIso, excludeBookingId);
  return peakConcurrentQuantity(rows, startIso, endIso);
}
// Single-statement capacity predicate for SQLite/D1 (no interactive
// transactions are needed): probe instants are the window start plus every
// overlapping approved booking's start; at each probe the concurrently
// approved quantity is summed and must leave room for the candidate.
// Returns an EXISTS(...) fragment that is true when approving/inserting the
// candidate would exceed the resource's current total quantity at ANY
// instant (peak concurrency). Disjoint approved bookings never sum.
// Param order matches textual '?' order in the fragment.
function capacityViolationFragment(resourceId, startIso, endIso, candidateQty, excludeBookingId) {
  const params = [startIso, resourceId, endIso, startIso];
  let unionSql = "SELECT start_at FROM bookings WHERE resource_id = ? AND status = 'approved' AND start_at < ? AND ends_at > ?";
  if (excludeBookingId) { unionSql += ' AND id != ?'; params.push(excludeBookingId); }
  params.push(resourceId);
  let joinSql = "LEFT JOIN bookings b ON b.resource_id = ? AND b.status = 'approved' AND b.start_at <= probes.probe AND b.ends_at > probes.probe";
  if (excludeBookingId) { joinSql += ' AND b.id != ?'; params.push(excludeBookingId); }
  params.push(candidateQty, resourceId);
  const sql = 'EXISTS (SELECT 1 FROM (SELECT ? AS probe UNION ' + unionSql + ') AS probes '
    + joinSql + ' GROUP BY probes.probe HAVING COALESCE(SUM(b.quantity),0) + ? > (SELECT quantity FROM resources WHERE id = ?))';
  return { sql: sql, params: params };
}

const RESOURCE_STATUSES = ['pending', 'active', 'paused', 'suspended'];

async function listResources(req, env, session, url) {
  const sp = url.searchParams;
  const mine = sp.get('mine') === '1';
  const clauses = [];
  const params = [];

  if (mine) {
    requireSession(session);
    if (session.user.role === 'provider') { clauses.push('provider_id = ?'); params.push(session.user.id); }
    else if (session.user.role !== 'admin') fail(403, 'forbidden', 'Only providers have their own listings.');
    // admin with mine=1 sees all (useful for moderation tooling)
  } else {
    const wanted = sp.get('status');
    if (wanted && RESOURCE_STATUSES.includes(wanted) && session && isModeratorRole(session.user.role)) {
      clauses.push('status = ?'); params.push(wanted);
    } else {
      clauses.push("status = 'active'");
    }
  }

  const q = (sp.get('q') || '').trim();
  if (q) {
    clauses.push('(title LIKE ? OR description LIKE ? OR tags LIKE ? OR location LIKE ?)');
    const like = '%' + q + '%';
    params.push(like, like, like, like);
  }
  const category = (sp.get('category') || '').trim();
  if (category) { clauses.push('category = ?'); params.push(category); }
  const location = (sp.get('location') || '').trim();
  if (location) { clauses.push('location LIKE ?'); params.push('%' + location + '%'); }
  const tag = (sp.get('tag') || '').trim();
  if (tag) { clauses.push('tags LIKE ?'); params.push('%' + tag + '%'); }
  if (sp.get('free') === '1') clauses.push('price_per_day_poisha = 0');

  const where = clauses.length ? ' WHERE ' + clauses.join(' AND ') : '';
  const limit = Math.min(100, Math.max(1, parseInt(sp.get('limit') || '50', 10) || 50));
  const offset = Math.max(0, parseInt(sp.get('offset') || '0', 10) || 0);
  const sort = sp.get('sort') || 'newest';
  const order = sort === 'price_low'
    ? ' ORDER BY price_per_day_poisha ASC, title ASC'
    : sort === 'title'
      ? ' ORDER BY title ASC'
      : ' ORDER BY created_at DESC, id DESC';

  const totalRow = await dbFirst(env, 'SELECT COUNT(*) AS c FROM resources' + where, ...params);
  const rows = await dbAll(env, 'SELECT * FROM resources' + where + order + ' LIMIT ? OFFSET ?', ...params, limit, offset);
  return jsonResponse({ resources: await Promise.all(rows.map((r) => withGeo(env, r))), total: Number((totalRow && totalRow.c) || 0), limit: limit, offset: offset });
}

async function getResourceRow(env, id) {
  return dbFirst(env, 'SELECT * FROM resources WHERE id = ?', id);
}
function canSeeResource(session, resource) {
  if (resource.status === 'active') return true;
  if (!session) return false;
  return session.user.id === resource.provider_id || isModeratorRole(session.user.role);
}

async function createResource(req, env, session) {
  requireRole(session, ['provider', 'admin'], 'Only providers (and admins) can create listings.');
  const body = await parseJsonBody(req);
  const title = reqString(body, 'title', 120);
  const category = optString(body, 'category', 40) || 'general';
  const description = optString(body, 'description', 2000);
  const location = optString(body, 'location', 120);
  const tags = optString(body, 'tags', 300);
  const quantity = optInt(body, 'quantity', 1, 1, 10000);
  const price = pickIntField(body, ['price_per_day_bdt_poisha', 'price_per_day_poisha'], 0, 0, 100000000);
  const marketRate = pickIntField(body, ['market_rate_per_day_bdt_poisha', 'market_rate_per_day_poisha'], 0, 0, 100000000);
  const from = isoOrNull(body.available_from, 'available_from');
  const to = isoOrNull(body.available_to, 'available_to');
  if (from && to && from >= to) fail(400, 'validation', 'available_from must be before available_to.');
  const status = session.user.role === 'admin' && body.status === 'active' ? 'active' : 'pending';
  const now = nowIso();
  const result = await dbRun(
    env,
    'INSERT INTO resources (provider_id, title, category, description, location, tags, quantity, price_per_day_poisha, market_rate_per_day_poisha, available_from, available_to, status, created_at, updated_at)'
    + ' VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    session.user.id, title, category, description, location, tags, quantity, price, marketRate, from, to, status, now, now,
  );
  const id = insertedId(result);
  const row = id ? await getResourceRow(env, id) : null;
  return jsonResponse({ resource: publicResource(row) }, 201);
}

async function patchResource(req, env, session, id) {
  requireSession(session);
  const resource = await getResourceRow(env, id);
  if (!resource) fail(404, 'not_found', 'Resource not found.');
  const isOwner = session.user.id === resource.provider_id && session.user.role === 'provider';
  const isMod = isModeratorRole(session.user.role);
  if (!isOwner && !isMod) fail(403, 'forbidden', 'You may only edit your own listings (or moderate as admin/moderator).');

  const body = await parseJsonBody(req);
  const sets = [];
  const params = [];
  const apply = function (col, val) { sets.push(col + ' = ?'); params.push(val); };
  let substantive = false;

  if (body.title !== undefined) { apply('title', reqString(body, 'title', 120)); substantive = true; }
  if (body.category !== undefined) { apply('category', optString(body, 'category', 40) || 'general'); substantive = true; }
  if (body.description !== undefined) { apply('description', optString(body, 'description', 2000)); substantive = true; }
  if (body.location !== undefined) { apply('location', optString(body, 'location', 120)); substantive = true; }
  if (body.tags !== undefined) { apply('tags', optString(body, 'tags', 300)); substantive = true; }
  let newQuantity = resource.quantity;
  if (body.quantity !== undefined) { newQuantity = reqInt(body, 'quantity', 1, 10000); apply('quantity', newQuantity); substantive = true; }
  const moneyField = ['price_per_day_bdt_poisha', 'price_per_day_poisha'].find(function (f) { return body[f] !== undefined; });
  if (moneyField) { apply('price_per_day_poisha', reqInt(body, moneyField, 0, 100000000)); substantive = true; }
  const marketField = ['market_rate_per_day_bdt_poisha', 'market_rate_per_day_poisha'].find(function (f) { return body[f] !== undefined; });
  if (marketField) { apply('market_rate_per_day_poisha', reqInt(body, marketField, 0, 100000000)); substantive = true; }
  let mergedFrom = resource.available_from;
  let mergedTo = resource.available_to;
  if (body.available_from !== undefined) { mergedFrom = isoOrNull(body.available_from, 'available_from'); apply('available_from', mergedFrom); substantive = true; }
  if (body.available_to !== undefined) { mergedTo = isoOrNull(body.available_to, 'available_to'); apply('available_to', mergedTo); substantive = true; }
  if (mergedFrom && mergedTo && mergedFrom >= mergedTo) fail(400, 'validation', 'available_from must be before available_to.');

  // Quantity invariant: never shrink below the peak concurrently approved
  // quantity (over all approved bookings), or capacity already promised
  // would be silently overcommitted.
  if (body.quantity !== undefined) {
    const approvedRows = await dbAll(env, "SELECT start_at, ends_at, quantity FROM bookings WHERE resource_id = ? AND status = 'approved'", id);
    const approvedPeak = peakConcurrentQuantity(approvedRows, null, null);
    if (newQuantity < approvedPeak) fail(409, 'conflict', 'Quantity ' + newQuantity + ' is below the ' + approvedPeak + ' unit(s) already approved concurrently on this resource.');
  }

  let requestedStatus = null;
  if (body.status !== undefined) {
    if (!RESOURCE_STATUSES.includes(body.status)) fail(400, 'validation', 'status must be one of: ' + RESOURCE_STATUSES.join(', '));
    requestedStatus = body.status;
    if (!isMod) {
      // Owner transitions ONLY: active->paused (pause) or paused->active
      // (resume, with no other edits in the same request). Every other
      // owner status move (pending->active, suspended->anything,
      // anything->suspended/pending) is a moderator decision. This closes
      // the suspended->paused->active bypass chain as well.
      const allowed = (resource.status === 'active' && requestedStatus === 'paused')
        || (resource.status === 'paused' && requestedStatus === 'active' && !substantive)
        || requestedStatus === resource.status;
      if (!allowed) fail(403, 'forbidden', 'Providers may only pause their own active listing or resume their own paused listing without edits. Activating, suspending or returning a listing is a moderator/admin decision.');
    }
  }

  // Anti bait-and-switch: a non-moderator substantive edit to a live/paused
  // listing sends it back to 'pending' for re-moderation. Editing a pending
  // listing keeps it pending; editing a suspended listing keeps it suspended
  // (a moderator must still reactivate it). Moderators may edit in place.
  let finalStatus = resource.status;
  if (isMod && requestedStatus) finalStatus = requestedStatus;
  else if (!isMod && requestedStatus && !substantive) finalStatus = requestedStatus;
  else if (!isMod && substantive && (resource.status === 'active' || resource.status === 'paused')) finalStatus = 'pending';

  if (!substantive && !requestedStatus) fail(400, 'validation', 'No editable fields supplied.');
  if (requestedStatus && requestedStatus === resource.status && !substantive) fail(400, 'validation', 'No editable fields supplied.');
  if (finalStatus !== resource.status) apply('status', finalStatus);
  sets.push("updated_at = ?"); params.push(nowIso());
  params.push(id, resource.status);
  const result = await dbRun(env, 'UPDATE resources SET ' + sets.join(', ') + ' WHERE id = ? AND status = ?', ...params);
  if (changedCount(result) !== 1) fail(409, 'conflict', 'Resource was changed concurrently; refresh and retry.');
  return jsonResponse({ resource: publicResource(await getResourceRow(env, id)) });
}

/* ---------- bookings ---------- */

function bookingScope(session) {
  // Qualified with the bookings alias `b` (BOOKING_SELECT joins resources,
  // which also has provider_id, so bare columns would be ambiguous).
  if (isModeratorRole(session.user.role)) return { sql: '', params: [] };
  if (session.user.role === 'provider') return { sql: 'b.provider_id = ?', params: [session.user.id] };
  return { sql: 'b.requester_id = ?', params: [session.user.id] };
}
const BOOKING_SELECT = 'SELECT b.*, r.title AS resource_title, r.price_per_day_poisha AS resource_price_per_day_poisha, r.market_rate_per_day_poisha AS resource_market_rate_per_day_poisha FROM bookings b LEFT JOIN resources r ON r.id = b.resource_id';

async function createBooking(req, env, session) {
  requireRole(session, ['requester'], 'Only requesters can create bookings.');
  const body = await parseJsonBody(req);
  const resourceId = reqInt(body, 'resource_id', 1);
  const startIso = isoOrNull(body.start_at || body.start, 'start_at');
  const endIso = isoOrNull(body.ends_at || body.end, 'ends_at');
  if (!startIso || !endIso) fail(400, 'validation', 'start_at and ends_at are required.');
  if (endIso <= startIso) fail(400, 'validation', 'ends_at must be after start_at.');
  const quantity = optInt(body, 'quantity', 1, 1, 100000);
  const purpose = optString(body, 'purpose', 500);

  const resource = await getResourceRow(env, resourceId);
  if (!resource) fail(404, 'not_found', 'Resource not found.');
  if (resource.status !== 'active') fail(409, 'conflict', 'This resource is not currently bookable (status: ' + resource.status + ').');
  if (quantity > resource.quantity) fail(409, 'overlap', 'Requested quantity exceeds the total units of this resource.');
  if (resource.available_from && startIso < resource.available_from) fail(409, 'conflict', 'Requested start is before this resource becomes available.');
  if (resource.available_to && endIso > resource.available_to) fail(409, 'conflict', 'Requested end is after this resource stops being available.');

  // Atomic capacity guard: a single INSERT ... SELECT whose WHERE clause
  // re-checks peak concurrent approved quantity against the resource's
  // CURRENT total at statement execution time. No JS check-then-insert
  // window exists, so concurrent creators cannot both slip through on D1.
  const frag = capacityViolationFragment(resourceId, startIso, endIso, quantity, null);
  const now = nowIso();
  const result = await dbRun(
    env,
    'INSERT INTO bookings (resource_id, requester_id, provider_id, start_at, ends_at, quantity, purpose, status, created_at, updated_at)'
    + " SELECT ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ? WHERE NOT " + frag.sql + " AND EXISTS (SELECT 1 FROM resources WHERE id = ? AND status = 'active')",
    resourceId, session.user.id, resource.provider_id, startIso, endIso, quantity, purpose, now, now, ...frag.params, resourceId,
  );
  if (changedCount(result) !== 1) {
    const fresh = await getResourceRow(env, resourceId);
    if (!fresh) fail(404, 'not_found', 'Resource not found.');
    if (fresh.status !== 'active') fail(409, 'conflict', 'This resource is not currently bookable (status: ' + fresh.status + ').');
    const peakNow = await peakApprovedQty(env, resourceId, startIso, endIso, null);
    fail(409, 'overlap', 'Overlap: at the busiest instant in that window ' + peakNow + ' unit(s) are already approved, leaving ' + Math.max(0, fresh.quantity - peakNow) + ' actually available; ' + quantity + ' were requested.');
  }
  const id = insertedId(result);
  const row = id ? await dbFirst(env, BOOKING_SELECT + ' WHERE b.id = ?', id) : null;
  const est = estimateBDT(Object.assign({}, resource, { price_per_day_poisha: resource.price_per_day_poisha }), quantity, startIso, endIso);
  return jsonResponse({ booking: row, estimates: est, savingsIsEstimate: true }, 201);
}
async function listBookings(env, session, url) {
  requireSession(session);
  const scope = bookingScope(session);
  const clauses = [];
  const params = [];
  if (scope.sql) { clauses.push(scope.sql); params.push(...scope.params); }
  const status = (url.searchParams.get('status') || '').trim();
  if (status) {
    if (!['pending', 'approved', 'rejected', 'cancelled'].includes(status)) fail(400, 'validation', 'Invalid booking status filter.');
    clauses.push('b.status = ?'); params.push(status);
  }
  const rid = url.searchParams.get('resource_id');
  if (rid) { clauses.push('b.resource_id = ?'); params.push(reqInt({ v: rid }, 'v', 1)); }
  const where = clauses.length ? ' WHERE ' + clauses.join(' AND ') : '';
  const rows = await dbAll(env, BOOKING_SELECT + where + ' ORDER BY b.created_at DESC, b.id DESC LIMIT 200', ...params);
  return jsonResponse({ bookings: rows });
}

async function patchBooking(req, env, session, id) {
  requireSession(session);
  const booking = await dbFirst(env, 'SELECT * FROM bookings WHERE id = ?', id);
  if (!booking) fail(404, 'not_found', 'Booking not found.');
  const body = await parseJsonBody(req);
  let action = String(body.action || body.status || '').trim().toLowerCase();
  if (action === 'approved') action = 'approve';
  if (action === 'rejected') action = 'reject';
  if (action === 'cancelled') action = 'cancel';
  if (!['approve', 'reject', 'cancel'].includes(action)) fail(400, 'validation', 'action must be approve, reject or cancel.');

  const isAdminMod = isModeratorRole(session.user.role);
  const isProviderOwner = session.user.role === 'provider' && session.user.id === booking.provider_id;
  const isRequesterOwner = session.user.id === booking.requester_id;

  if (action === 'approve' || action === 'reject') {
    // Scoped role: only the owning provider approves/rejects their own
    // bookings. Moderators/admins do NOT approve on a provider's behalf
    // (they can cancel for safety, or suspend/paused the resource instead).
    if (!isProviderOwner) fail(403, 'forbidden', 'Only the provider who owns this resource may ' + action + ' this booking.');
    if (booking.status !== 'pending') fail(409, 'conflict', 'Only a pending booking can be ' + action + 'd (current: ' + booking.status + ').');
  } else {
    if (!isRequesterOwner && !isProviderOwner && !isAdminMod) fail(403, 'forbidden', 'Only the requester, the owning provider, or admin/moderator may cancel this booking.');
    if (booking.status !== 'pending' && booking.status !== 'approved') fail(409, 'conflict', 'This booking can no longer be cancelled (current: ' + booking.status + ').');
  }

  const note = optString(body, 'note', 500) || optString(body, 'review_note', 500);
  const now = nowIso();

  if (action === 'approve') {
    const resource = await getResourceRow(env, booking.resource_id);
    if (!resource) fail(404, 'not_found', 'Resource for this booking no longer exists.');
    // Atomic approval: the peak-concurrency capacity predicate is evaluated
    // inside the UPDATE itself against the resource's CURRENT quantity, so
    // two concurrent approvals of rival pending bookings cannot both pass
    // (the second UPDATE sees the first's approved row and matches 0 rows).
    const frag = capacityViolationFragment(booking.resource_id, booking.start_at, booking.ends_at, booking.quantity, booking.id);
    const result = await dbRun(
      env,
      "UPDATE bookings SET status = 'approved', reviewed_by = ?, review_note = ?, updated_at = ? WHERE id = ? AND status = 'pending' AND NOT " + frag.sql,
      session.user.id, note, now, id, ...frag.params,
    );
    if (changedCount(result) !== 1) {
      const freshBooking = await dbFirst(env, 'SELECT * FROM bookings WHERE id = ?', id);
      const freshResource = await getResourceRow(env, booking.resource_id);
      if (!freshBooking || freshBooking.status !== 'pending') fail(409, 'conflict', 'Booking was changed concurrently; refresh and retry.');
      const peakNow = await peakApprovedQty(env, booking.resource_id, booking.start_at, booking.ends_at, booking.id);
      fail(409, 'overlap', 'Overlap: approving would exceed capacity at peak concurrency (' + peakNow + ' already approved at the busiest instant + ' + booking.quantity + ' requested > ' + (freshResource ? freshResource.quantity : resource.quantity) + ' available). Booking left pending.');
    }
  } else if (action === 'reject') {
    const result = await dbRun(
      env,
      "UPDATE bookings SET status = 'rejected', reviewed_by = ?, review_note = ?, updated_at = ? WHERE id = ? AND status = 'pending'",
      session.user.id, note, now, id,
    );
    if (changedCount(result) !== 1) fail(409, 'conflict', 'Booking was changed concurrently; refresh and retry.');
  } else {
    const result = await dbRun(
      env,
      "UPDATE bookings SET status = 'cancelled', reviewed_by = ?, review_note = ?, updated_at = ? WHERE id = ? AND status IN ('pending','approved')",
      session.user.id, note, now, id,
    );
    if (changedCount(result) !== 1) fail(409, 'conflict', 'Booking was changed concurrently; refresh and retry.');
  }
  const row = await dbFirst(env, BOOKING_SELECT + ' WHERE b.id = ?', id);
  return jsonResponse({ booking: row });
}

/* ---------- proposals ---------- */

function proposalScope(session) {
  if (isModeratorRole(session.user.role)) return { sql: '', params: [] };
  if (session.user.role === 'provider') return { sql: '(p.provider_id = ? OR p.provider_id IS NULL)', params: [session.user.id] };
  return { sql: 'p.requester_id = ?', params: [session.user.id] };
}
const PROPOSAL_SELECT = "SELECT p.*, u.name AS requester_name FROM proposals p JOIN users u ON u.id = p.requester_id";

async function createProposal(req, env, session) {
  requireRole(session, ['requester'], 'Only requesters can create proposals.');
  const body = await parseJsonBody(req);
  const title = reqString(body, 'title', 160);
  const message = optString(body, 'message', 2000);
  let providerId = body.provider_id ? reqInt(body, 'provider_id', 1) : null;
  const resourceId = body.resource_id ? reqInt(body, 'resource_id', 1) : null;

  if (resourceId) {
    const resource = await getResourceRow(env, resourceId);
    if (!resource) fail(404, 'not_found', 'Resource not found.');
    if (providerId && providerId !== resource.provider_id) fail(400, 'validation', 'provider_id does not match the resource owner.');
    providerId = resource.provider_id;
  }
  if (providerId) {
    const provider = await dbFirst(env, 'SELECT id, role, status FROM users WHERE id = ?', providerId);
    if (!provider) fail(404, 'not_found', 'Provider not found.');
    if (provider.role !== 'provider' || provider.status !== 'active') fail(400, 'validation', 'Target user is not an active provider.');
  }
  const neededBy = isoOrNull(body.needed_by, 'needed_by');
  const budget = pickIntField(body, ['budget_bdt_poisha', 'budget_poisha'], 0, 0, 100000000);
  const now = nowIso();
  const result = await dbRun(
    env,
    'INSERT INTO proposals (requester_id, provider_id, resource_id, title, message, needed_by, budget_poisha, status, created_at, updated_at)'
    + " VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)",
    session.user.id, providerId, resourceId, title, message, neededBy, budget, now, now,
  );
  const id = insertedId(result);
  const row = id ? await dbFirst(env, PROPOSAL_SELECT + ' WHERE p.id = ?', id) : null;
  return jsonResponse({ proposal: publicProposal(row) }, 201);
}

async function listProposals(env, session, url) {
  requireSession(session);
  const scope = proposalScope(session);
  const clauses = [];
  const params = [];
  if (scope.sql) { clauses.push(scope.sql); params.push(...scope.params); }
  const status = (url.searchParams.get('status') || '').trim();
  if (status) {
    if (!['open', 'accepted', 'rejected', 'withdrawn'].includes(status)) fail(400, 'validation', 'Invalid proposal status filter.');
    clauses.push('p.status = ?'); params.push(status);
  }
  const where = clauses.length ? ' WHERE ' + clauses.join(' AND ') : '';
  const rows = await dbAll(env, PROPOSAL_SELECT + where + ' ORDER BY p.created_at DESC, p.id DESC LIMIT 200', ...params);
  return jsonResponse({ proposals: rows.map(publicProposal) });
}

async function patchProposal(req, env, session, id) {
  requireSession(session);
  const proposal = await dbFirst(env, 'SELECT * FROM proposals WHERE id = ?', id);
  if (!proposal) fail(404, 'not_found', 'Proposal not found.');
  const body = await parseJsonBody(req);
  let action = String(body.action || body.status || '').trim().toLowerCase();
  if (action === 'accepted') action = 'accept';
  if (action === 'rejected') action = 'reject';
  if (action === 'withdrawn') action = 'withdraw';
  if (!['accept', 'reject', 'withdraw'].includes(action)) fail(400, 'validation', 'action must be accept, reject or withdraw.');

  const isAdminMod = isModeratorRole(session.user.role);
  const isTargetProvider = session.user.role === 'provider' && proposal.provider_id !== null && session.user.id === proposal.provider_id;
  const isRequesterOwner = session.user.id === proposal.requester_id;

  if (action === 'accept') {
    // Scoped: only the addressed provider accepts (on behalf acceptance by
    // moderators would misrepresent the provider's commitment).
    if (!isTargetProvider) fail(403, 'forbidden', 'Only the provider this proposal is addressed to may accept it.');
    if (proposal.status !== 'open') fail(409, 'conflict', 'Only an open proposal can be accepted (current: ' + proposal.status + ').');
  } else if (action === 'reject') {
    if (!isTargetProvider && !isAdminMod) fail(403, 'forbidden', 'Only the addressed provider (or admin/moderator closing it) may reject this proposal.');
    if (proposal.status !== 'open') fail(409, 'conflict', 'Only an open proposal can be rejected (current: ' + proposal.status + ').');
  } else {
    if (!isRequesterOwner && !isAdminMod) fail(403, 'forbidden', 'Only the requester who sent this proposal (or admin/moderator) may withdraw it.');
    if (proposal.status !== 'open' && proposal.status !== 'accepted') fail(409, 'conflict', 'This proposal can no longer be withdrawn (current: ' + proposal.status + ').');
  }

  const targetStatus = action === 'accept' ? 'accepted' : action === 'reject' ? 'rejected' : 'withdrawn';
  const guardSql = action === 'withdraw' ? "status IN ('open','accepted')" : "status = 'open'";
  const result = await dbRun(env, 'UPDATE proposals SET status = ?, updated_at = ? WHERE id = ? AND ' + guardSql, targetStatus, nowIso(), id);
  if (changedCount(result) !== 1) fail(409, 'conflict', 'Proposal was changed concurrently; refresh and retry.');
  return jsonResponse({ proposal: publicProposal(await dbFirst(env, PROPOSAL_SELECT + ' WHERE p.id = ?', id)) });
}

/* ---------- auth handlers ---------- */

async function registerHandler(req, env) {
  const body = await parseJsonBody(req);
  const name = reqString(body, 'name', 120);
  const email = reqString(body, 'email', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'validation', 'A valid email is required.');
  const password = typeof body.password === 'string' ? body.password : '';
  if (password.length < 10) fail(400, 'validation', 'Password must be at least 10 characters.');
  const role = String(body.role || 'requester').trim().toLowerCase();
  if (role === 'admin' || role === 'moderator') fail(403, 'forbidden', 'Admin/moderator accounts cannot be self-registered.');
  if (role !== 'requester' && role !== 'provider') fail(400, 'validation', 'role must be requester or provider.');
  const locale = body.locale === 'bn' ? 'bn' : 'en';

  const existing = await dbFirst(env, 'SELECT id FROM users WHERE email = ?', email);
  if (existing) fail(409, 'conflict', 'An account with this email already exists.');

  const salt = randomHex(16);
  const hash = await hashPassword(password, salt);
  const result = await dbRun(
    env,
    'INSERT INTO users (email, name, password_salt, password_hash, role, status, locale, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    email, name, salt, hash, role, 'active', locale, nowIso(),
  );
  const id = insertedId(result);
  const row = await dbFirst(env, 'SELECT * FROM users WHERE id = ?', id);
  const sess = await createSession(req, env, row.id);
  return jsonResponse({ user: publicUser(row), token: sess.token }, 201, { 'Set-Cookie': sess.cookie });
}

async function loginHandler(req, env) {
  const body = await parseJsonBody(req);
  const email = reqString(body, 'email', 254).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  if (!password) fail(400, 'validation', 'password is required.');

  const since = new Date(Date.now() - 10 * 60000).toISOString();
  const fails = await dbFirst(env, "SELECT COUNT(*) AS c FROM auth_attempts WHERE email = ? AND success = 0 AND attempted_at >= ?", email, since);
  if (Number((fails && fails.c) || 0) >= 10) fail(429, 'rate_limited', 'Too many failed logins for this email. Try again in a few minutes.');

  const user = await dbFirst(env, 'SELECT * FROM users WHERE email = ?', email);
  const candidate = await hashPassword(password, user ? user.password_salt : '00000000000000000000000000000000');
  const ok = !!user && safeEqual(candidate, user.password_hash);
  if (!ok) {
    await dbRun(env, 'INSERT INTO auth_attempts (email, success, attempted_at) VALUES (?, 0, ?)', email, nowIso());
    fail(401, 'invalid_credentials', 'Invalid email or password.');
  }
  if (user.status !== 'active') {
    await dbRun(env, 'INSERT INTO auth_attempts (email, success, attempted_at) VALUES (?, 0, ?)', email, nowIso());
    fail(403, 'forbidden', 'This account is suspended. Contact an administrator.');
  }
  await dbRun(env, 'INSERT INTO auth_attempts (email, success, attempted_at) VALUES (?, 1, ?)', email, nowIso());
  const sess = await createSession(req, env, user.id);
  return jsonResponse({ user: publicUser(user), token: sess.token }, 200, { 'Set-Cookie': sess.cookie });
}

/* ---------- matches / dashboard / admin ---------- */

async function matchesHandler(env, url) {
  const sp = url.searchParams;
  const startRaw = sp.get('start_at') || sp.get('start');
  const endRaw = sp.get('ends_at') || sp.get('end');
  let startIso = null;
  let endIso = null;
  if (startRaw || endRaw) {
    startIso = isoOrNull(startRaw, 'start_at');
    endIso = isoOrNull(endRaw, 'ends_at');
    if (!startIso || !endIso) fail(400, 'validation', 'start_at and ends_at must both be supplied for dated matching.');
    if (endIso <= startIso) fail(400, 'validation', 'ends_at must be after start_at.');
  }
  const quantityRaw = sp.get('quantity');
  const quantity = quantityRaw ? reqInt({ v: quantityRaw }, 'v', 1, 100000) : 1;

  // Optional organization profile: district -> location, shared objectives
  // and budget feed the same explainable scorer (explicit params win).
  let organization = null;
  const orgIdRaw = sp.get('organization_id') || sp.get('organization');
  if (orgIdRaw) {
    const orgId = reqInt({ v: orgIdRaw }, 'v', 1);
    const orgRow = await dbFirst(env, 'SELECT o.*, u.status AS owner_status FROM organizations o JOIN users u ON u.id = o.owner_id WHERE o.id = ?', orgId);
    if (!orgRow || orgRow.owner_status !== 'active') fail(404, 'not_found', 'Organization not found.');
    organization = publicOrganization(orgRow);
    delete organization.owner_status;
  }
  const budgetRaw = sp.get('max_budget_bdt_poisha') || sp.get('budget_bdt_poisha') || sp.get('max_budget_poisha') || sp.get('budget_poisha');
  const maxBudget = budgetRaw ? reqInt({ v: budgetRaw }, 'v', 0, 100000000) : (organization && organization.budget_poisha > 0 ? organization.budget_poisha : null);
  const criteria = {
    q: sp.get('q') || '',
    category: sp.get('category') || '',
    location: sp.get('location') || (organization ? organization.district || '' : ''),
    tag: sp.get('tag') || '',
    quantity: quantity,
    start_at: startIso,
    ends_at: endIso,
    objectives: sp.get('objectives') || (organization ? organization.shared_objectives || '' : ''),
    max_budget_bdt_poisha: maxBudget,
    organization: organization,
  };
  const resources = await dbAll(env, "SELECT * FROM resources WHERE status = 'active' ORDER BY title ASC LIMIT 500");
  const rows = [];
  for (const resource of resources) {
    // Actual remaining availability at PEAK concurrency in the window.
    const approvedBookings = (startIso && endIso) ? await approvedBookingsInWindow(env, resource.id, startIso, endIso, null) : [];
    rows.push({ resource: await withGeo(env, resource), approvedBookings: approvedBookings });
  }
  let ranked = rankMatches(rows, criteria);
  const geo = parseGeo(url.searchParams);
  ranked = applyGeography(ranked, geo);
  return jsonResponse({
    criteria: criteria,
    organization: organization,
    savingsIsEstimate: true,
    savingsNote: 'estimatedSavingsBdtPoisha compares the listed BDT price with the provider-declared/demo typical market rate for the same period. It is an estimate for planning only, never a billing figure.',
    matches: ranked,
  });
}

const bridgeRate = new Map();
async function bridgeAiHandler(req, env, session) {
  requireSession(session);
  const now = Date.now(); const prior = bridgeRate.get(session.user.id) || [];
  const recent = prior.filter((t) => now - t < 60000);
  if (recent.length >= 10) fail(429, 'rate_limited', 'BridgeAI request limit reached.');
  recent.push(now); bridgeRate.set(session.user.id, recent);
  const body = await parseJsonBody(req);
  const query = reqString(body, 'query', 1000);
  const ai = await extractRequirements(env, query);
  const p = new URLSearchParams();
  for (const key of ['q','category','location','start_at','ends_at','quantity','max_budget_bdt_poisha','objectives']) if (ai.requirements[key] !== undefined) p.set(key, String(ai.requirements[key]));
  if (body.lat !== undefined) p.set('lat', String(body.lat));
  if (body.lon !== undefined) p.set('lon', String(body.lon));
  if (body.radius_km !== undefined) p.set('radius_km', String(body.radius_km));
  const result = await matchesHandler(env, new URL('https://resourcebridge.local/api/matches?' + p.toString()));
  const data = await result.json();
  return jsonResponse(Object.assign(data, { aiStatus: ai.aiStatus, requirements: ai.requirements }));
}

async function dashboardHandler(env, session) {
  requireSession(session);
  const role = session.user.role;
  const scope = bookingScope(session);
  const where = scope.sql ? ' WHERE ' + scope.sql : '';
  const byStatus = { pending: 0, approved: 0, rejected: 0, cancelled: 0 };
  const statusRows = await dbAll(env, 'SELECT b.status AS status, COUNT(*) AS c FROM bookings b' + where + ' GROUP BY b.status', ...scope.params);
  statusRows.forEach(function (r) { if (r.status in byStatus) byStatus[r.status] = Number(r.c); });

  let resourceCount = 0;
  if (role === 'provider') {
    const r = await dbFirst(env, 'SELECT COUNT(*) AS c FROM resources WHERE provider_id = ?', session.user.id);
    resourceCount = Number((r && r.c) || 0);
  } else if (isModeratorRole(role)) {
    const r = await dbFirst(env, 'SELECT COUNT(*) AS c FROM resources');
    resourceCount = Number((r && r.c) || 0);
  } else {
    const r = await dbFirst(env, "SELECT COUNT(*) AS c FROM resources WHERE status = 'active'");
    resourceCount = Number((r && r.c) || 0);
  }

  const pScope = proposalScope(session);
  const pWhere = pScope.sql ? ' WHERE ' + pScope.sql + " AND p.status = 'open'" : " WHERE p.status = 'open'";
  const pr = await dbFirst(env, 'SELECT COUNT(*) AS c FROM proposals p' + pWhere, ...pScope.params);
  const openProposals = Number((pr && pr.c) || 0);

  let pendingResources = null;
  if (isModeratorRole(role)) {
    const r = await dbFirst(env, "SELECT COUNT(*) AS c FROM resources WHERE status = 'pending'");
    pendingResources = Number((r && r.c) || 0);
  }

  const recentBookingsRaw = await dbAll(env, BOOKING_SELECT + where + ' ORDER BY b.created_at DESC, b.id DESC LIMIT 5', ...scope.params);
  const withEstimates = function (b) {
    if (!b) return b;
    const est = estimateBDT({ price_per_day_poisha: b.resource_price_per_day_poisha, market_rate_per_day_poisha: b.resource_market_rate_per_day_poisha }, b.quantity, b.start_at, b.ends_at);
    return Object.assign({}, b, { estimatedCostBdtPoisha: est.estimatedCostBdtPoisha, estimatedSavingsBdtPoisha: b.status === 'approved' ? est.estimatedSavingsBdtPoisha : 0, savingsIsEstimate: true });
  };
  const recentBookings = recentBookingsRaw.map(withEstimates);
  // Estimated BDT savings on scoped APPROVED bookings (all-time demo scope).
  // Labelled estimate: (market benchmark - listed price) x qty x started days.
  const savingsWhere = where ? where + " AND b.status = 'approved'" : " WHERE b.status = 'approved'";
  const approvedForSavings = await dbAll(env, BOOKING_SELECT + savingsWhere + ' LIMIT 500', ...scope.params);
  let estimatedSavingsBdtPoisha = 0;
  approvedForSavings.forEach(function (b) {
    estimatedSavingsBdtPoisha += estimateBDT({ price_per_day_poisha: b.resource_price_per_day_poisha, market_rate_per_day_poisha: b.resource_market_rate_per_day_poisha }, b.quantity, b.start_at, b.ends_at).estimatedSavingsBdtPoisha;
  });
  let recentResources = [];
  if (role === 'provider') recentResources = await dbAll(env, 'SELECT * FROM resources WHERE provider_id = ? ORDER BY created_at DESC, id DESC LIMIT 5', session.user.id);
  else if (isModeratorRole(role)) recentResources = await dbAll(env, 'SELECT * FROM resources ORDER BY created_at DESC, id DESC LIMIT 5');
  else recentResources = await dbAll(env, "SELECT * FROM resources WHERE status = 'active' ORDER BY created_at DESC, id DESC LIMIT 5");

  return jsonResponse({
    role: role,
    user: session.user,
    counts: { resources: resourceCount, bookings: byStatus, openProposals: openProposals, pendingResources: pendingResources },
    recentBookings: recentBookings,
    recentResources: recentResources.map(publicResource),
    estimatedSavingsBdtPoisha: estimatedSavingsBdtPoisha,
    savingsIsEstimate: true,
    savingsNote: 'Estimate vs typical market rate (demo benchmarks); not a billing figure.',
  });
}

async function moderationHandler(env, session) {
  requireRole(session, ['admin', 'moderator'], 'Only admin/moderator can access the moderation queue.');
  const pendingResources = await dbAll(env, "SELECT * FROM resources WHERE status = 'pending' ORDER BY created_at ASC, id ASC LIMIT 100");
  const suspendedResources = await dbAll(env, "SELECT * FROM resources WHERE status = 'suspended' ORDER BY created_at DESC, id DESC LIMIT 100");
  const pendingBookings = await dbAll(env, BOOKING_SELECT + " WHERE b.status = 'pending' ORDER BY b.created_at ASC, b.id ASC LIMIT 100");
  const openProposals = await dbAll(env, PROPOSAL_SELECT + " WHERE p.status = 'open' ORDER BY p.created_at ASC, p.id ASC LIMIT 100");
  return jsonResponse({ pendingResources: pendingResources.map(publicResource), suspendedResources: suspendedResources.map(publicResource), pendingBookings: pendingBookings, openProposals: openProposals.map(publicProposal) });
}

async function listUsersHandler(env, session) {
  requireRole(session, ['admin'], 'Only admins can list users.');
  const users = await dbAll(env, 'SELECT id, email, name, role, status, locale, created_at FROM users ORDER BY id ASC');
  return jsonResponse({ users: users });
}

async function patchUserHandler(req, env, session, id) {
  requireRole(session, ['admin'], 'Only admins can change user status.');
  const target = await dbFirst(env, 'SELECT * FROM users WHERE id = ?', id);
  if (!target) fail(404, 'not_found', 'User not found.');
  const body = await parseJsonBody(req);
  const status = String(body.status || '').trim().toLowerCase();
  if (status !== 'active' && status !== 'suspended') fail(400, 'validation', 'status must be active or suspended.');
  if (id === session.user.id && status === 'suspended') fail(400, 'validation', 'You cannot suspend your own account.');
  if (status === 'suspended' && DEMO_PROTECTED_EMAILS.has(String(target.email || '').toLowerCase())) fail(403, 'protected_demo_account', 'Demo judge accounts are protected and cannot be suspended.');
  if (status === 'suspended' && target.role === 'admin') fail(403, 'forbidden', 'Admin accounts cannot be suspended via this endpoint.');
  await dbRun(env, 'UPDATE users SET status = ? WHERE id = ?', status, id);
  if (status === 'suspended') {
    await dbRun(env, 'UPDATE sessions SET revoked = 1 WHERE user_id = ?', id);
  }
  return jsonResponse({ user: publicUser(await dbFirst(env, 'SELECT * FROM users WHERE id = ?', id)) });
}


/* ---------- organizations / availability calendar / utilization ---------- */

const ORG_SELECT = 'SELECT o.*, u.name AS owner_name, u.status AS owner_status FROM organizations o JOIN users u ON u.id = o.owner_id';

async function createOrganization(req, env, session) {
  requireSession(session);
  const body = await parseJsonBody(req);
  const name = reqString(body, 'name', 160);
  const orgType = String(body.org_type || body.type || 'other').trim().toLowerCase();
  if (!ORG_TYPES.includes(orgType)) fail(400, 'validation', 'org_type must be one of: ' + ORG_TYPES.join(', ') + '.');
  const district = optString(body, 'district', 80) || optString(body, 'location', 80);
  const description = optString(body, 'description', 2000);
  const objectives = optString(body, 'shared_objectives', 2000) || optString(body, 'objectives', 2000);
  const budget = pickIntField(body, ['budget_bdt_poisha', 'budget_poisha'], 0, 0, 100000000);
  const now = nowIso();
  const result = await dbRun(env,
    'INSERT INTO organizations (owner_id, name, org_type, district, description, shared_objectives, budget_poisha, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    session.user.id, name, orgType, district, description, objectives, budget, now, now);
  const id = insertedId(result);
  const row = id ? await dbFirst(env, ORG_SELECT + ' WHERE o.id = ?', id) : null;
  return jsonResponse({ organization: publicOrganization(row) }, 201);
}

async function listOrganizations(env, url) {
  const sp = url.searchParams;
  const clauses = ["u.status = 'active'"];
  const params = [];
  const q = (sp.get('q') || '').trim();
  if (q) { clauses.push('(o.name LIKE ? OR o.description LIKE ? OR o.shared_objectives LIKE ? OR o.district LIKE ?)'); const like = '%' + q + '%'; params.push(like, like, like, like); }
  const district = (sp.get('district') || sp.get('location') || '').trim();
  if (district) { clauses.push('o.district LIKE ?'); params.push('%' + district + '%'); }
  const type = (sp.get('type') || sp.get('org_type') || '').trim();
  if (type) { clauses.push('o.org_type = ?'); params.push(type); }
  const rows = await dbAll(env, ORG_SELECT + ' WHERE ' + clauses.join(' AND ') + ' ORDER BY o.name ASC LIMIT 200', ...params);
  return jsonResponse({ organizations: rows.map(publicOrganization) });
}

async function getOrganization(env, session, id) {
  const row = await dbFirst(env, ORG_SELECT + ' WHERE o.id = ?', id);
  if (!row) fail(404, 'not_found', 'Organization not found.');
  const isOwner = session && session.user.id === row.owner_id;
  const isMod = session && isModeratorRole(session.user.role);
  if (row.owner_status !== 'active' && !isOwner && !isMod) fail(404, 'not_found', 'Organization not found.');
  return jsonResponse({ organization: publicOrganization(row) });
}

async function patchOrganization(req, env, session, id) {
  requireSession(session);
  const existing = await dbFirst(env, 'SELECT * FROM organizations WHERE id = ?', id);
  if (!existing) fail(404, 'not_found', 'Organization not found.');
  if (session.user.id !== existing.owner_id && session.user.role !== 'admin') fail(403, 'forbidden', 'Only the organization owner (or admin) may edit this profile.');
  const body = await parseJsonBody(req);
  const sets = []; const params = [];
  const apply = function (col, val) { sets.push(col + ' = ?'); params.push(val); };
  if (body.name !== undefined) apply('name', reqString(body, 'name', 160));
  if (body.org_type !== undefined || body.type !== undefined) {
    const t = String(body.org_type || body.type).trim().toLowerCase();
    if (!ORG_TYPES.includes(t)) fail(400, 'validation', 'org_type must be one of: ' + ORG_TYPES.join(', ') + '.');
    apply('org_type', t);
  }
  if (body.district !== undefined) apply('district', optString(body, 'district', 80));
  if (body.location !== undefined && body.district === undefined) apply('district', optString(body, 'location', 80));
  if (body.description !== undefined) apply('description', optString(body, 'description', 2000));
  if (body.shared_objectives !== undefined) apply('shared_objectives', optString(body, 'shared_objectives', 2000));
  else if (body.objectives !== undefined) apply('shared_objectives', optString(body, 'objectives', 2000));
  const budgetField = ['budget_bdt_poisha', 'budget_poisha'].find(function (f) { return body[f] !== undefined; });
  if (budgetField) apply('budget_poisha', reqInt(body, budgetField, 0, 100000000));
  if (!sets.length) fail(400, 'validation', 'No editable fields supplied.');
  sets.push("updated_at = ?"); params.push(nowIso()); params.push(id);
  await dbRun(env, 'UPDATE organizations SET ' + sets.join(', ') + ' WHERE id = ?', ...params);
  return jsonResponse({ organization: publicOrganization(await dbFirst(env, ORG_SELECT + ' WHERE o.id = ?', id)) });
}

async function availabilityHandler(env, session, id, url) {
  const resource = await getResourceRow(env, id);
  if (!resource || !canSeeResource(session, resource)) fail(404, 'not_found', 'Resource not found.');
  const range = parseRange(url, 14);
  const spanDays = (new Date(range.to).getTime() - new Date(range.from).getTime()) / 86400000;
  if (spanDays > 62.5) fail(400, 'validation', 'Availability range is limited to 62 days.');
  const approved = await approvedBookingsInWindow(env, id, range.from, range.to, null);
  const days = [];
  let cursor = new Date(range.from);
  // Align to the supplied from-instant; each bucket is 24h from there.
  while (cursor.getTime() < new Date(range.to).getTime()) {
    const dayStart = cursor.toISOString();
    const dayEndDate = new Date(cursor.getTime() + 86400000);
    const dayEnd = dayEndDate.toISOString();
    const peak = peakConcurrentQuantity(approved, dayStart, dayEnd);
    days.push({
      date: dayStart.slice(0, 10),
      start_at: dayStart, ends_at: dayEnd,
      peakBookedQuantity: peak,
      remainingQuantity: Math.max(0, resource.quantity - peak),
      availableQuantity: Math.max(0, resource.quantity - peak),
    });
    cursor = dayEndDate;
  }
  return jsonResponse({
    resource_id: resource.id, resource_title: resource.title, totalQuantity: resource.quantity,
    from: range.from, to: range.to,
    approvedBookings: approved.map(function (b) { return { start_at: b.start_at, ends_at: b.ends_at, quantity: b.quantity, status: 'approved' }; }),
    days: days,
    note: 'Remaining quantity is total minus PEAK concurrently-approved quantity in each 24h bucket (UTC).',
  });
}

async function computeUtilization(env, resources, fromIso, toIso) {
  const fromMs = new Date(fromIso).getTime();
  const toMs = new Date(toIso).getTime();
  const out = [];
  let totalSavings = 0;
  let totalBookedUnitDays = 0;
  let totalCapacityUnitDays = 0;
  for (const resource of resources) {
    const availFromMs = resource.available_from ? new Date(resource.available_from).getTime() : fromMs;
    const availToMs = resource.available_to ? new Date(resource.available_to).getTime() : toMs;
    const clipFrom = Math.max(fromMs, Number.isFinite(availFromMs) ? availFromMs : fromMs);
    const clipTo = Math.min(toMs, Number.isFinite(availToMs) ? availToMs : toMs);
    if (clipTo <= clipFrom) continue;
    const capacityUnitDays = resource.quantity * ((clipTo - clipFrom) / 86400000);
    const approved = await approvedBookingsInWindow(env, resource.id, new Date(clipFrom).toISOString(), new Date(clipTo).toISOString(), null);
    let bookedUnitDays = 0;
    let savings = 0;
    const market = Number(resource.market_rate_per_day_poisha) || 0;
    const price = Number(resource.price_per_day_poisha) || 0;
    for (const b of approved) {
      const segStartMs = Math.max(fromMs, clipFrom, new Date(b.start_at).getTime());
      const segEndMs = Math.min(toMs, clipTo, new Date(b.ends_at).getTime());
      if (segEndMs <= segStartMs) continue;
      bookedUnitDays += ((segEndMs - segStartMs) / 86400000) * b.quantity;
      if (market > price) savings += (market - price) * b.quantity * startedDays(new Date(segStartMs).toISOString(), new Date(segEndMs).toISOString());
    }
    totalSavings += savings;
    totalBookedUnitDays += bookedUnitDays;
    totalCapacityUnitDays += capacityUnitDays;
    out.push({
      resource_id: resource.id, title: resource.title, location: resource.location,
      totalQuantity: resource.quantity,
      utilizationPercent: capacityUnitDays > 0 ? round2((bookedUnitDays / capacityUnitDays) * 100) : 0,
      bookedUnitDays: round2(bookedUnitDays), capacityUnitDays: round2(capacityUnitDays),
      estimatedSavingsBdtPoisha: savings,
    });
  }
  out.sort(function (a, b) { return b.utilizationPercent - a.utilizationPercent; });
  return {
    from: fromIso, to: toIso,
    savingsIsEstimate: true,
    savingsNote: 'Estimated savings use demo/provider-declared typical market rates minus listed BDT price, per started day. Estimate only, not billing.',
    estimatedSavingsBdtPoisha: totalSavings,
    totals: {
      resources: out.length,
      bookedUnitDays: round2(totalBookedUnitDays), capacityUnitDays: round2(totalCapacityUnitDays),
      utilizationPercent: totalCapacityUnitDays > 0 ? round2((totalBookedUnitDays / totalCapacityUnitDays) * 100) : 0,
    },
    resources: out,
  };
}

async function utilizationHandler(env, url) {
  const range = parseRange(url, 30);
  const spanDays = (new Date(range.to).getTime() - new Date(range.from).getTime()) / 86400000;
  if (spanDays > 366.5) fail(400, 'validation', 'Utilization range is limited to 366 days.');
  const resources = await dbAll(env, "SELECT * FROM resources WHERE status = 'active' ORDER BY title ASC LIMIT 500");
  const stats = await computeUtilization(env, resources, range.from, range.to);
  return jsonResponse(stats);
}

/* ---------- routing ---------- */

async function handleApi(req, env, url) {
  if (!env.DB) return jsonResponse({ error: { code: 'server_error', message: 'Database binding (DB) is not configured.' } }, 500);
  const path = url.pathname;
  const method = req.method.toUpperCase();

  if (method === 'OPTIONS') return new Response(null, { status: 204, headers: SECURITY_HEADERS });

  const session = await getSession(req, env).catch(function () { return null; });
  const isMutation = ['POST', 'PATCH', 'PUT', 'DELETE'].includes(method);
  const csrfExempt = path === '/api/auth/login' || path === '/api/auth/register';
  if (isMutation && !csrfExempt) enforceCsrf(req, session);

  if (method === 'GET' && path === '/api/health') {
    let dbOk = false;
    try { await dbFirst(env, 'SELECT 1 AS one'); dbOk = true; } catch (e) { dbOk = false; }
    return jsonResponse({ ok: true, service: 'resourcebridge-edge', db: dbOk, timestamp: nowIso() });
  }

  if (method === 'POST' && path === '/api/auth/register') return registerHandler(req, env);
  if (method === 'POST' && path === '/api/auth/login') return loginHandler(req, env);
  if (method === 'GET' && path === '/api/auth/me') {
    requireSession(session);
    return jsonResponse({ user: session.user });
  }
  if (method === 'POST' && path === '/api/auth/logout') {
    requireSession(session);
    await dbRun(env, 'UPDATE sessions SET revoked = 1 WHERE id = ?', session.sessionId);
    return jsonResponse({ loggedOut: true }, 200, { 'Set-Cookie': sessionCookieHeader(req, '', 0) });
  }

  if (method === 'GET' && path === '/api/resources') return listResources(req, env, session, url);
  if (method === 'POST' && path === '/api/resources') return createResource(req, env, session);

  if (method === 'GET' && path === '/api/matches') return matchesHandler(env, url);
  if (method === 'POST' && path === '/api/bridge-ai') return bridgeAiHandler(req, env, session);
  if (method === 'GET' && path === '/api/explore') return matchesHandler(env, url);

  if (method === 'GET' && path === '/api/bookings') return listBookings(env, session, url);
  if (method === 'POST' && path === '/api/bookings') return createBooking(req, env, session);

  if (method === 'GET' && path === '/api/proposals') return listProposals(env, session, url);
  if (method === 'POST' && path === '/api/proposals') return createProposal(req, env, session);

  if (method === 'GET' && path === '/api/dashboard') return dashboardHandler(env, session);
  if (method === 'GET' && path === '/api/admin/moderation') return moderationHandler(env, session);
  if (method === 'GET' && path === '/api/admin/users') return listUsersHandler(env, session);

  if (method === 'GET' && path === '/api/organizations') return listOrganizations(env, url);
  if (method === 'POST' && path === '/api/organizations') return createOrganization(req, env, session);
  if (method === 'GET' && path === '/api/stats/utilization') return utilizationHandler(env, url);

  const orgMatch = path.match(/^\/api\/organizations\/(\d+)$/);
  if (orgMatch) {
    const oid = Number(orgMatch[1]);
    if (method === 'GET') return getOrganization(env, session, oid);
    if (method === 'PATCH') return patchOrganization(req, env, session, oid);
    fail(405, 'method_not_allowed', 'Method not allowed.');
  }

  const availabilityMatch = path.match(/^\/api\/resources\/(\d+)\/availability$/);
  if (availabilityMatch && method === 'GET') return availabilityHandler(env, session, Number(availabilityMatch[1]), url);

  const resourceMatch = path.match(/^\/api\/resources\/(\d+)$/);
  if (resourceMatch) {
    const id = Number(resourceMatch[1]);
    if (method === 'GET') {
      const resource = await getResourceRow(env, id);
      if (!resource || !canSeeResource(session, resource)) fail(404, 'not_found', 'Resource not found.');
      return jsonResponse({ resource: resource });
    }
    if (method === 'PATCH') return patchResource(req, env, session, id);
    if (method === 'DELETE') {
      requireRole(session, ['admin'], 'Only admins can hard-delete a listing.');
      const existing = await getResourceRow(env, id);
      if (!existing) fail(404, 'not_found', 'Resource not found.');
      if (DEMO_RESOURCE_IDS.has(id)) fail(403, 'protected_demo_resource', 'Seeded demo resources are protected and cannot be hard-deleted.');
      await dbRun(env, 'DELETE FROM resources WHERE id = ?', id);
      return jsonResponse({ deleted: true, id: id });
    }
    fail(405, 'method_not_allowed', 'Method not allowed.');
  }

  const bookingMatch = path.match(/^\/api\/bookings\/(\d+)$/);
  if (bookingMatch && method === 'PATCH') return patchBooking(req, env, session, Number(bookingMatch[1]));

  const proposalMatch = path.match(/^\/api\/proposals\/(\d+)$/);
  if (proposalMatch && method === 'PATCH') return patchProposal(req, env, session, Number(proposalMatch[1]));

  const userMatch = path.match(/^\/api\/admin\/users\/(\d+)$/);
  if (userMatch && method === 'PATCH') return patchUserHandler(req, env, session, Number(userMatch[1]));

  fail(404, 'not_found', 'API route not found.');
}

export async function handleRequest(req, env) {
  const url = new URL(req.url);
  const path = url.pathname;
  const method = req.method.toUpperCase();
  try {
    if (path.startsWith('/api/')) return await handleApi(req, env || {}, url);
    if (method !== 'GET' && method !== 'HEAD') {
      return jsonResponse({ error: { code: 'method_not_allowed', message: 'Method not allowed on this path.' } }, 405);
    }
    if (path === '/' || path === '/index.html') return htmlResponse(HOME_HTML);
    if (path === '/app' || path === '/app/') return htmlResponse(APP_HTML);
    if (path === '/docs' || path === '/docs/') return htmlResponse(DOCS_HTML);
    if (path === '/assets/app.js') {
      return new Response(APP_JS, { status: 200, headers: Object.assign({ 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-cache' }, SECURITY_HEADERS) });
    }
    if (path === '/assets/maplibre-loader.js') {
      return new Response("import * as maplibregl from '/assets/maplibre-gl.mjs'; window.maplibregl = maplibregl;", { status: 200, headers: Object.assign({ 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-cache' }, SECURITY_HEADERS) });
    }
    if (path === '/assets/maplibre-gl.mjs') {
      return new Response(MAPLIBRE_MJS, { status: 200, headers: Object.assign({ 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=31536000, immutable' }, SECURITY_HEADERS) });
    }
    if (path === '/assets/maplibre-gl-worker.mjs') {
      return new Response(MAPLIBRE_WORKER_MJS, { status: 200, headers: Object.assign({ 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=31536000, immutable' }, SECURITY_HEADERS) });
    }
    if (path === '/assets/maplibre-gl.css') {
      return new Response(MAPLIBRE_CSS, { status: 200, headers: Object.assign({ 'Content-Type': 'text/css; charset=utf-8', 'Cache-Control': 'public, max-age=31536000, immutable' }, SECURITY_HEADERS) });
    }
    if (path === '/assets/styles.css') {
      return new Response(STYLES_CSS, { status: 200, headers: Object.assign({ 'Content-Type': 'text/css; charset=utf-8', 'Cache-Control': 'public, max-age=3600' }, SECURITY_HEADERS) });
    }
    if (path === '/health') return jsonResponse({ ok: true, timestamp: nowIso() });
    return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Not found — ResourceBridge</title></head><body><h1>Not found</h1><p><a href="/">Home</a> · <a href="/docs">Docs</a></p></body></html>', {
      status: 404,
      headers: Object.assign({ 'Content-Type': 'text/html; charset=utf-8' }, SECURITY_HEADERS),
    });
  } catch (err) {
    return errorResponse(err);
  }
}

export default {
  fetch(req, env) {
    return handleRequest(req, env);
  },
};

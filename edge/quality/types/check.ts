// Boundary type checks for the public surfaces of the real Worker modules.
// This file is type-checked only (tsc --noEmit via tsconfig.json); it is
// never executed. It imports the actual src modules, so the inferred types
// below come from the shipped JavaScript, not from local re-declarations.
// No casts and no suppression comments are used: where the JavaScript
// inference is `any` or includes `undefined`, the assertions fail (see
// README.md for the two known sites that currently fail).

import worker, { handleRequest, hashPassword } from '../../src/index.js';
import {
  estimateBDT,
  peakConcurrentQuantity,
  rankMatches,
  scoreResource,
  startedDays,
} from '../../src/matching.js';
import { APP_HTML, APP_JS, DOCS_HTML, HOME_HTML, STYLES_CSS } from '../../src/pages.js';
import type {
  D1Database,
  D1PreparedStatement,
  D1Result,
  ExecutionContext,
  ExportedHandler,
} from '@cloudflare/workers-types';

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
type Expect<T extends true> = T;
type IsString<T> = T extends string ? true : false;

/* ---------- Worker fetch / D1 interface (wrangler.toml: binding DB, APP_ENV) ---------- */

interface Env {
  DB: D1Database;
  APP_ENV?: string;
}

// The default export must satisfy Cloudflare's handler contract for Env.
const handler: ExportedHandler<Env> = worker;

type HandlerRequest = Parameters<NonNullable<ExportedHandler<Env>['fetch']>>[0];

export async function probeWorkerFetch(
  request: HandlerRequest,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response[]> {
  const fetchHandler = handler.fetch;
  if (!fetchHandler) throw new Error('ExportedHandler.fetch is required by this Worker');
  const viaHandler: Response = await fetchHandler(request, env, ctx);
  const viaDefault: Response = await worker.fetch(request, env);
  const viaNamed: Response = await handleRequest(request, env);
  return [viaHandler, viaDefault, viaNamed];
}

export async function probeD1(env: Env) {
  const stmt: D1PreparedStatement = env.DB.prepare('SELECT 1 AS one');
  const bound: D1PreparedStatement = stmt.bind(1);
  const first: { one: number } | null = await bound.first<{ one: number }>();
  const all: D1Result<{ one: number }> = await bound.all<{ one: number }>();
  const run: D1Result = await env.DB.prepare('UPDATE sessions SET revoked = 1 WHERE id = ?').bind(1).run();
  return { first, all, run };
}

export async function probeHashPassword(password: string, saltHex: string): Promise<string> {
  const hash: string = await hashPassword(password, saltHex);
  return hash;
}

type _hashPasswordReturn = Expect<Equal<ReturnType<typeof hashPassword>, Promise<string>>>;
type _handleRequestReturn = Expect<Equal<ReturnType<typeof handleRequest>, Promise<Response>>>;
type _workerFetchReturn = Expect<Equal<ReturnType<typeof worker.fetch>, Promise<Response>>>;

/* ---------- Page assets (src/pages.js exports) ---------- */

const homeHtml: string = HOME_HTML;
const appHtml: string = APP_HTML;
const docsHtml: string = DOCS_HTML;
const appJs: string = APP_JS;
const stylesCss: string = STYLES_CSS;

type _homeHtmlIsString = Expect<IsString<typeof HOME_HTML>>;
type _appHtmlIsString = Expect<IsString<typeof APP_HTML>>;
type _docsHtmlIsString = Expect<IsString<typeof DOCS_HTML>>;
type _appJsIsString = Expect<IsString<typeof APP_JS>>;
type _stylesCssIsString = Expect<IsString<typeof STYLES_CSS>>;

/* ---------- Matching inputs/results (src/matching.js) ---------- */

interface MatchingResource {
  title: string;
  category: string;
  description: string;
  location: string;
  tags: string;
  quantity: number;
  price_per_day_bdt_poisha?: number;
  price_per_day_poisha?: number;
  market_rate_per_day_bdt_poisha?: number;
  market_rate_per_day_poisha?: number;
  available_from?: string | null;
  available_to?: string | null;
}

interface MatchingOrganization {
  shared_objectives?: string;
  budget_bdt_poisha?: number;
  budget_poisha?: number;
}

interface MatchingCriteria {
  q?: string;
  category?: string;
  location?: string;
  tag?: string;
  quantity?: number;
  start_at?: string | null;
  start?: string | null;
  ends_at?: string | null;
  end?: string | null;
  objectives?: string;
  max_budget_bdt_poisha?: number | null;
  organization?: MatchingOrganization | null;
}

interface ApprovedBooking {
  start_at: string;
  ends_at: string;
  quantity: number;
}

interface ScoreBreakdown {
  category: number;
  keywords: number;
  location: number;
  availability: number;
  price: number;
  capacity: number;
  objectives: number;
  budget: number;
}

interface MatchReason {
  code: string;
  en: string;
  bn: string;
}

interface EstimateBdtResult {
  days: number;
  estimatedCostBdtPoisha: number;
  estimatedSavingsBdtPoisha: number;
  savingsIsEstimate: boolean;
  savingsBasis: string;
}

interface ScoreResult {
  score: number;
  maxScore: number;
  breakdown: ScoreBreakdown;
  reasons: MatchReason[];
  eligible: boolean;
  availableQuantity: number;
  peakBookedQuantity: number;
  totalQuantity: number;
  estimatedCostBdtPoisha: number;
  estimatedSavingsBdtPoisha: number;
  savingsIsEstimate: boolean;
  savingsBasis: string;
  billingDaysEstimate: number;
}

interface RankRow {
  resource: MatchingResource;
  approvedBookings?: ApprovedBooking[];
  peakBookedQuantity?: number;
  approvedOverlapQty?: number;
}

interface RankedMatch {
  resource: object;
  score: number;
  maxScore: number;
  breakdown: ScoreBreakdown;
  reasons: MatchReason[];
  eligible: boolean;
  availableQuantity: number;
  peakBookedQuantity: number;
  totalQuantity: number;
  estimatedCostBdtPoisha: number;
  estimatedSavingsBdtPoisha: number;
  savingsIsEstimate: boolean;
  savingsBasis: string;
  billingDaysEstimate: number;
}

type _startedDaysReturn = Expect<Equal<ReturnType<typeof startedDays>, number>>;
type _peakReturn = Expect<Equal<ReturnType<typeof peakConcurrentQuantity>, number>>;
type _estimateReturn = Expect<Equal<ReturnType<typeof estimateBDT>, EstimateBdtResult>>;
type _scoreReturn = Expect<Equal<ReturnType<typeof scoreResource>, ScoreResult>>;
type _rankReturn = Expect<Equal<ReturnType<typeof rankMatches>, RankedMatch[]>>;

export function probeMatching() {
  const resource: MatchingResource = {
    title: 'HD projector with screen',
    category: 'equipment',
    description: 'HD projector with HDMI cable',
    location: 'Dhaka',
    tags: 'projector,screen,hdmi',
    quantity: 4,
    price_per_day_bdt_poisha: 50000,
    market_rate_per_day_bdt_poisha: 80000,
    available_from: '2026-01-01T00:00:00.000Z',
    available_to: '2027-12-31T00:00:00.000Z',
  };
  const criteria: MatchingCriteria = {
    q: 'projector',
    category: 'equipment',
    location: 'Dhaka',
    quantity: 1,
    start_at: '2027-03-01T09:00:00.000Z',
    ends_at: '2027-03-01T17:00:00.000Z',
    objectives: 'projector screen',
    max_budget_bdt_poisha: 100000,
  };
  const bookings: ApprovedBooking[] = [
    { start_at: '2027-03-01T09:00:00.000Z', ends_at: '2027-03-01T12:00:00.000Z', quantity: 2 },
  ];
  const startIso: string = '2027-03-01T09:00:00.000Z';
  const endIso: string = '2027-03-01T17:00:00.000Z';

  const days: number = startedDays(startIso, endIso);
  const peak: number = peakConcurrentQuantity(bookings, startIso, endIso);
  const estimate: EstimateBdtResult = estimateBDT(resource, 2, startIso, endIso);
  const score: ScoreResult = scoreResource(resource, criteria, bookings);
  const scoreLegacy: ScoreResult = scoreResource(resource, criteria, 0);
  const rows: RankRow[] = [
    { resource, approvedBookings: bookings },
    { resource, peakBookedQuantity: 0 },
  ];
  const ranked: RankedMatch[] = rankMatches(rows, criteria);
  return { days, peak, estimate, score, scoreLegacy, ranked };
}

export const pageAssets: string[] = [homeHtml, appHtml, docsHtml, appJs, stylesCss];

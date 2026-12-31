// Explainable matching for ResourceBridge Edge.
// Pure functions (no DB, no platform APIs) so they unit-test under Node 22
// and run unchanged inside the Cloudflare Worker.
// Every point awarded is returned with a bilingual reason so the UI and
// API consumers can explain *why* a resource was recommended.
//
// Capacity rule (peak, not sum): approved bookings only consume capacity at
// instants they actually overlap. Two approved bookings that are disjoint in
// time (e.g. morning qty 6 and afternoon qty 6 on a 10-unit resource) must
// NOT be summed against a request spanning the day; what matters is the
// *peak* concurrent quantity at any instant inside the requested window.

function norm(s) {
  return String(s == null ? '' : s).trim().toLowerCase();
}

function termsOf(text) {
  return norm(text).split(/[^a-z0-9\u0980-\u09e5]+/).filter(function (t) { return t.length > 1; });
}

function priceOf(resource) {
  // BDT poisha (100 poisha = BDT 1).
  const v = resource.price_per_day_bdt_poisha !== undefined ? resource.price_per_day_bdt_poisha
    : resource.price_per_day_poisha;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function marketOf(resource) {
  const v = resource.market_rate_per_day_bdt_poisha !== undefined ? resource.market_rate_per_day_bdt_poisha
    : resource.market_rate_per_day_poisha;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Whole days billed: any started day counts as one day (documented estimate basis). */
export function startedDays(startIso, endIso) {
  if (!startIso || !endIso) return 1;
  const ms = new Date(endIso).getTime() - new Date(startIso).getTime();
  if (!Number.isFinite(ms) || ms <= 0) return 1;
  return Math.max(1, Math.ceil(ms / 86400000));
}

/**
 * Peak concurrent approved quantity inside [start,end) for a list of bookings
 * ({start_at/start, ends_at/end, quantity}). Half-open intervals: a booking
 * ending at exactly the instant another starts does not overlap it.
 * Sweep-line: group delta events by instant, apply net delta, track max.
 */
export function peakConcurrentQuantity(bookings, startIso, endIso) {
  if (!Array.isArray(bookings) || !bookings.length) return 0;
  const hasWindow = !!(startIso && endIso);
  const events = new Map(); // timeMs -> delta
  for (const b of bookings) {
    const sRaw = b.start_at || b.start;
    const eRaw = b.ends_at || b.end;
    if (!sRaw || !eRaw) continue;
    let s = new Date(sRaw).getTime();
    let e = new Date(eRaw).getTime();
    if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) continue;
    const q = Number(b.quantity) || 0;
    if (q <= 0) continue;
    if (hasWindow) {
      const ws = new Date(startIso).getTime();
      const we = new Date(endIso).getTime();
      if (s >= we || e <= ws) continue; // disjoint from window
      s = Math.max(s, ws);
      e = Math.min(e, we);
      if (e <= s) continue;
    }
    events.set(s, (events.get(s) || 0) + q);
    events.set(e, (events.get(e) || 0) - q);
  }
  const times = Array.from(events.keys()).sort(function (a, b) { return a - b; });
  let cur = 0;
  let peak = 0;
  for (const t of times) {
    cur += events.get(t); // net at instant: endings removed, beginnings added
    if (cur > peak) peak = cur;
  }
  return peak;
}

/**
 * Estimated cost / savings in BDT poisha for `quantity` units over a window.
 * Cost = listed price/day × qty × started days.
 * Savings (ESTIMATE only) = max(0, typical market rate/day − listed price)
 *   × qty × started days, only when a market rate is known (> listed price).
 * Market rates are provider-declared/demo benchmarks, never a billing figure.
 */
export function estimateBDT(resource, quantity, startIso, endIso) {
  const qty = Number.isFinite(Number(quantity)) && Number(quantity) > 0 ? Math.floor(Number(quantity)) : 1;
  const days = startedDays(startIso, endIso);
  const price = priceOf(resource);
  const market = marketOf(resource);
  const cost = price * qty * days;
  const savings = market > price ? (market - price) * qty * days : 0;
  return {
    days: days,
    estimatedCostBdtPoisha: cost,
    estimatedSavingsBdtPoisha: savings,
    savingsIsEstimate: true,
    savingsBasis: market > 0
      ? 'estimated_savings_vs_typical_market_rate'
      : 'no_market_rate_known',
  };
}

/**
 * Score one resource against a need.
 * @param {object} resource  title, category, description, location, tags,
 *                           quantity, price_per_day_bdt_poisha,
 *                           market_rate_per_day_bdt_poisha,
 *                           available_from, available_to
 * @param {object} criteria  { q, category, location, tag, quantity, start_at, ends_at,
 *                           objectives, max_budget_bdt_poisha, organization }
 * @param {number|Array} approved  either a peak-concurrent quantity number
 *                           (legacy callers) or the list of approved bookings
 *                           overlapping the window (preferred: peak is derived).
 * @returns breakdown incl. objectives/budget when supplied, reasons, eligible,
 *          availableQuantity (actual remaining at peak), peakBookedQuantity,
 *          estimatedCostBdtPoisha, estimatedSavingsBdtPoisha (estimate), maxScore
 */
export function scoreResource(resource, criteria, approved) {
  const c = criteria || {};
  const reasons = [];
  const breakdown = { category: 0, keywords: 0, location: 0, availability: 0, price: 0, capacity: 0, objectives: 0, budget: 0 };
  let eligible = true;
  let maxScore = 120; // base components only; org/budget components raise the ceiling

  const quantity = Number.isFinite(Number(c.quantity)) && Number(c.quantity) > 0 ? Math.floor(Number(c.quantity)) : 1;
  const start = c.start_at || c.start || null;
  const end = c.ends_at || c.end || null;

  const totalQty = Math.max(0, Number(resource.quantity) || 0);
  // Peak concurrent approved quantity (NOT a sum over disjoint intervals).
  let peak = 0;
  if (Array.isArray(approved)) {
    peak = (start && end) ? peakConcurrentQuantity(approved, start, end) : peakConcurrentQuantity(approved, null, null);
    // Without a window, approved list is treated as already-windowed by caller;
    // peak over the list itself is the conservative concurrent figure.
  } else {
    peak = Number.isFinite(Number(approved)) ? Number(approved) : 0;
  }
  const availableQuantity = Math.max(0, totalQty - peak);

  // Category (max 40)
  if (c.category && norm(resource.category) === norm(c.category)) {
    breakdown.category = 40;
    reasons.push({ code: 'category_match', en: 'Exact category match (' + resource.category + ').', bn: 'বিভাগ ঠিক মিলেছে (' + resource.category + '।' });
  } else if (c.category && norm(resource.category) && norm(c.category) && norm(resource.category).includes(norm(c.category))) {
    breakdown.category = 20;
    reasons.push({ code: 'category_partial', en: 'Related category (' + resource.category + ').', bn: 'কাছাকাছি বিভাগ (' + resource.category + '।' });
  }

  // Keywords from q/tag against title+description+tags (max 30)
  const wanted = new Set();
  termsOf(c.q || '').forEach(function (t) { wanted.add(t); });
  termsOf(c.tag || '').forEach(function (t) { wanted.add(t); });
  if (wanted.size) {
    const haystack = norm([resource.title, resource.description, resource.tags].join(' '));
    let hits = 0;
    wanted.forEach(function (t) { if (haystack.includes(t)) hits += 1; });
    if (hits > 0) {
      breakdown.keywords = Math.min(30, hits * 10);
      reasons.push({
        code: 'keyword_match',
        en: hits + ' of your keyword(s) appear in the title, description or tags.',
        bn: 'আপনার ' + hits + 'টি মূলশব্দ শিরোনাম, বিবরণ বা ট্যাগে আছে।',
      });
    }
  }

  // Location (max 20)
  if (c.location && norm(resource.location) && (norm(resource.location).includes(norm(c.location)) || norm(c.location).includes(norm(resource.location)))) {
    breakdown.location = 20;
    reasons.push({ code: 'location_match', en: 'Location matches (' + (resource.location || 'unspecified') + ').', bn: 'অবস্থান মিলেছে (' + (resource.location || 'উল্লেখ নেই') + '।' });
  }

  // Availability window (max 15). Outside the window => ineligible when dates are given.
  if (start && end) {
    const withinFrom = !resource.available_from || String(resource.available_from) <= String(start);
    const withinTo = !resource.available_to || String(resource.available_to) >= String(end);
    if (withinFrom && withinTo) {
      breakdown.availability = 15;
      reasons.push({ code: 'availability_ok', en: 'Available for the whole requested window.', bn: 'অনুরোধের পুরো সময়ের জন্য উপলব্ধ।' });
    } else {
      eligible = false;
      reasons.push({ code: 'availability_outside', en: 'Requested dates fall outside this resource availability window.', bn: 'অনুরোধের তারিখ এই সম্পদের উপলব্ধতার সময়ের বাইরে।' });
    }
  } else {
    breakdown.availability = 5;
    reasons.push({ code: 'availability_unchecked', en: 'No dates supplied, so availability was not checked.', bn: 'তারিখ দেওয়া হয়নি, তাই উপলব্ধতা যাচাই করা হয়নি।' });
  }

  const price = priceOf(resource);
  const est = estimateBDT(resource, quantity, start, end);

  // Price (max 5)
  if (price === 0) {
    breakdown.price = 5;
    reasons.push({ code: 'free', en: 'Free to borrow/use.', bn: 'বিনামূল্যে পাওয়া যায়।' });
  }

  // Shared objectives (max 20, only when objectives/organization supplied)
  const objectivesText = String(c.objectives || (c.organization && c.organization.shared_objectives) || '');
  if (objectivesText.trim()) {
    maxScore += 20;
    const wantedObj = new Set(termsOf(objectivesText));
    const haystackObj = norm([resource.title, resource.category, resource.description, resource.tags, resource.location].join(' '));
    let hits = 0;
    wantedObj.forEach(function (t) { if (haystackObj.includes(t)) hits += 1; });
    if (hits > 0) {
      breakdown.objectives = Math.min(20, hits * 10);
      reasons.push({
        code: 'objective_match',
        en: hits + ' shared objective keyword(s) appear in this listing (' + objectivesText.slice(0, 80) + ').',
        bn: 'আপনার উদ্দেশ্যের ' + hits + 'টি মূলশব্দ এই তালিকায় আছে।',
      });
    } else {
      reasons.push({
        code: 'objective_no_match',
        en: 'None of the shared objective keywords appear in this listing.',
        bn: 'ভাগ করা উদ্দেশ্যের কোনো মূলশব্দ এই তালিকায় নেই।',
      });
    }
  }

  // Budget fit (max 10, only when a budget cap is supplied).
  // Estimated cost over budget => ineligible (hard cap), with a clear reason.
  const budgetRaw = c.max_budget_bdt_poisha !== undefined ? c.max_budget_bdt_poisha
    : c.budget_bdt_poisha !== undefined ? c.budget_bdt_poisha
    : c.max_budget_poisha !== undefined ? c.max_budget_poisha
    : c.budget_poisha !== undefined ? c.budget_poisha
    : (c.organization && (c.organization.budget_bdt_poisha !== undefined ? c.organization.budget_bdt_poisha : c.organization.budget_poisha));
  const budget = Number(budgetRaw);
  if (Number.isFinite(budget) && budget > 0) {
    maxScore += 10;
    if (est.estimatedCostBdtPoisha <= budget) {
      breakdown.budget = 10;
      reasons.push({
        code: 'budget_within',
        en: 'Estimated cost BDT ' + (est.estimatedCostBdtPoisha / 100).toFixed(2) + ' is within the budget cap of BDT ' + (budget / 100).toFixed(2) + '.',
        bn: 'আনুমানিক খরচ ৳' + (est.estimatedCostBdtPoisha / 100).toFixed(2) + ' বাজেট সীমার মধ্যে।',
      });
    } else {
      eligible = false;
      reasons.push({
        code: 'budget_exceeded',
        en: 'Estimated cost BDT ' + (est.estimatedCostBdtPoisha / 100).toFixed(2) + ' exceeds the budget cap of BDT ' + (budget / 100).toFixed(2) + '.',
        bn: 'আনুমানিক খরচ বাজেট সীমা ছাড়িয়ে গেছে।',
      });
    }
  }

  // Estimated savings (informational, NOT scored; clearly an estimate).
  if (est.estimatedSavingsBdtPoisha > 0) {
    reasons.push({
      code: 'estimated_savings',
      en: 'Estimated saving of about BDT ' + (est.estimatedSavingsBdtPoisha / 100).toFixed(2) + ' versus the typical market rate for the same period (estimate, not a billing figure).',
      bn: 'সাধারণ বাজারদরের তুলনায় প্রায় ৳' + (est.estimatedSavingsBdtPoisha / 100).toFixed(2) + ' আনুমানিক সাশ্রয় (এটি একটি অনুমান, বিল নয়)।',
    });
  }

  // Capacity at peak concurrency (max 10) — actual remaining availability.
  if (availableQuantity >= quantity) {
    breakdown.capacity = 10;
    reasons.push({
      code: 'capacity_ok',
      en: 'Enough capacity: at the busiest instant in the requested window ' + peak + ' of ' + totalQty + ' unit(s) are already approved, leaving ' + availableQuantity + ' actually available (' + quantity + ' requested).',
      bn: 'পর্যাপ্ত ক্ষমতা: সবচেয়ে ব্যস্ত মুহূর্তে ' + totalQty + 'টির মধ্যে ' + peak + 'টি ইতিমধ্যে অনুমোদিত, আসলে ' + availableQuantity + 'টি খালি (' + quantity + 'টি চাওয়া হয়েছে)।',
    });
  } else {
    eligible = false;
    reasons.push({
      code: 'capacity_short',
      en: 'Not enough capacity at peak concurrency: ' + availableQuantity + ' unit(s) actually available, ' + quantity + ' requested (' + peak + ' of ' + totalQty + ' already approved at the busiest instant).',
      bn: 'সর্বোচ্চ একযোগে ব্যবহারে পর্যাপ্ত নয়: আসলে ' + availableQuantity + 'টি খালি, ' + quantity + 'টি চাওয়া হয়েছে।',
    });
  }

  const score = breakdown.category + breakdown.keywords + breakdown.location + breakdown.availability
    + breakdown.price + breakdown.capacity + breakdown.objectives + breakdown.budget;
  return {
    score: score, maxScore: maxScore, breakdown: breakdown, reasons: reasons, eligible: eligible,
    availableQuantity: availableQuantity, peakBookedQuantity: peak, totalQuantity: totalQty,
    estimatedCostBdtPoisha: est.estimatedCostBdtPoisha,
    estimatedSavingsBdtPoisha: est.estimatedSavingsBdtPoisha,
    savingsIsEstimate: true,
    savingsBasis: est.savingsBasis,
    billingDaysEstimate: est.days,
  };
}

export function rankMatches(rows, criteria) {
  // rows: [{resource, approvedOverlapQty}] legacy, or
  //       [{resource, peakBookedQuantity}] or [{resource, approvedBookings}]
  return rows
    .map(function (row) {
      let approved = 0;
      if (Array.isArray(row.approvedBookings)) approved = row.approvedBookings;
      else if (row.peakBookedQuantity !== undefined) approved = row.peakBookedQuantity;
      else if (row.approvedOverlapQty !== undefined) approved = row.approvedOverlapQty;
      const m = scoreResource(row.resource, criteria || {}, approved);
      return {
        resource: row.resource, score: m.score, maxScore: m.maxScore, breakdown: m.breakdown,
        reasons: m.reasons, eligible: m.eligible, availableQuantity: m.availableQuantity,
        peakBookedQuantity: m.peakBookedQuantity, totalQuantity: m.totalQuantity,
        estimatedCostBdtPoisha: m.estimatedCostBdtPoisha,
        estimatedSavingsBdtPoisha: m.estimatedSavingsBdtPoisha,
        savingsIsEstimate: m.savingsIsEstimate, savingsBasis: m.savingsBasis,
        billingDaysEstimate: m.billingDaysEstimate,
      };
    })
    .filter(function (m) { return m.eligible; })
    .sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      const at = String(a.resource.title || ''); const bt = String(b.resource.title || '');
      return at < bt ? -1 : at > bt ? 1 : 0;
    });
}

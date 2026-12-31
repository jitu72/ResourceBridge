// Explainable matching for ResourceBridge Edge.
// Pure functions (no DB, no platform APIs) so they unit-test under Node 22
// and run unchanged inside the Cloudflare Worker.
// Every point awarded is returned with a bilingual reason so the UI and
// API consumers can explain *why* a resource was recommended.

function norm(s) {
  return String(s == null ? '' : s).trim().toLowerCase();
}

function termsOf(text) {
  return norm(text).split(/[^a-z0-9\u0980-\u09e5]+/).filter(function (t) { return t.length > 1; });
}

/**
 * Score one resource against a need.
 * @param {object} resource  row with title, category, description, location, tags,
 *                           quantity, price_per_day_cents, available_from, available_to
 * @param {object} criteria  { q, category, location, tag, quantity, start_at, ends_at }
 * @param {number} approvedOverlapQty  sum of APPROVED booking quantities overlapping
 *                           the requested window (0 when no window requested)
 * @returns {{score:number, maxScore:number, breakdown:object, reasons:Array, eligible:boolean, availableQuantity:number}}
 */
export function scoreResource(resource, criteria, approvedOverlapQty) {
  const c = criteria || {};
  const reasons = [];
  const breakdown = { category: 0, keywords: 0, location: 0, availability: 0, price: 0, capacity: 0 };
  let eligible = true;

  const quantity = Number.isFinite(Number(c.quantity)) && Number(c.quantity) > 0 ? Math.floor(Number(c.quantity)) : 1;
  const overlap = Number.isFinite(Number(approvedOverlapQty)) ? Number(approvedOverlapQty) : 0;
  const totalQty = Math.max(0, Number(resource.quantity) || 0);
  const availableQuantity = Math.max(0, totalQty - overlap);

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
  } else if (c.category || c.location) {
    breakdown.keywords = 0;
  }

  // Location (max 20)
  if (c.location && norm(resource.location) && (norm(resource.location).includes(norm(c.location)) || norm(c.location).includes(norm(resource.location)))) {
    breakdown.location = 20;
    reasons.push({ code: 'location_match', en: 'Location matches (' + (resource.location || 'unspecified') + ').', bn: 'অবস্থান মিলেছে (' + (resource.location || 'উল্লেখ নেই') + '।' });
  }

  // Availability window (max 15). Outside the window => ineligible when dates are given.
  const start = c.start_at || c.start || null;
  const end = c.ends_at || c.end || null;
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

  // Price (max 5)
  if (Number(resource.price_per_day_cents) === 0) {
    breakdown.price = 5;
    reasons.push({ code: 'free', en: 'Free to borrow/use.', bn: 'বিনামূল্যে পাওয়া যায়।' });
  }

  // Capacity (max 10)
  if (availableQuantity >= quantity) {
    breakdown.capacity = 10;
    reasons.push({
      code: 'capacity_ok',
      en: 'Enough capacity: ' + availableQuantity + ' of ' + totalQty + ' unit(s) free for the requested window.',
      bn: 'পর্যাপ্ত ক্ষমতা: অনুরোধের সময়ে ' + totalQty + 'টির মধ্যে ' + availableQuantity + 'টি খালি।',
    });
  } else {
    eligible = false;
    reasons.push({
      code: 'capacity_short',
      en: 'Not enough capacity: ' + availableQuantity + ' unit(s) free, ' + quantity + ' requested.',
      bn: 'পর্যাপ্ত ক্ষমতা নেই: ' + availableQuantity + 'টি খালি, ' + quantity + 'টি চাওয়া হয়েছে।',
    });
  }

  const score = breakdown.category + breakdown.keywords + breakdown.location + breakdown.availability + breakdown.price + breakdown.capacity;
  return { score: score, maxScore: 120, breakdown: breakdown, reasons: reasons, eligible: eligible, availableQuantity: availableQuantity };
}

export function rankMatches(rows, criteria) {
  // rows: [{resource, approvedOverlapQty}]
  return rows
    .map(function (row) {
      const m = scoreResource(row.resource, criteria || {}, row.approvedOverlapQty || 0);
      return { resource: row.resource, score: m.score, maxScore: m.maxScore, breakdown: m.breakdown, reasons: m.reasons, eligible: m.eligible, availableQuantity: m.availableQuantity };
    })
    .filter(function (m) { return m.eligible; })
    .sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      const at = String(a.resource.title || ''); const bt = String(b.resource.title || '');
      return at < bt ? -1 : at > bt ? 1 : 0;
    });
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreResource, rankMatches, peakConcurrentQuantity, estimateBDT, startedDays } from '../src/matching.js';

const projector = {
  title: 'HD projector with screen', category: 'equipment',
  description: 'HD projector with HDMI cable', location: 'Dhaka',
  tags: 'projector,screen,hdmi', quantity: 4, price_per_day_bdt_poisha: 50000, market_rate_per_day_bdt_poisha: 80000,
  available_from: '2026-01-01T00:00:00.000Z', available_to: '2027-12-31T00:00:00.000Z',
};

test('matching: exact category + keyword + location + availability scores explainably', () => {
  const m = scoreResource(projector, {
    q: 'projector', category: 'equipment', location: 'Dhaka', quantity: 1,
    start_at: '2027-03-01T09:00:00.000Z', ends_at: '2027-03-01T17:00:00.000Z',
  }, 0);
  assert.equal(m.eligible, true);
  assert.equal(m.breakdown.category, 40);
  assert.equal(m.breakdown.keywords, 10);
  assert.equal(m.breakdown.location, 20);
  assert.equal(m.breakdown.availability, 15);
  assert.equal(m.breakdown.capacity, 10);
  assert.equal(m.score, 95);
  const codes = m.reasons.map((r) => r.code);
  assert.ok(codes.includes('category_match'));
  assert.ok(codes.includes('location_match'));
  assert.ok(codes.includes('capacity_ok'));
  for (const r of m.reasons) { assert.ok(r.en.length > 0); assert.ok(r.bn.length > 0); }
});

test('matching: insufficient remaining capacity is ineligible with reason', () => {
  const m = scoreResource(projector, { quantity: 3 }, 2);
  assert.equal(m.availableQuantity, 2);
  assert.equal(m.eligible, false);
  assert.ok(m.reasons.some((r) => r.code === 'capacity_short'));
});

test('matching: dates outside availability window are ineligible', () => {
  const m = scoreResource(projector, {
    quantity: 1, start_at: '2028-01-01T09:00:00.000Z', ends_at: '2028-01-01T17:00:00.000Z',
  }, 0);
  assert.equal(m.eligible, false);
  assert.ok(m.reasons.some((r) => r.code === 'availability_outside'));
});

test('matching: free resources earn the price bonus', () => {
  const free = Object.assign({}, projector, { price_per_day_bdt_poisha: 0 });
  const m = scoreResource(free, { quantity: 1 }, 0);
  assert.equal(m.breakdown.price, 5);
  assert.ok(m.reasons.some((r) => r.code === 'free'));
});

test('rankMatches sorts by score desc and drops ineligible rows', () => {
  const hall = {
    title: 'Community hall', category: 'venue', description: 'Hall', location: 'Dhaka',
    tags: 'hall', quantity: 1, price_per_day_bdt_poisha: 0,
    available_from: null, available_to: null,
  };
  const ranked = rankMatches(
    [{ resource: projector, peakBookedQuantity: 0 }, { resource: hall, peakBookedQuantity: 1 }],
    { q: 'projector hall', category: 'equipment', quantity: 1 },
  );
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].resource.title, 'HD projector with screen');
});

test('peakConcurrentQuantity: disjoint intervals do not sum, touching endpoints do not overlap', () => {
  const morning = { start_at: '2027-01-15T09:00:00.000Z', ends_at: '2027-01-15T12:00:00.000Z', quantity: 6 };
  const afternoon = { start_at: '2027-01-15T12:00:00.000Z', ends_at: '2027-01-15T17:00:00.000Z', quantity: 6 };
  assert.equal(peakConcurrentQuantity([morning, afternoon], '2027-01-15T08:00:00.000Z', '2027-01-15T18:00:00.000Z'), 6);
  const overlapper = { start_at: '2027-01-15T11:00:00.000Z', ends_at: '2027-01-15T13:00:00.000Z', quantity: 5 };
  assert.equal(peakConcurrentQuantity([morning, afternoon, overlapper], '2027-01-15T08:00:00.000Z', '2027-01-15T18:00:00.000Z'), 11);
  assert.equal(peakConcurrentQuantity([morning], '2027-01-16T08:00:00.000Z', '2027-01-16T18:00:00.000Z'), 0);
});

test('scoreResource with approved bookings list uses peak, so whole-day qty4 fits a 10-unit resource booked 6+6 disjoint', () => {
  const laptops = {
    title: 'Laptop set', category: 'equipment', description: 'training laptops', location: 'Dhaka',
    tags: 'laptop,training', quantity: 10, price_per_day_bdt_poisha: 0,
    available_from: null, available_to: null,
  };
  const bookings = [
    { start_at: '2027-01-15T09:00:00.000Z', ends_at: '2027-01-15T12:00:00.000Z', quantity: 6 },
    { start_at: '2027-01-15T12:00:00.000Z', ends_at: '2027-01-15T17:00:00.000Z', quantity: 6 },
  ];
  const m = scoreResource(laptops, { quantity: 4, start_at: '2027-01-15T08:00:00.000Z', ends_at: '2027-01-15T18:00:00.000Z' }, bookings);
  assert.equal(m.eligible, true);
  assert.equal(m.peakBookedQuantity, 6);
  assert.equal(m.availableQuantity, 4);
});

test('objectives + budget scoring and estimated BDT savings', () => {
  const crit = {
    q: 'projector', category: 'equipment', location: 'Dhaka', quantity: 1,
    start_at: '2027-03-01T09:00:00.000Z', ends_at: '2027-03-01T17:00:00.000Z',
    objectives: 'projector screen', max_budget_bdt_poisha: 100000,
  };
  const m = scoreResource(projector, crit, 0);
  assert.equal(m.breakdown.objectives, 20);
  assert.equal(m.breakdown.budget, 10);
  assert.equal(m.maxScore, 150);
  assert.equal(m.score, 125);
  assert.equal(m.estimatedCostBdtPoisha, 50000);
  assert.equal(m.estimatedSavingsBdtPoisha, 30000);
  assert.equal(m.savingsIsEstimate, true);
  assert.ok(m.reasons.some((r) => r.code === 'estimated_savings'));

  const over = scoreResource(projector, Object.assign({}, crit, { max_budget_bdt_poisha: 10000 }), 0);
  assert.equal(over.eligible, false);
  assert.ok(over.reasons.some((r) => r.code === 'budget_exceeded'));

  assert.equal(startedDays('2027-03-01T09:00:00.000Z', '2027-03-01T12:00:00.000Z'), 1);
  assert.equal(startedDays('2027-03-01T09:00:00.000Z', '2027-03-02T10:00:00.000Z'), 2);
  const est = estimateBDT(projector, 2, '2027-03-01T09:00:00.000Z', '2027-03-01T17:00:00.000Z');
  assert.equal(est.estimatedCostBdtPoisha, 100000);
  assert.equal(est.estimatedSavingsBdtPoisha, 60000);
});

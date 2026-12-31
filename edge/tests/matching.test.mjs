import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreResource, rankMatches } from '../src/matching.js';

const projector = {
  title: 'HD projector with screen', category: 'equipment',
  description: 'HD projector with HDMI cable', location: 'Dhaka',
  tags: 'projector,screen,hdmi', quantity: 4, price_per_day_cents: 50000,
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
  const free = Object.assign({}, projector, { price_per_day_cents: 0 });
  const m = scoreResource(free, { quantity: 1 }, 0);
  assert.equal(m.breakdown.price, 5);
  assert.ok(m.reasons.some((r) => r.code === 'free'));
});

test('rankMatches sorts by score desc and drops ineligible rows', () => {
  const hall = {
    title: 'Community hall', category: 'venue', description: 'Hall', location: 'Dhaka',
    tags: 'hall', quantity: 1, price_per_day_cents: 0,
    available_from: null, available_to: null,
  };
  const ranked = rankMatches(
    [{ resource: projector, approvedOverlapQty: 0 }, { resource: hall, approvedOverlapQty: 1 }],
    { q: 'projector hall', category: 'equipment', quantity: 1 },
  );
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].resource.title, 'HD projector with screen');
});

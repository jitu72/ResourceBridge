import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseGeo, haversineKm, applyGeography } from '../src/geo.js';

test('geo validates coordinates and supported radii', () => {
  assert.deepEqual(parseGeo(new URLSearchParams('lat=23.8&lon=90.4&radius_km=25')), { lat: 23.8, lon: 90.4, radiusKm: 25 });
  assert.throws(() => parseGeo(new URLSearchParams('lat=23.8')), RangeError);
  assert.throws(() => parseGeo(new URLSearchParams('lat=91&lon=90.4')), RangeError);
  assert.throws(() => parseGeo(new URLSearchParams('lat=23.8&lon=90.4&radius_km=7')), RangeError);
});

test('geo haversine is approximately correct', () => {
  assert.ok(Math.abs(haversineKm(0, 0, 0, 1) - 111.195) < 0.2);
});

test('geo filters by radius, adds distance and proximity reason, preserves ranking without origin', () => {
  const rows = [{ score: 80, maxScore: 120, resource: { id: 1, latitude: 23.8, longitude: 90.4 }, reasons: [] }, { score: 90, maxScore: 120, resource: { id: 2, latitude: 25, longitude: 90.4 }, reasons: [] }];
  const near = applyGeography(rows, { lat: 23.8, lon: 90.4, radiusKm: 25 });
  assert.equal(near.length, 1); assert.equal(near[0].resource.id, 1); assert.ok(near[0].distanceKm === 0); assert.equal(near[0].maxScore, 135);
  assert.deepEqual(applyGeography(rows, { lat: null, lon: null, radiusKm: null }), rows);
});

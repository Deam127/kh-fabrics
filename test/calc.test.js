import { test } from 'node:test';
import assert from 'node:assert/strict';
import { curtainEstimate, projectEstimate, priceRange } from '../public/js/calc-core.js';

test('standard curtain pair: 200 cm track, 220 cm drop, pencil pleat, 150 cm fabric', () => {
  const r = curtainEstimate({ trackCm: 200, dropCm: 220, style: 'pencil', fabricWidthCm: 150 });
  // 200 × 2.25 + 20 = 470 cm → 470 / 145 = 3.24 → 4 widths (even for a pair) × 250 cm = 10 m
  assert.equal(r.widths, 4);
  assert.equal(r.cutLengthCm, 250);
  assert.equal(r.metres, 10);
});

test('extra-wide 280 cm curtaining is railroaded: metres ≈ finished width', () => {
  const r = curtainEstimate({ trackCm: 200, dropCm: 220, style: 'eyelet', fabricWidthCm: 280 });
  assert.equal(r.railroad, true);
  assert.equal(r.metres, 4.4); // (200 × 2 + 20 + 20) / 100
});

test('pattern repeat rounds each drop up to whole repeats', () => {
  const r = curtainEstimate({ trackCm: 100, dropCm: 200, fabricWidthCm: 150, repeatCm: 64 });
  assert.equal(r.cutLengthCm, 256);
});

test('multiple windows multiply, and bad input is rejected', () => {
  assert.equal(curtainEstimate({ trackCm: 200, dropCm: 220, windows: 3 }).metres, 30);
  assert.throws(() => curtainEstimate({ trackCm: 0, dropCm: 220 }));
});

test('project estimates scale by size, width and quantity, rounded to 0.5 m', () => {
  assert.equal(projectEstimate({ project: 'cushion', quantity: 4 }).metres, 2);
  assert.equal(projectEstimate({ project: 'maxi-dress', fabricWidthCm: 112 }).metres, 5); // 3.5 × 1.4 = 4.9 → 5
  assert.throws(() => projectEstimate({ project: 'nope' }));
});

test('price range is null without a price', () => {
  assert.equal(priceRange(3, null), null);
  assert.deepEqual(priceRange(3, 10000), { low: 30000, high: 35000 });
});

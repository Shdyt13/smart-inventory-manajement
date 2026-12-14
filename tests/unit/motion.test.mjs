import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ENTER_DURATION_MS,
  EXIT_DURATION_MS,
  MAX_STAGGER_ITEMS,
  formatRollValue,
  prefersReducedMotion,
  staggerAttrs,
  withViewTransition,
} from '../../src/utils/motion.js';

test('Durasi exit animation lebih cepat (~150ms) dibanding enter (~200-250ms)', () => {
  assert.equal(EXIT_DURATION_MS, 150);
  assert.ok(ENTER_DURATION_MS >= 200 && ENTER_DURATION_MS <= 250);
  assert.ok(EXIT_DURATION_MS < ENTER_DURATION_MS);
});

test('staggerAttrs membatasi stagger hanya pada 8 item teratas', () => {
  assert.equal(MAX_STAGGER_ITEMS, 8);
  assert.match(staggerAttrs(0), /stagger-item/);
  assert.match(staggerAttrs(7), /--stagger-index:7/);
  assert.equal(staggerAttrs(8), '');
  assert.equal(staggerAttrs(20), '');
});

test('formatRollValue memformat angka rolling untuk integer, quantity, signed, dan money', () => {
  assert.equal(formatRollValue(1250, 'integer'), '1.250');
  assert.equal(formatRollValue(12.5, 'quantity'), '12,5');
  assert.equal(formatRollValue(5, 'signed'), '+5');
  assert.equal(formatRollValue(-3, 'signed'), '-3');
  assert.equal(formatRollValue(0, 'signed'), '0');
  assert.match(formatRollValue(150000, 'money'), /150\.000/);
  assert.equal(formatRollValue(Number.NaN, 'integer'), '—');
});

test('prefersReducedMotion dan withViewTransition aman pada lingkungan tanpa browser', async () => {
  assert.equal(prefersReducedMotion(), false);
  let called = false;
  await withViewTransition(null, 'product-detail-transition', () => {
    called = true;
  });
  assert.equal(called, true);
});

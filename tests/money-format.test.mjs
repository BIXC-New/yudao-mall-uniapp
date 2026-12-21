import assert from 'node:assert/strict';
import test from 'node:test';
import { formatCents, quoteBreakdown } from '../sheep/helper/money.mjs';

test('show backend cents exactly with two decimal places, including zero and signed ledger values', () => {
  assert.equal(formatCents(0), '0.00');
  assert.equal(formatCents(1), '0.01');
  assert.equal(formatCents(99), '0.99');
  assert.equal(formatCents(9900), '99.00');
  assert.equal(formatCents(8900), '89.00');
  assert.equal(formatCents(-121), '-1.21');
  assert.equal(formatCents('9223372036854775807'), '92233720368547758.07');
  for (const invalid of [
    null,
    undefined,
    1.5,
    '1.005',
    Infinity,
    true,
    {},
    Number.MAX_SAFE_INTEGER + 1,
  ]) {
    assert.equal(formatCents(invalid), '—');
  }
});

test('the submitted amount is read from the complete server quote, never inferred from prices', () => {
  const price = {
    totalPrice: 9900,
    couponPrice: 1000,
    deliveryPrice: 0,
    discountPrice: 1,
    pointPrice: 0,
    vipPrice: 1,
    payPrice: 8898,
  };
  assert.deepEqual(quoteBreakdown(price), price);
  assert.equal(quoteBreakdown({ ...price, payPrice: 0 }).payPrice, 0);
  assert.equal(quoteBreakdown({ ...price, payPrice: null }), null);
  assert.equal(quoteBreakdown({ ...price, couponPrice: -1000 }), null);
  assert.equal(quoteBreakdown({ ...price, deliveryPrice: '0' }), null);
});

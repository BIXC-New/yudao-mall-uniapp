import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  newcomerSelectionResult,
  parseCheckoutRouteData,
} from '../sheep/helper/newcomer-selection.mjs';

test('only an explicit authenticated eligibility success can enter checkout', () => {
  assert.equal(newcomerSelectionResult({ code: 0, data: true }), 'eligible');
  for (const reply of [
    false,
    null,
    { code: 0, data: null },
    { code: 0, data: 1 },
    { code: 0, data: false },
    { code: 0, data: {} },
    { code: 401, data: true },
  ]) {
    assert.equal(newcomerSelectionResult(reply), 'unavailable');
  }
  assert.equal(
    newcomerSelectionResult({ code: 0, data: true, sessionChanged: true }),
    'stale-session',
  );
});

test('audience mismatch, consumed eligibility or changed activity never opens checkout', () => {
  assert.equal(newcomerSelectionResult({ code: 1011003009 }), 'ineligible');
  assert.equal(newcomerSelectionResult({ code: 1013001008 }), 'audience');
  assert.equal(newcomerSelectionResult({ code: 1013001006 }), 'changed');
  assert.equal(newcomerSelectionResult({ code: 1011003010 }), 'changed');
});

test('fast navigation decodes once for H5 and native while preserving legacy checkout', () => {
  const payload = { newcomerActivityId: 18, items: [{ skuId: 202, count: 1 }] };
  const data = JSON.stringify(payload);
  assert.deepEqual(parseCheckoutRouteData(encodeURIComponent(data)), payload);
  assert.deepEqual(parseCheckoutRouteData(data), payload);
  const ordinary = { items: [{ cartId: 31 }], remark: '满减 A+B&20%' };
  assert.deepEqual(parseCheckoutRouteData(JSON.stringify(ordinary)), ordinary);
  assert.throws(() => parseCheckoutRouteData('%7Binvalid%'));
});

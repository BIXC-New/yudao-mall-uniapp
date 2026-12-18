import test from 'node:test';
import assert from 'node:assert/strict';
import {
  stockSkus,
  skuSelections,
  pickedSku,
  isSkuOptionAvailable,
  toggleSkuOption,
} from '../sheep/helper/shop-selection.mjs';

const item = (id, stock, values = []) => ({
  id,
  stock,
  properties: values.map(([propertyId, valueId]) => ({ propertyId, valueId })),
});
const a = item(1, 4, [
  [11, 111],
  [750, 751],
]);
const b = item(2, 8, [
  [11, 112],
  [750, 752],
]);
const sold = item(3, 0, [
  [11, 111],
  [750, 752],
]);
const skus = stockSkus([a, b, sold]);
const groups = [{ id: 11 }, { id: 750 }];

test('sold-out and missing-stock SKUs cannot become available', () => {
  assert.deepEqual(stockSkus([a, b, sold, { id: 4 }, null]), [a, b]);
});
test('an in-stock product with one SKU and no properties can check out', () => {
  const only = item(31, 4);
  assert.equal(pickedSku(stockSkus([only]), {}, []), only);
});
test('no SKU is selected before a multi-spec combination is complete', () => {
  assert.equal(pickedSku(skus, {}, groups), undefined);
  assert.equal(pickedSku(skus, { 11: '111' }, groups), undefined);
});
test('sold-out cross-variant is blocked even when both attribute values exist', () => {
  assert.ok(isSkuOptionAvailable(skus, {}, 750, 752));
  assert.equal(isSkuOptionAvailable(skus, { 11: '111' }, 750, 752), false);
  assert.deepEqual(toggleSkuOption(skus, { 11: '111' }, 750, 752), { 11: '111' });
});
test('numeric IDs, including sparse IDs, toggle without array indexing and inputs are untouched', () => {
  const old = Object.freeze({ 11: '111' });
  const after = toggleSkuOption(skus, old, 11, 111);
  assert.deepEqual(after, {});
  assert.deepEqual(old, { 11: '111' });
  const complete = toggleSkuOption(skus, toggleSkuOption(skus, after, 11, 112), 750, 752);
  assert.equal(pickedSku(skus, complete, groups), b);
});
test('partial choices may be changed from either group, never falling through to an incompatible SKU', () => {
  const onlySize = { 750: '751' };
  assert.equal(isSkuOptionAvailable(skus, onlySize, 11, 112), false);
  assert.equal(isSkuOptionAvailable(skus, onlySize, 11, 111), true);
});
test('a preselected single in-stock SKU round-trips to a complete selection', () => {
  assert.deepEqual(skuSelections(b), { 11: '112', 750: '752' });
  assert.equal(pickedSku([b], skuSelections(b), groups), b);
});

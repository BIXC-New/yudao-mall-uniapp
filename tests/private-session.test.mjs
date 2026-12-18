import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSession } from '../sheep/helper/private-session.mjs';

function storage() {
  const values = new Map();
  return {
    setStorageSync: (k, v) => values.set(k, v),
    getStorageSync: (k) => values.get(k),
    removeStorageSync: (k) => values.delete(k),
  };
}

test('same origin two tenants: the earlier tab cannot inherit or erase the next buyer', () => {
  const shared = storage();
  const a = createSession(shared);
  a.activate(10);
  a.replace('first', 'refresh-1');
  const pending = a.epoch();
  const b = createSession(shared);
  b.replace('', '');
  b.activate(20);
  b.replace('second', 'refresh-2');
  assert.equal(a.valid(pending), false);
  assert.equal(a.token(), '');
  assert.equal(a.detach(), true);
  assert.equal(a.tenant(), '10');
  a.replace('', '');
  assert.equal(b.token(), 'second');
  assert.equal(shared.getStorageSync('refresh-token'), 'refresh-2');
  assert.equal(a.valid(pending), false);
});

test('account changes invalidate stale responses even when the same user logs in again', () => {
  const a = createSession(storage());
  a.activate(10);
  a.replace('first', '');
  const pending = a.epoch();
  a.replace('rotation', '', true);
  assert.ok(a.valid(pending));
  a.replace('second', '');
  a.replace('first', '');
  assert.equal(a.valid(pending), false);
});

test('switch while cart is loading discards old results and resets edit mode and selection', async () => {
  const session = createSession(storage());
  session.replace('first', '');
  const { promise, resolve } = Promise.withResolvers();
  const cart = readFileSync(new URL('../sheep/store/cart.js', import.meta.url), 'utf8');
  const options = new Function(
    'defineStore',
    'privateSession',
    'CartApi',
    cart.replace(/^import .*$/gm, '').replace('export default cart;', 'return cart;'),
  )(
    (_, value) => value,
    () => session,
    { getCartList: () => promise },
  );
  assert.equal(options.persist.enabled, false);
  const store = Object.assign(options.state(), options.actions);
  Object.assign(store, { list: [1], newList: [1], editMode: true, selectedIds: [1] });
  const pending = store.getList();
  session.replace('second', '');
  store.emptyList();
  resolve({ code: 0, data: { validList: [{ id: 1 }], invalidList: [] } });
  await pending;
  for (const [key, value] of Object.entries(options.state())) assert.deepEqual(store[key], value);
});

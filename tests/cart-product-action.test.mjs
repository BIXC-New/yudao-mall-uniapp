import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSession } from '../sheep/helper/private-session.mjs';

const source = readFileSync(new URL('../sheep/store/cart.js', import.meta.url), 'utf8');
const cartOptions = new Function(
  'defineStore',
  'privateSession',
  'CartApi',
  source.replace(/^import .*$/gm, '').replace('export default cart;', 'return cart;'),
);

function fixture(api) {
  const data = new Map();
  const session = createSession({
    getStorageSync: (key) => data.get(key),
    setStorageSync: (key, value) => data.set(key, value),
    removeStorageSync: (key) => data.delete(key),
  });
  session.activate(1);
  session.replace('fixture-member', '');
  const options = cartOptions(
    (_, value) => value,
    () => session,
    api,
  );
  const cart = Object.assign(options.state(), options.actions);
  cart.containsProduct = options.getters.containsProduct(cart);
  return { cart, session };
}

const line = (id, spuId, skuId, count = 1) => ({
  id,
  spu: { id: spuId },
  sku: { id: skuId, price: 100 },
  count,
  selected: false,
});
const listed = (...validList) => ({ code: 0, data: { validList, invalidList: [] } });

test('an unchecked cart line matches its product and its variant, not another variant or cart ID', async () => {
  const { cart } = fixture({ getCartList: () => listed(line(91, 17, 23), line(92, 19, 24, 0)) });
  await cart.getList();
  assert.deepEqual(cart.selectedIds, []);
  assert.ok(cart.containsProduct('17'));
  assert.ok(cart.containsProduct(17, '23'));
  assert.equal(cart.containsProduct(17, 24), false);
  assert.equal(cart.containsProduct(91), false);
  assert.equal(cart.containsProduct(19), false);
  assert.equal(cart.containsProduct(undefined), false);
});

test('a confirmed add survives a list read failure, but a rejected add never changes the action', async () => {
  let next = Promise.resolve({ code: 403 });
  const { cart } = fixture({
    addCart: () => next,
    getCartList: () => Promise.reject(new Error('offline')),
  });
  const selection = { id: 23, goods_num: 1 };
  assert.equal(await cart.add(selection, 17), false);
  assert.equal(cart.containsProduct(17), false);
  next = Promise.resolve({ code: 0, data: 91 });
  assert.equal(await cart.add(selection, 17), true);
  assert.ok(cart.containsProduct(17));
  assert.ok(cart.containsProduct(17, 23));
  assert.equal(cart.containsProduct(17, 24), false);
  assert.deepEqual(cart.list, []);
});

test('removal clears the cart action immediately, even when the following read fails', async () => {
  let fail = false;
  const { cart } = fixture({
    addCart: () => ({ code: 0, data: 93 }),
    deleteCart: () => ({ code: 0 }),
    getCartList: () =>
      fail ? Promise.reject(new Error('offline')) : listed(line(91, 17, 23), line(92, 17, 24)),
  });
  await cart.getList();
  fail = true;
  await cart.add({ id: 29, goods_num: 1 }, 17);
  await assert.rejects(cart.delete(['91', 93]));
  assert.equal(cart.containsProduct(17, 23), false);
  assert.equal(cart.containsProduct(17, 29), false);
  assert.ok(cart.containsProduct(17, 24));
});

test('a slow read from before adding or removing cannot undo the newer list', async () => {
  const delayed = Promise.withResolvers();
  let result = delayed.promise;
  const { cart } = fixture({ getCartList: () => result, addCart: () => ({ code: 0, data: 91 }) });
  const first = cart.getList();
  result = listed(line(91, 17, 23));
  await cart.add({ id: 23, goods_num: 1 }, 17);
  delayed.resolve(listed());
  await first;
  assert.ok(cart.containsProduct(17, 23));
  result = listed();
  await cart.getList();
  assert.equal(cart.containsProduct(17), false);
});

test('logout or a tenant/account switch never carries a confirmed or late add to the new session', async () => {
  const pending = Promise.withResolvers();
  let result = { code: 0, data: 91 };
  const { cart, session } = fixture({
    addCart: () => result,
    getCartList: () => listed(line(91, 17, 23)),
  });
  await cart.add({ id: 23, goods_num: 1 }, 17);
  assert.ok(cart.containsProduct(17));
  result = pending.promise;
  const add = cart.add({ id: 24, goods_num: 1 }, 17);
  session.replace('', '');
  cart.emptyList();
  session.activate(2);
  session.replace('other-fixture-member', '');
  pending.resolve({ code: 0, data: 92 });
  assert.equal(await add, false);
  assert.equal(cart.containsProduct(17), false);
});

test('cart displays the service subtotal, never a front-end unit-price product or an old reply', async () => {
  const selected = { ...line(91, 17, 23), count: 2, selected: true };
  let reply = {
    code: 0,
    data: { validList: [selected], invalidList: [], selectedTotalPrice: 1234 },
  };
  const { cart } = fixture({ getCartList: () => reply });
  await cart.getList();
  assert.equal(cart.totalPriceSelected, 1234);
  reply = { code: 0, data: { validList: [selected], invalidList: [] } };
  await cart.getList();
  assert.equal(cart.totalPriceSelected, null);
  reply = {
    code: 0,
    data: { validList: [selected], invalidList: [], selectedTotalPrice: '9223372036854775807' },
  };
  await cart.getList();
  assert.equal(cart.totalPriceSelected, '9223372036854775807');
});

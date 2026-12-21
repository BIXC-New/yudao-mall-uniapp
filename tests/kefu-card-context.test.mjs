import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cardFromRoute,
  cardMessage,
  cardPreview,
  cardReference,
  createCardComposer,
} from '../pages/chat/util/card-context.mjs';

const types = { PRODUCT: 10, ORDER: 11 };
const product = cardReference('goods', '23');
const order = cardReference('order', '41');
const productResponse = { code: 0, data: [{ id: 23, name: '商品甲', picUrl: '', price: 0 }] };
const orderData = {
  id: 41,
  no: 'D001',
  receiverName: '仅供测试',
  receiverMobile: '不得发送',
  remark: '不得发送',
  items: [{ id: 61, spuName: '商品乙', picUrl: '/demo.png' }],
};
const deferred = () => {
  let resolve;
  const promise = new Promise((cb) => {
    resolve = cb;
  });
  return { promise, resolve };
};

test('product toolbar, legacy link and aftersale resolve the exact source id', () => {
  assert.deepEqual(cardFromRoute({ spuId: 23 }), product);
  assert.deepEqual(cardFromRoute({ id: '23' }), product);
  assert.deepEqual(cardFromRoute({ orderId: '41', itemId: '61' }), order);
  for (const query of [
    {},
    { orderId: null },
    { id: 'undefined' },
    { spuId: [23] },
    { spuId: '9223372036854775808' },
    { orderId: '-7' },
    { id: 1, orderId: 2 },
  ]) {
    assert.equal(cardFromRoute(query), null);
  }
  assert.equal(cardFromRoute({ orderId: '9223372036854775807' }).id, '9223372036854775807');
});

test('preview is a small projection and never selects a different product or order', () => {
  assert.deepEqual(cardPreview(product, productResponse.data), {
    ...product,
    title: '商品甲',
    image: '',
    price: 0,
  });
  assert.deepEqual(cardPreview(order, orderData), {
    ...order,
    title: '商品乙',
    image: '/demo.png',
    no: 'D001',
  });
  assert.equal(cardPreview(product, [{ id: 24, name: 'wrong' }]), null);
  assert.equal(cardPreview(order, { ...orderData, id: 42 }), null);
  assert.equal(cardPreview(order, null), null);
});

test('native product/order messages send IDs only, even for a full manual-picker row', () => {
  assert.deepEqual(cardMessage({ ...product, rowId: 999, spuName: 'ignore' }, types), {
    contentType: 10,
    content: '{"spuId":"23"}',
  });
  assert.deepEqual(cardMessage({ ...orderData, ...order }, types), {
    contentType: 11,
    content: '{"id":"41"}',
  });
  assert.equal(cardMessage(null, types), null);
});

test('opening a chat reads only, sending locks before the request, success consumes draft', async () => {
  const state = {};
  const calls = [];
  const receipt = deferred();
  const composer = createCardComposer(state, {
    valid: () => true,
    types,
    fetch: async () => productResponse,
    send: (msg) => {
      calls.push(msg);
      return receipt.promise;
    },
  });
  await composer.load(null);
  await composer.load(product);
  assert.equal(calls.length, 0);
  const first = composer.submit(state.card);
  assert.equal(await composer.submit(state.card), false);
  assert.equal(calls.length, 1);
  receipt.resolve({ code: 0, data: 88 });
  assert.equal(await first, true);
  assert.equal(state.card, null);
  assert.equal(await composer.submit(state.card), false);
  assert.equal(calls.length, 1);
});

test('denied send retains the draft; changing identity or unloading discards late previews', async () => {
  let valid = true;
  const state = {};
  const wait = deferred();
  const composer = createCardComposer(state, {
    valid: () => valid,
    types,
    fetch: async () => wait.promise,
    send: async () => ({ code: 403 }),
  });
  const reading = composer.load(order);
  composer.clear();
  wait.resolve({ code: 0, data: orderData });
  await reading;
  assert.equal(state.card, null);
  await composer.load(order);
  assert.equal(await composer.submit(state.card), false);
  assert.equal(state.card.id, '41');
  valid = false;
  assert.equal(await composer.submit(state.card), false);
  await composer.load(order);
  assert.equal(state.card, null);
});

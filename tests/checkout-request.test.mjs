import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkoutUuid, createCheckoutRequests } from '../sheep/helper/checkout-request.mjs';

const order = {
  items: [
    { skuId: 3, count: 2, cartId: 76 },
    { skuId: 1, count: 1 },
  ],
  deliveryType: 1,
  addressId: 5,
};

test('unknown outcome retries across reopen with one server result; verified success clears only its key', async () => {
  const storage = new Map();
  const make = () =>
    createCheckoutRequests({ read: storage.get.bind(storage), write: storage.set.bind(storage) });
  const orders = new Map();
  function submit(request, lostResponse = false) {
    if (!orders.has(request.id)) {
      orders.set(request.id, { id: orders.size + 1 });
    }
    if (lostResponse) {
      throw Error('synthetic timeout after write');
    }
    return orders.get(request.id);
  }
  const a = make().claim('tenant:member', order, true);
  assert.throws(() => submit(a, true));
  const b = make().claim('tenant:member', order, true);
  assert.equal(b.id, a.id);
  assert.equal(submit(b).id, 1);
  assert.equal(orders.size, 1);
  b.complete();
  assert.notEqual(make().claim('tenant:member', order, true).id, a.id);
});

test('a changed checkout rotates its key without discarding an ambiguous original', () => {
  const make = createCheckoutRequests({ read: () => null, write: () => {} });
  const a = make.claim('tenant:member', order, true);
  assert.notEqual(make.claim('tenant:member', { ...order, couponId: 7 }, true).id, a.id);
  assert.notEqual(
    make.claim('tenant:member', { ...order, items: [...order.items].reverse() }, true).id,
    a.id,
  );
  assert.notEqual(make.claim('other:member', order, true).id, a.id);
  assert.equal(make.claim('tenant:member', order, true).id, a.id);
});

test('remark and pickup contacts never reach durable storage; same process retains the retry key', () => {
  const make = createCheckoutRequests({ read: assert.fail, write: assert.fail });
  const a = { ...order, remark: 'synthetic private note' };
  const b = { ...order, deliveryType: 2, receiverMobile: '13000000000' };
  assert.equal(make.claim('scope', a, true).id, make.claim('scope', a, true).id);
  assert.notEqual(make.claim('scope', a, true).id, make.claim('scope', b, true).id);
});

test('UUID v4 format holds when runtime has no native crypto', () => {
  assert.match(
    checkoutUuid({}),
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
  );
});

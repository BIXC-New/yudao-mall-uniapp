import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildSettlementQuery } from '../sheep/api/trade/settlement-query.mjs';

test('normal cart quote omits missing activity IDs and keeps false point selection', () => {
  const query = new URLSearchParams(
    buildSettlementQuery({
      items: [
        { skuId: 19, count: 2, cartId: 122, categoryId: 4 },
        { skuId: 33, count: 1, cartId: 123, categoryId: 4 },
      ],
      bargainRecordId: undefined,
      combinationActivityId: undefined,
      seckillActivityId: null,
      pointActivityId: undefined,
      pickUpStoreId: 0,
      pointStatus: false,
    }),
  );
  assert.deepEqual(Object.fromEntries(query), {
    pointStatus: 'false',
    'items[0].skuId': '19',
    'items[0].count': '2',
    'items[0].cartId': '122',
    'items[1].skuId': '33',
    'items[1].count': '1',
    'items[1].cartId': '123',
  });
});

test('cart ID alone and direct-buy SKU/count both bind without placeholders', () => {
  assert.deepEqual(
    Object.fromEntries(
      new URLSearchParams(
        buildSettlementQuery({
          items: [{ cartId: 91 }, { skuId: 59, count: 3, cartId: null }],
        }),
      ),
    ),
    {
      'items[0].cartId': '91',
      'items[1].skuId': '59',
      'items[1].count': '3',
    },
  );
});

test('a real bargain record and checkout options survive as scalar query fields', () => {
  const query = new URLSearchParams(
    buildSettlementQuery({
      items: [{ skuId: '42', count: 1 }],
      bargainRecordId: '298',
      deliveryType: 2,
      pickUpStoreId: 18,
      couponId: 6,
      receiverName: '张三 & A+B=#',
      receiverMobile: '13800000000',
      pointStatus: true,
    }),
  );
  assert.equal(query.get('bargainRecordId'), '298');
  assert.equal(query.get('deliveryType'), '2');
  assert.equal(query.get('pickUpStoreId'), '18');
  assert.equal(query.get('couponId'), '6');
  assert.equal(query.get('receiverName'), '张三 & A+B=#');
  assert.equal(query.get('receiverMobile'), '13800000000');
  assert.equal(query.get('pointStatus'), 'true');
  assert.deepEqual(query.getAll('items[0].skuId'), ['42']);
});

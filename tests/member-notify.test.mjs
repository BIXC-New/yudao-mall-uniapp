import test from 'node:test';
import assert from 'node:assert/strict';
import { destination, mergeNotifications } from '../sheep/helper/member-notify.mjs';

test('only permitted trade notifications deep-link to a matching positive ID', () => {
  assert.deepEqual(
    destination({
      templateCode: 'trade_lifecycle_order_paid_buyer',
      orderId: '234',
      url: 'https://untrusted.test',
    }),
    { path: '/pages/order/detail', id: '234' },
  );
  assert.deepEqual(
    destination({
      templateCode: 'trade_lifecycle_after_sale_wait_refund_buyer',
      afterSaleId: 345,
      orderId: 234,
    }),
    { path: '/pages/order/aftersale/detail', id: '345' },
  );
  assert.equal(
    destination({ templateCode: 'trade_lifecycle_after_sale_wait_refund_buyer', orderId: 234 }),
    null,
  );
  assert.equal(destination({ templateCode: 'trade_lifecycle_fake', orderId: 234 }), null);
  assert.equal(
    destination({ templateCode: 'trade_lifecycle_order_paid_admin', orderId: 234 }),
    null,
  );
  assert.equal(
    destination({ templateCode: 'trade_lifecycle_order_wait_ship_buyer', orderId: 234 }),
    null,
  );
  assert.equal(
    destination({ templateCode: 'trade_lifecycle_order_paid_buyer', orderId: '234?couponId=1' }),
    null,
  );
  assert.equal(
    destination({ templateCode: 'trade_lifecycle_order_paid_buyer', orderId: -1 }),
    null,
  );
});

test('offset pagination is deduplicated by message ID, accepting only valid IDs', () => {
  assert.deepEqual(
    mergeNotifications(
      [{ id: 1, readStatus: false }],
      [{ id: '1', readStatus: true }, { id: 2 }, { id: 'x' }],
    ),
    [{ id: '1', readStatus: true }, { id: 2 }],
  );
});

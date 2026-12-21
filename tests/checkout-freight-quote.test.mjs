import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { quoteBreakdown } from '../sheep/helper/money.mjs';

const page = readFileSync(new URL('../pages/order/confirm.vue', import.meta.url), 'utf8');
const api = readFileSync(new URL('../sheep/api/trade/order.js', import.meta.url), 'utf8');
const freightError = '部分商品无法配送至该地区或运费配置有误，请更换地址或联系商家';
const quoteFunctions = page.slice(
  page.indexOf('  function needsDeliveryAddress('),
  page.indexOf('  const storefront = '),
);
const feeComputed = page.slice(
  page.indexOf('  const deliveryFee = computed('),
  page.indexOf('  // ========== 积分 ==========', page.indexOf('  const deliveryFee = computed(')),
);

function checkout() {
  const requests = [];
  const state = {
    orderPayload: { items: [{ skuId: 42, count: 1 }] },
    orderInfo: { price: { deliveryPrice: 0 } },
    quoteError: '',
    quotePrice: { deliveryPrice: 0 },
  };
  const context = {
    state,
    addressState: { value: { deliveryType: 1, addressInfo: { id: 9 }, pickUpInfo: {} } },
    DeliveryTypeEnum: { EXPRESS: { type: 1 }, LOCAL: { type: 3 } },
    disposed: false,
    initialized: true,
    updatingAddress: false,
    settlementRequest: 0,
    quoteBreakdown,
    expired: (code) => code === 1004001006,
    computed: (getter) => ({
      get value() {
        return getter();
      },
    }),
    OrderApi: {
      settlementOrder: (data, options) =>
        new Promise((resolve, reject) => {
          requests.push({ data, options, resolve, reject });
        }),
    },
  };
  const { getOrderInfo, retryQuote, deliveryFee } = vm.runInNewContext(
    feeComputed + quoteFunctions + ';({getOrderInfo, retryQuote, deliveryFee})',
    context,
  );
  return { state, context, requests, getOrderInfo, retryQuote, deliveryFee };
}

function quote(fee, address = { id: 9 }, adjust = {}) {
  return {
    code: 0,
    data: {
      price: {
        totalPrice: 9900,
        deliveryPrice: fee,
        couponPrice: 0,
        payPrice: 9900 + (fee || 0),
        ...adjust,
      },
      items: [{ skuId: 42, count: 1 }],
      address,
    },
  };
}

test('only a successful addressed quote can display a zero or positive shipping fee', async () => {
  const h = checkout();
  h.context.addressState.value.addressInfo = {};
  const pending = h.getOrderInfo();
  assert.equal(h.deliveryFee.value, null);
  h.requests[0].resolve(quote(0, null));
  await pending;
  assert.equal(h.state.quotePrice, null);
  assert.equal(h.deliveryFee.value, null);

  const free = h.getOrderInfo();
  h.requests[1].resolve(quote(0));
  await free;
  assert.ok(h.state.quotePrice);
  assert.equal(h.deliveryFee.value, 0);

  const paid = h.getOrderInfo();
  h.requests[2].resolve(quote(800));
  await paid;
  assert.equal(h.deliveryFee.value, 800);
  assert.match(page, /v-if="deliveryFee !== null"/);
});

test('failed express quote shows one inline message and cannot reuse prior free shipping', async () => {
  const h = checkout();
  const pending = h.getOrderInfo();
  assert.equal(h.requests[0].options.quiet, true);
  h.requests[0].resolve({ code: 1011003001, msg: freightError });
  assert.equal(await pending, 1011003001);
  assert.equal(h.state.quotePrice, null);
  assert.equal(h.deliveryFee.value, null);
  assert.equal(h.state.quoteError, freightError);
  assert.equal((page.match(/class="checkout-quote-alert"/g) || []).length, 1);
  assert.match(page, /function onConfirm\(\)[\s\S]*?!quoteReady\.value/);

  const retry = h.retryQuote();
  h.requests[1].resolve(quote(600));
  await retry;
  assert.equal(h.state.quoteError, '');
  assert.equal(h.deliveryFee.value, 600);
});

test('an older refused quote cannot overwrite the current quote or set an error', async () => {
  const h = checkout();
  const old = h.getOrderInfo();
  const current = h.getOrderInfo();
  h.requests[1].resolve(quote(750));
  await current;
  h.requests[0].resolve({ code: 1011003001, msg: freightError });
  await old;
  assert.ok(h.state.quotePrice);
  assert.equal(h.state.quoteError, '');
  assert.equal(h.deliveryFee.value, 750);
  assert.equal(h.state.loading, false);
});

test('an invalid-amount response and a rejected request both remain unavailable', async () => {
  const h = checkout();
  const badCost = h.getOrderInfo();
  h.requests[0].resolve(quote(null));
  await badCost;
  assert.equal(h.deliveryFee.value, null);
  assert.equal(h.state.quotePrice, null);
  assert.equal(h.state.quoteError, '操作失败，请稍后再试');

  const networkError = h.getOrderInfo();
  h.requests[1].reject(new Error('fixture unavailable'));
  await networkError;
  assert.equal(h.state.quotePrice, null);
  assert.equal(h.state.quoteError, '操作失败，请稍后再试');
});

test('request started by checkout can silence the shared toast without changing other callers', () => {
  const adapterCode = api.slice(
    api.indexOf('  settlementOrder:'),
    api.indexOf('  // 获得商品结算信息'),
  );
  const adapter = vm.runInNewContext('({' + adapterCode + '}).settlementOrder', {
    request: (config) => config,
    buildSettlementQuery: () => 'items%5B0%5D.skuId=42',
  });
  assert.equal(adapter({}).custom.showError, true);
  const quiet = adapter({}, { quiet: true });
  assert.equal(quiet.custom.showError, false);
  assert.equal(quiet.method, 'GET');
  assert.match(quiet.url, /^\/trade\/order\/settlement\?/);
});

test('coupon switch invalidates old price immediately and only newer backend reduction is published', async () => {
  const h = checkout();
  h.state.orderPayload.couponId = 31;
  const old = h.getOrderInfo();
  assert.equal(h.requests[0].data.couponId, 31);
  assert.equal(h.state.quotePrice, null);
  h.state.orderPayload.couponId = 32;
  const current = h.getOrderInfo();
  assert.equal(h.requests[1].data.couponId, 32);
  h.requests[1].resolve(quote(0, { id: 9 }, { couponPrice: 1000, payPrice: 8900 }));
  await current;
  assert.equal(h.state.quotePrice.payPrice, 8900);
  h.requests[0].resolve(quote(0, { id: 9 }, { couponPrice: 500, payPrice: 9400 }));
  await old;
  assert.equal(h.state.quotePrice.payPrice, 8900);
  assert.equal(h.state.quotePrice.couponPrice, 1000);
});

test('different address returned by server cannot enable submit with old shipping or totals', async () => {
  const h = checkout();
  const pending = h.getOrderInfo();
  h.requests[0].resolve(quote(1200, { id: 5 }));
  await pending;
  assert.equal(h.state.quotePrice, null);
  assert.equal(h.context.addressState.value.addressInfo.id, 9);
  assert.equal(h.state.quoteError, '请选择收货地址');
});

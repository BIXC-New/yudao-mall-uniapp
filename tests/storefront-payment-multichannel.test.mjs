import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  paymentPolicy,
  checkoutChoice,
  scopedSubmitAllowed,
  payStorefrontAlipay,
} from '../sheep/helper/storefront-payment.mjs';
import { getPaymentResult } from '../sheep/helper/paymentResult.mjs';

const codes = [
  'wx_pub',
  'alipay_pc',
  'wallet',
  'alipay_app',
  'wx_lite',
  'alipay_wap',
  'wx_native',
  'alipay_wap',
  'mock',
];
const response = (scoped = true, channelCodes = codes) => ({
  code: 0,
  data: { scoped, channelCodes },
});

test('the current terminal intersects only the selected app’s available channels', () => {
  for (const [platform, desktop, expected] of [
    ['WechatMiniProgram', false, ['wx_lite', 'wallet']],
    ['WechatOfficialAccount', false, ['wallet']],
    ['H5', true, ['alipay_pc', 'wallet']],
    ['H5', false, ['alipay_wap', 'wallet']],
    ['App', false, ['alipay_app', 'wallet']],
  ]) {
    assert.deepEqual(paymentPolicy(response(), platform, desktop), {
      scoped: true,
      channelCodes: expected,
    });
  }
  assert.deepEqual(
    paymentPolicy(response(true, ['wallet', 'alipay_wap']), 'H5', true).channelCodes,
    ['wallet'],
  );
  assert.deepEqual(
    paymentPolicy(response(true, ['alipay_app', 'alipay_wap']), 'WechatMiniProgram').channelCodes,
    [],
  );
  assert.deepEqual(paymentPolicy(response(true, ['wallet']), 'H5').channelCodes, ['wallet']);
});

test('legacy routing needs a positive declaration and never accepts an explicit storefront', () => {
  assert.deepEqual(paymentPolicy(response(false, []), 'H5'), { scoped: false, channelCodes: [] });
  assert.equal(paymentPolicy(response(false, []), 'H5', false, true), null);
  for (const failed of [
    undefined,
    { code: 500, data: response().data },
    { code: 0, data: { channelCodes: codes } },
    response('true'),
    response(true, 'wallet'),
  ]) {
    assert.equal(paymentPolicy(failed, 'H5'), null);
  }
});

test('select one per payable order and recalculate the eligible wallet when prices change', () => {
  const policy = paymentPolicy(response(), 'H5', false);
  assert.deepEqual(checkoutChoice(policy, 100, 99, ''), {
    codes: ['alipay_wap', 'wallet'],
    code: '',
    ready: false,
  });
  assert.equal(checkoutChoice(policy, 100, 100, 'wallet').code, 'wallet');
  assert.equal(checkoutChoice(policy, 100, 101, 'wallet').code, 'alipay_wap');
  assert.equal(checkoutChoice(policy, null, 100, 'wallet').code, 'alipay_wap');
  assert.equal(checkoutChoice(paymentPolicy(response(true, ['wallet']), 'H5'), 0, 1).ready, false);
  assert.equal(checkoutChoice(null, null, 100).ready, false);
  assert.equal(checkoutChoice(null, null, 0).ready, true);
  assert.equal(checkoutChoice(policy, 90, 0, 'wallet').code, '');
  assert.equal(checkoutChoice(paymentPolicy(response(false, []), 'H5'), null, 100).code, '');
});

const url = 'https://openapi.alipay.com/gateway.do?method=alipay.trade.page.pay';
const waiting = (displayMode, displayContent) => ({
  code: 0,
  data: { status: 0, displayMode, displayContent },
});

test('scoped Alipay website submission never accepts custom identities, HTML or return destinations', async () => {
  for (const channel of ['alipay_pc', 'alipay_wap']) {
    const sent = [];
    const redirects = [];
    const run = (reply, isCurrent = () => true) =>
      payStorefrontAlipay({
        id: 17,
        channel,
        isCurrent,
        submit: async (data) => {
          sent.push(data);
          return reply;
        },
        openWeb: (link) => redirects.push(link),
        invoke: assert.fail,
      });
    assert.equal(await run(waiting('url', url)), 'redirect');
    const expected = { id: 17, channelCode: channel, displayMode: 'url' };
    assert.deepEqual(sent, [expected]);
    assert.ok(scopedSubmitAllowed(expected));
    for (const extra of [
      { returnUrl: 'https://example.invalid' },
      { channelExtras: {} },
      { weixinCode: 'fixture' },
      { displayMode: 'form' },
    ]) {
      assert.equal(scopedSubmitAllowed({ ...expected, ...extra }), false);
    }
    for (const reply of [
      waiting('form', '<form></form>'),
      waiting('url', 'https://not-alipay.invalid/pay'),
      waiting('url', 'http://openapi.alipay.com/'),
      waiting('url', 'https://openapi.alipay.com/wrong-route'),
      { code: 403 },
      { code: 0, data: { status: 77 } },
    ]) {
      assert.equal(await run(reply), 'fail');
    }
    let current = true;
    assert.equal(
      await run(waiting('url', url), () => {
        const previous = current;
        current = false;
        return previous;
      }),
      'fail',
    );
    assert.deepEqual(redirects, [url]);
    for (const status of [10, 20, 30]) {
      assert.equal(await run({ code: 0, data: { status } }), 'pending');
    }
    assert.deepEqual(redirects, [url]);
  }
});

test('native Alipay uses its SDK once, and confirmation only comes from the server order query', async () => {
  const calls = [];
  const submit = async (payload) => {
    calls.push(payload);
    return waiting('app', 'app_id=test&sign=fake');
  };
  const params = {
    id: 19,
    channel: 'alipay_app',
    isCurrent: () => true,
    submit,
    openWeb: assert.fail,
  };
  const sdk = [];
  assert.equal(
    await payStorefrontAlipay({
      ...params,
      invoke: (request) => {
        sdk.push(request);
        request.success();
      },
    }),
    'pending',
  );
  assert.deepEqual(calls, [{ id: 19, channelCode: 'alipay_app' }]);
  assert.ok(scopedSubmitAllowed(calls[0]));
  assert.equal(sdk[0].provider, 'alipay');
  assert.equal(sdk[0].orderInfo, 'app_id=test&sign=fake');
  assert.equal(
    await payStorefrontAlipay({
      ...params,
      invoke: (request) => request.fail({ errMsg: 'requestPayment:cancel' }),
    }),
    'cancel',
  );
  assert.equal(
    await payStorefrontAlipay({
      ...params,
      submit: () => waiting('url', url),
      invoke: assert.fail,
    }),
    'fail',
  );
  assert.equal(getPaymentResult({ code: 0, data: { status: 0 } }), 'waiting');
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { payStorefrontWeixin } from '../sheep/helper/storefront-wx-pay.mjs';
import {
  storefrontPaymentChannels,
  registeredRequestAllowed,
} from '../sheep/helper/storefront-contract.mjs';
import { getPaymentResult } from '../sheep/helper/paymentResult.mjs';

const platform = 'WechatMiniProgram';
const appId = 'wx-fixture';
const config = {
  appId,
  timeStamp: '1780000000',
  nonceStr: 'n',
  packageValue: 'prepay_id=p',
  signType: 'RSA',
  paySign: 'sig',
};
const signed = (value = config) => ({
  code: 0,
  data: { status: 0, displayMode: 'app', displayContent: JSON.stringify(value) },
});
const channelResponse = {
  code: 0,
  data: { scoped: true, channelCodes: ['wx_lite', 'wx_lite', 'wallet', 'mock', 'wx_pub'] },
};

test('only a registered WeChat mini program can offer its scoped WeChat method', () => {
  assert.deepEqual(storefrontPaymentChannels(channelResponse, 'goods', platform), [
    'wx_lite',
    'wallet',
  ]);
  for (const other of ['App', 'H5', 'WechatOfficialAccount', undefined]) {
    assert.deepEqual(storefrontPaymentChannels(channelResponse, 'goods', other), ['wallet']);
  }
  assert.deepEqual(storefrontPaymentChannels(channelResponse, 'recharge', platform), []);
  assert.deepEqual(
    storefrontPaymentChannels({ code: 403, data: channelResponse.data }, 'goods', platform),
    [],
  );
  assert.deepEqual(
    storefrontPaymentChannels(
      { code: 0, data: { scoped: true, channelCodes: ['wx_lite'] } },
      'goods',
      platform,
    ),
    ['wx_lite'],
  );
});

test('registered payments refuse recharge creation, extra payment identities and unsupported routes', () => {
  const submit = '/pay/order/submit';
  const payload = { id: '63', channelCode: 'wx_lite', weixinCode: 'fresh' };
  assert.ok(registeredRequestAllowed(submit, payload));
  for (const rejected of [
    { weixinCode: ' ' },
    { channelExtras: { openid: 'stale' } },
    { openid: 'other' },
    { returnUrl: 'https://example.invalid' },
    { channelCode: 'wx_app' },
    { channelCode: 'wallet' },
  ]) {
    assert.equal(registeredRequestAllowed(submit, { ...payload, ...rejected }), false);
  }
  assert.ok(registeredRequestAllowed(submit, { id: '63', channelCode: 'wallet' }));
  assert.equal(registeredRequestAllowed('/pay/wallet-recharge/create', {}), false);
  assert.ok(registeredRequestAllowed('/pay/wallet-recharge/page'));
});

function fixture(overrides = {}) {
  const called = { login: 0, submit: [], invoke: [] };
  const run = (extra = {}) =>
    payStorefrontWeixin({
      id: '63',
      appId,
      isCurrent: () => true,
      login: async () => ({ code: 'fresh' + ++called.login }),
      submit: async (payload) => {
        called.submit.push(payload);
        return signed();
      },
      invoke: (params) => {
        called.invoke.push(params);
        params.success();
      },
      ...overrides,
      ...extra,
    });
  return { called, run };
}

test('each payment uses a fresh code; the native success callback never confirms receipt', async () => {
  const { run, called } = fixture();
  assert.equal(await run(), 'pending');
  assert.equal(await run(), 'pending');
  assert.deepEqual(
    called.submit,
    ['fresh1', 'fresh2'].map((weixinCode) => ({ id: '63', channelCode: 'wx_lite', weixinCode })),
  );
  const { success, fail, ...native } = called.invoke[0];
  assert.deepEqual(native, {
    provider: 'wxpay',
    timeStamp: '1780000000',
    nonceStr: 'n',
    package: 'prepay_id=p',
    signType: 'RSA',
    paySign: 'sig',
  });
  assert.equal(getPaymentResult({ code: 0, data: { status: 0 } }), 'waiting');
  assert.equal(getPaymentResult({ code: 0, data: { status: 10 } }), 'success');
});

test('cancel, malformed payloads, account switches and login errors do not retry or use another provider', async () => {
  const { run, called } = fixture();
  assert.equal(
    await run({ invoke: ({ fail }) => fail({ errMsg: 'requestPayment:fail cancel' }) }),
    'cancel',
  );
  assert.equal(called.submit.length, 1);
  let current = true;
  assert.equal(
    await run({
      isCurrent: () => current,
      login: () => {
        current = false;
        return { code: 'fresh' };
      },
    }),
    'fail',
  );
  assert.equal(await run({ login: async () => ({ code: '' }) }), 'fail');
  assert.equal(
    await run({
      login: async () => {
        throw new Error('offline');
      },
    }),
    'fail',
  );
  assert.equal(called.submit.length, 1);
  current = true;
  assert.equal(
    await run({
      isCurrent: () => current,
      submit: () => {
        current = false;
        return signed();
      },
    }),
    'fail',
  );
  for (const response of [
    null,
    { code: 401 },
    { code: 0, data: { displayMode: 'url' } },
    signed({ ...config, appId: 'another-mini' }),
    signed({ ...config, packageValue: 'invalid' }),
    signed({ ...config, signType: 'MD5' }),
    signed({ ...config, signType: 'HMAC-SHA256' }),
    signed({ ...config, paySign: '' }),
    { code: 0, data: { status: 0, displayMode: 'app', displayContent: '{' } },
  ]) {
    assert.equal(await run({ submit: () => response }), 'fail');
  }
  assert.equal(called.invoke.length, 0);
});

test('a resolved order returned by submit goes directly to server reconciliation', async () => {
  for (const status of [10, 20, 30]) {
    const { run, called } = fixture({
      submit: () => ({ code: 0, data: { ...signed().data, status } }),
    });
    assert.equal(await run(), 'pending');
    assert.equal(called.invoke.length, 0);
  }
});

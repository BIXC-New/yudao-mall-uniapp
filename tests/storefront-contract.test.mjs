import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeDecoration,
  pageKeyValid,
  storefrontValid,
  storefrontScope,
  registeredRequestAllowed,
  storefrontShareUrl,
} from '../sheep/helper/storefront-contract.mjs';

test('registered storefront replies bind a specific application and positive tenant', () => {
  assert.ok(storefrontValid({ appKey: 'shop-a', tenantId: '41', decoration: null }));
  assert.ok(storefrontValid({ appKey: 'shop-b', tenantId: 41, decoration: { property: {} } }));
  for (const invalid of [
    null,
    { tenantId: 41 },
    { tenantId: 0, appKey: 'shop-a' },
    { tenantId: 41, appKey: 'store/invalid' },
  ]) {
    assert.equal(storefrontValid(invalid), false);
  }
  assert.ok(pageKeyValid('winter-collection'));
  assert.equal(pageKeyValid(''), false);
});

test('scope differs across channel, tenant, release environment and language', () => {
  const base = storefrontScope(41, 'shop-a', 'trial', 'zh-CN', null);
  assert.notEqual(base, storefrontScope(41, 'shop-b', 'trial', 'zh-CN', null));
  assert.notEqual(base, storefrontScope(42, 'shop-a', 'trial', 'zh-CN', null));
  assert.notEqual(base, storefrontScope(41, 'shop-a', 'release', 'zh-CN', null));
  assert.notEqual(base, storefrontScope(41, 'shop-a', 'trial', 'en', null));
});

test('no old template, social or unconfirmed payment route is usable by a registered storefront', () => {
  for (const url of [
    '/promotion/diy-template/used',
    '/promotion/diy-page/get',
    '/member/social-user/get',
    '/member/auth/weixin-mini-app-login',
    '/member/auth/create-weixin-jsapi-signature',
    '/member/auth/social-login',
  ]) {
    assert.equal(registeredRequestAllowed(url), false, url);
  }
  assert.ok(registeredRequestAllowed('/promotion/mall-storefront/page'));
  assert.ok(registeredRequestAllowed('/member/auth/sms-login'));
  assert.ok(registeredRequestAllowed('/member/auth/login'));
  assert.ok(registeredRequestAllowed('/pay/order/submit', { id: 63, channelCode: 'wallet' }));
  assert.equal(registeredRequestAllowed('/pay/order/submit', { channelCode: 'wx_lite' }), false);
});

test('new JsonNode payload and legacy serialized decoration normalize consistently', () => {
  const object = {
    property: { tabBar: { theme: 'blackGold' } },
    home: { components: [] },
    user: {},
  };
  const encoded = Object.fromEntries(
    Object.entries(object).map(([key, value]) => [key, JSON.stringify(value)]),
  );
  assert.deepEqual(normalizeDecoration(object), normalizeDecoration(encoded));
  assert.equal(normalizeDecoration('invalid'), null);
});

test('public share URLs retain the current app key and do not reuse stale target parameters', () => {
  assert.equal(
    storefrontShareUrl(
      'https://example.invalid/shop?campaign=winter&appKey=old&spm=old',
      'spm=fixture',
      'shop-b',
    ),
    'https://example.invalid/shop?campaign=winter&appKey=shop-b&spm=fixture',
  );
  assert.equal(storefrontShareUrl('', 'spm=fixture', 'shop-b'), '');
});

test('registered checkout only offers supported channels from the current order response', async () => {
  const { storefrontPaymentChannels } = await import('../sheep/helper/storefront-contract.mjs');
  assert.deepEqual(
    storefrontPaymentChannels(
      { code: 0, data: { scoped: true, channelCodes: ['wx_lite', 'wallet', 'wallet', 'mock'] } },
      'goods',
    ),
    ['wallet'],
  );
  for (const response of [
    null,
    { code: 403, data: { scoped: true, channelCodes: ['wallet'] } },
    { code: 0, data: { scoped: true, channelCodes: ['wx_lite'] } },
    { code: 0, data: ['wallet'] },
    { code: 0, data: { scoped: true, channelCodes: 'wallet' } },
    { code: 0, data: { scoped: true, channelCodes: [] } },
  ]) {
    assert.deepEqual(storefrontPaymentChannels(response, 'goods'), []);
  }
  assert.deepEqual(
    storefrontPaymentChannels(
      { code: 0, data: { scoped: true, channelCodes: ['wallet'] } },
      'recharge',
    ),
    [],
  );
});

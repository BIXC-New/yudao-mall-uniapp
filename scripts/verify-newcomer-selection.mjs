import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = await import(process.env.MX_PLAYWRIGHT_MODULE || 'playwright');
const source = fileURLToPath(new URL('..', import.meta.url));
const dist = path.join(source, 'web/dist');
const origin = 'https://shop.test';
const home = '/pages/index/index';
const pageKey = 'first-order';
const storefront = 'fixture-shop';
const quotePath = '/trade/order/settlement';
const eligibilityPath = '/trade/order/newcomer-eligibility';
const campaign = {
  id: 17,
  name: '新人测试活动',
  landingPageKey: pageKey,
  fixedPrice: 100,
  products: [
    { skuId: 201, spuId: 101, name: '旅行收纳包', price: 100, originalPrice: 4900, stock: 5 },
    { skuId: 202, spuId: 102, name: '陶瓷随行杯', price: 100, originalPrice: 3900, stock: 5 },
  ],
};
const block = (mode) => ({
  id: 'PromotionDiscountActivity',
  property: { mode, previewCount: 2, style: { marginLeft: 16, marginRight: 16 } },
});
const theme = JSON.parse(
  readFileSync(path.join(source, 'static/theme/black-gold-demo.json'), 'utf8').replace(/^\uFEFF/, ''),
);
theme.home = { page: {}, components: [block('strip')] };
theme.property.tabBar.themeConfig = {
  preset: 'porcelainWhite',
  mode: 'light',
  primaryColor: '#77445E',
  followTheme: true,
};
assert.ok(existsSync(path.join(dist, 'index.html')), '先执行 npm --prefix web run build');

const browser = await chromium.launch({
  executablePath: process.env.MX_CHROMIUM_EXECUTABLE_PATH,
  headless: true,
});
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  locale: 'zh-CN',
  hasTouch: true,
});
const p = await ctx.newPage();
p.setDefaultTimeout(12000);
const calls = [];
const errors = [];
p.on('pageerror', (error) => errors.push(error.message));
let active = campaign;
let eligibility = 'paid';
let releaseHeldResponse;
let hold;
const noCheckout = () => assert.equal(calls.filter((entry) => entry.endpoint === quotePath).length, 0);
await ctx.route('**/*', async (route) => {
  const req = route.request();
  const u = new URL(req.url());
  if (u.origin !== origin) {
    return route.abort();
  }
  if (!u.pathname.startsWith('/app-api/')) {
    const file = path.join(dist, decodeURIComponent(u.pathname));
    const asset = existsSync(file) && statSync(file).isFile() ? file : path.join(dist, 'index.html');
    return route.fulfill({ path: asset });
  }

  const endpoint = u.pathname.slice('/app-api'.length);
  const params = Object.fromEntries(u.searchParams);
  const header = req.headers()['x-mall-app'];
  const authenticated = Boolean(req.headers().authorization);
  calls.push({ endpoint, method: req.method(), params, header, authenticated });
  let code = 0;
  let data = null;
  if (endpoint === '/promotion/mall-storefront/bootstrap') {
    data = { tenantId: 1, appKey: storefront, decoration: theme };
  } else if (endpoint === '/promotion/mall-storefront/page') {
    data = { name: '新人活动', property: { page: {}, components: [block('list')] } };
  } else if (endpoint.endsWith('/newcomer-home') || endpoint.endsWith('/newcomer-page')) {
    data = active && (!params.activityId || active.id === Number(params.activityId)) ? active : null;
  } else if (endpoint === eligibilityPath) {
    if (hold) {
      await hold;
    }
    assert.equal(req.method(), 'GET');
    assert.equal(header, storefront);
    assert.equal(authenticated, true);
    if (eligibility === 'paid' || eligibility === 'pending') {
      code = 1011003009;
    } else if (!active || active.id !== Number(params.activityId)) {
      code = 1013001006;
    } else {
      data = true;
    }
  } else if (endpoint === quotePath) {
    assert.equal(eligibility, 'eligible');
    data = {
      type: 5,
      items: [{ skuId: 202, spuName: '陶瓷随行杯', count: 1, price: 3900, deliveryTypes: [1] }],
      price: { totalPrice: 3900, couponPrice: 3800, discountPrice: 0, deliveryPrice: 600, payPrice: 700 },
      address: { id: 5 },
      coupons: [],
    };
  } else if (endpoint.endsWith('/trade/order/create')) {
    throw new Error('资格预检测试不创建订单');
  } else if (endpoint.endsWith('/payment-channels')) {
    data = { scoped: true, channelCodes: [] };
  } else if (endpoint.endsWith('/auth/sms-login')) {
    data = { accessToken: 'fixture-member-only', refreshToken: 'fixture-value', userId: 901 };
  } else if (endpoint.endsWith('/member/user/age-status')) {
    data = { status: 'VERIFIED', minimumAge: 18 };
  } else if (endpoint.endsWith('/member/user/get')) {
    data = { id: 901, nickname: 'Demo', mobile: '13800000000' };
  } else if (endpoint.endsWith('/member/address/get-default')) {
    data = { id: 5, name: 'Demo', detailAddress: 'Demo', mobile: '13800000000', areaName: '测试区' };
  } else if (endpoint.endsWith('/member/auth/wechat-profile-pending')) {
    data = false;
  } else if (endpoint.endsWith('/mall-language')) {
    data = 'zh-CN';
  } else if (endpoint.endsWith('/product/spu/page')) {
    data = { list: [], total: 0 };
  } else if (endpoint.endsWith('/trade/cart/list')) {
    data = { validList: [], invalidList: [] };
  } else if (endpoint.endsWith('/pay/wallet/get')) {
    data = { balance: 0 };
  } else if (/\/(get-count|get-unused-count)$/.test(endpoint)) {
    data = 0;
  }
  return route.fulfill({ json: { code, data, msg: '' } });
});

const dialog = p.locator('.themed-dialog');
const choices = p.locator('.offer-buy');
try {
  await p.goto(origin + home + '?appKey=' + storefront);
  await p.locator('.campaign-entry').tap();
  await choices.first().waitFor();
  const landing = p.url();
  await choices.nth(1).tap();
  await p.locator('.login-wrap input:visible').first().waitFor();
  await p.locator('.auth-close:visible').first().tap();
  await p.waitForTimeout(420);
  assert.equal(calls.filter((entry) => entry.endpoint === eligibilityPath).length, 0);
  noCheckout();

  await choices.nth(1).tap();
  const inputs = p.locator('.login-wrap input:visible');
  await inputs.nth(0).fill('13800000000');
  await inputs.nth(1).fill('1111');
  await p.locator('.agreement-option uni-radio:visible').first().tap();
  await p.locator('.login-btn-start:visible').tap();
  await dialog.waitFor();
  assert.match(await dialog.innerText(), /新人资格已使用/);
  assert.equal(await dialog.count(), 1);
  assert.equal(await dialog.locator('.themed-dialog__cancel').count(), 0);
  assert.equal(p.url(), landing);
  noCheckout();
  assert.deepEqual(calls.filter((entry) => entry.endpoint === eligibilityPath).map((entry) => entry.params),
    [{ activityId: '17', skuId: '202' }]);
  await dialog.locator('.themed-dialog__confirm').tap();

  eligibility = 'pending';
  await choices.first().tap();
  await dialog.waitFor();
  assert.equal(p.url(), landing);
  noCheckout();
  await dialog.locator('.themed-dialog__confirm').tap();

  eligibility = 'eligible';
  hold = new Promise((release) => { releaseHeldResponse = release; });
  const seen = p.waitForRequest((req) => new URL(req.url()).pathname.endsWith(eligibilityPath));
  await choices.first().tap();
  await seen;
  await p.waitForFunction(() => document.querySelector('.offer-buy')?.getAttribute('aria-disabled') === 'true');
  const inFlightCount = calls.filter((entry) => entry.endpoint === eligibilityPath).length;
  await choices.first().evaluate((element) => element.click());
  await p.waitForTimeout(110);
  assert.equal(calls.filter((entry) => entry.endpoint === eligibilityPath).length, inFlightCount);
  await p.evaluate(() => history.back());
  await p.waitForURL((u) => u.pathname === home);
  releaseHeldResponse();
  hold = null;
  await p.waitForTimeout(260);
  noCheckout();
  assert.equal(await dialog.count(), 0);

  await p.locator('.campaign-entry').tap();
  await choices.first().waitFor();
  active = null;
  await choices.first().tap();
  await dialog.waitFor();
  assert.match(await dialog.innerText(), /活动或商品已变更/);
  await dialog.locator('.themed-dialog__confirm').tap();
  noCheckout();
  await p.locator('.shop-state__title').filter({ hasText: /活动已结束/ }).waitFor();

  active = { ...campaign, id: 18 };
  await p.goto(origin + home + '?appKey=' + storefront);
  await p.locator('.campaign-entry').tap();
  await choices.nth(1).tap();
  await p.waitForURL((u) => u.pathname === '/pages/order/confirm');
  await p.getByText('陶瓷随行杯').first().waitFor();
  const quote = calls.find((entry) => entry.endpoint === quotePath);
  assert.equal(quote.params.newcomerActivityId, '18');
  assert.equal(quote.params['items[0].skuId'], '202');
  assert.equal(quote.params['items[0].count'], '1');
  assert.equal(calls.filter((entry) => entry.endpoint.endsWith('/trade/order/create')).length, 0);
  assert.deepEqual(errors, []);
  console.log('PASS 390px H5: guest, login resume, denied modal, pending, left-page reply, changed offer, eligible');
} catch (error) {
  console.error(p.url(), calls.slice(-16), (await p.locator('body').innerText()).slice(-900));
  throw error;
} finally {
  await browser.close();
}

import assert from 'node:assert/strict';
import path from 'node:path';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
const { chromium } = await import(process.env.MX_PLAYWRIGHT_MODULE || 'playwright');
const src = fileURLToPath(new URL('..', import.meta.url));
const root = process.env.MX_QA_DIST || path.join(src, 'web/dist');
const nativeNavigation = process.env.MX_QA_MOBILE_H5 === '1';
const out = process.env.MX_QA_OUTPUT || mkdtempSync(path.join(tmpdir(), 'mx-newcomer-qa-'));
mkdirSync(out, { recursive: true });
if (!existsSync(path.join(root, 'index.html'))) {
  throw new Error('请先执行 npm --prefix web run build。');
}
const origin = 'https://shop.test';
const theme = JSON.parse(
  readFileSync(path.join(src, 'static/theme/black-gold-demo.json'), 'utf8').replace(/^\uFEFF/, ''),
);
const item = (skuId, spuId, name, stock) => ({
  skuId,
  spuId,
  name,
  stock,
  price: 100,
  originalPrice: 4900,
  picUrl: origin + '/photo/' + skuId + '.svg',
  specName: '标准版',
});
const campaign = {
  id: 17,
  name: '本周新人折扣',
  fixedPrice: 100,
  newcomerEnabled: true,
  landingPageKey: 'try-one',
  products: [
    item(207, 107, '旅行收纳包', 2),
    item(209, 109, '陶瓷随行杯', 4),
    item(211, 111, '棉麻眼罩', 0),
  ],
};
const style = { marginLeft: 0, marginRight: 0, marginTop: 8, marginBottom: 8 };
const brand = '亲密 · 有度';
const navigationBar = {
  bgType: 'color',
  bgColor: '#fcfafb',
  styleType: 'normal',
  showType: 'always',
  otherCells: [{ type: 'text', text: brand }],
};
const sectionTitle = {
  id: 'TitleBar',
  property: {
    title: '用心甄选',
    titleSize: 20,
    titleWeight: 600,
    textAlign: 'left',
    height: 72,
    style: { marginLeft: 16, marginRight: 16, marginBottom: 16 },
  },
};
function block(mode, extra) {
  return {
    id: 'PromotionDiscountActivity',
    property: { mode, previewCount: 3, layout: 'compact', listLayout: 'list', style, ...extra },
  };
}
function snapshot(mosaic, light, { withProducts, richTitle }) {
  const copy = structuredClone(theme);
  copy.home = {
    components: [
      block('strip', {
        layout: mosaic ? 'mosaic' : 'compact',
        style: { ...style, marginRight: mosaic ? 24 : 0 },
      }),
      ...(nativeNavigation
        ? [
            richTitle
              ? { ...sectionTitle, property: { ...sectionTitle.property, description: '本月臻选' } }
              : sectionTitle,
            {
              id: 'ProductCard',
              property: {
                layoutType: 'twoCol',
                spuIds: withProducts ? [108] : [],
                fields: {
                  name: { show: true },
                  introduction: { show: false },
                  price: { show: true },
                },
                style: { marginLeft: 16, marginRight: 16, marginBottom: 16 },
              },
            },
          ]
        : []),
    ],
    page: {},
    ...(nativeNavigation ? { navigationBar } : {}),
  };
  copy.property.tabBar.themeConfig = light
    ? { preset: 'porcelainWhite', mode: 'light', primaryColor: '#77445E', followTheme: true }
    : { mode: 'dark', primaryColor: '#d6b982', followTheme: true };
  return copy;
}
const browser = await chromium.launch({
  executablePath: process.env.MX_CHROMIUM_EXECUTABLE_PATH,
  headless: true,
  args: ['--disable-dev-shm-usage'],
});
async function run(width, key, mosaic, locale) {
  const ctx = await browser.newContext({
    viewport: { width, height: 844 },
    locale,
    hasTouch: true,
  });
  const p = await ctx.newPage();
  const calls = [];
  const errors = [];
  p.on('pageerror', (e) => {
    errors.push(e.message);
    console.error('pageerror', e.message);
  });
  p.setDefaultTimeout(12000);
  let active = structuredClone(campaign);
  let withProducts = false;
  let richTitle = false;
  const featured = {
    id: 108,
    name: '常备好物',
    picUrl: origin + '/photo/featured.svg',
    price: 4900,
    marketPrice: 5900,
    stock: 3,
    salesCount: 0,
    deliveryTypes: [1],
  };
  if (locale === 'fr') {
    active.name = 'Sélection découverte de la semaine';
    active.products.forEach((r, i) => {
      r.name = ['Pochette de voyage', 'Tasse en céramique', 'Masque de repos'][i];
      r.specName = 'Taille standard';
    });
  }
  const describe = () => JSON.stringify({ url: p.url(), calls: calls.slice(-24) });
  await ctx.route('**/*', async (r) => {
    const req = r.request(),
      u = new URL(req.url());
    if (u.origin !== origin) {
      return r.abort();
    }
    if (u.pathname.startsWith('/photo/'))
      return r.fulfill({
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" fill="#abbdb1"/></svg>',
      });
    if (!u.pathname.startsWith('/app-api/')) {
      const name = path.join(root, decodeURIComponent(u.pathname)),
        file = existsSync(name) && statSync(name).isFile() ? name : path.join(root, 'index.html');
      return r.fulfill({
        path: file,
        contentType: file.endsWith('.html') ? 'text/html' : undefined,
      });
    }
    const endpoint = u.pathname.slice(8);
    calls.push({
      endpoint,
      params: Object.fromEntries(u.searchParams),
      method: req.method(),
      header: req.headers()['x-mall-app'],
      authorized: Boolean(req.headers().authorization),
    });
    let data = {},
      code = 0;
    if (endpoint.endsWith('/mall-storefront/bootstrap'))
      data = {
        tenantId: 1,
        appKey: key,
        decoration: snapshot(mosaic, width < 500, { withProducts, richTitle }),
      };
    else if (endpoint.endsWith('/diy-template/used'))
      data = snapshot(mosaic, width < 500, { withProducts, richTitle });
    else if (endpoint.endsWith('/system/tenant/get-by-website')) data = { id: 1 };
    else if (endpoint.endsWith('/mall-language')) data = locale;
    else if (endpoint.endsWith('/activity-home')) data = active;
    else if (endpoint.endsWith('/mall-storefront/page'))
      data =
        u.searchParams.get('pageKey') === 'try-one'
          ? {
              name: locale === 'fr' ? 'Sélection en cours' : '活动精选',
              property: {
                page: {},
                navigationBar,
                components: [
                  block('list', {
                    listLayout: width === 390 ? 'list' : 'grid',
                    style: { ...style, marginRight: width > 500 ? 24 : 0 },
                  }),
                ],
              },
            }
          : u.searchParams.get('pageKey') === 'general'
            ? {
                name: '普通装修页',
                property: { page: {}, navigationBar, components: [sectionTitle] },
              }
            : null;
    else if (endpoint.endsWith('/activity-page'))
      data =
        active &&
        u.searchParams.get('pageKey') === active.landingPageKey &&
        (!u.searchParams.has('activityId') ||
          u.searchParams.get('activityId') === String(active.id))
          ? active
          : null;
    else if (endpoint.endsWith('/trade/order/newcomer-eligibility')) data = true;
    else if (endpoint.endsWith('/trade/order/settlement'))
      data = {
        type: 5,
        items: [{ skuId: 209, spuName: '陶瓷随行杯', count: 1, price: 4900, deliveryTypes: [1] }],
        price: {
          totalPrice: 4900,
          couponPrice: 4800,
          discountPrice: 0,
          deliveryPrice: 600,
          payPrice: 700,
        },
        address: { id: 5 },
        coupons: [],
      };
    else if (endpoint.endsWith('/trade/order/payment-channels'))
      data = { scoped: true, channelCodes: [] };
    else if (endpoint.endsWith('/member/user/age-status'))
      data = { status: 'VERIFIED', minimumAge: 18 };
    else if (endpoint.endsWith('/member/address/get-default'))
      data = {
        id: 5,
        name: 'Demo',
        detailAddress: 'Demo',
        mobile: '13800000000',
        areaName: '测试区',
      };
    else if (endpoint.endsWith('/member/user/get'))
      data = { id: 901, nickname: 'Demo', mobile: '13800000000' };
    else if (endpoint.endsWith('/auth/sms-login'))
      data = { accessToken: 'fixture-member-only', refreshToken: 'fixture-value', userId: 901 };
    else if (endpoint.endsWith('/member/auth/wechat-profile-pending')) data = false;
    else if (endpoint.endsWith('/product/spu/list-by-ids')) data = withProducts ? [featured] : [];
    else if (endpoint.endsWith('/trade/order/settlement-product')) data = [];
    else if (endpoint.endsWith('/product/spu/page'))
      data = nativeNavigation ? { list: [featured], total: 1 } : { list: [], total: 0 };
    else if (endpoint.endsWith('/trade/cart/list')) data = { validList: [], invalidList: [] };
    else if (endpoint.endsWith('/pay/wallet/get')) data = { balance: 0 };
    else if (
      endpoint.endsWith('/trade/cart/get-count') ||
      endpoint.endsWith('/coupon/get-unused-count')
    )
      data = 0;
    else if (endpoint.endsWith('/trade/order/create'))
      throw new Error('No actual order may be placed in this test');
    return r.fulfill({ json: { code, data, msg: '' } });
  });
  try {
    const base = key ? '?appKey=' + key : '?tenantId=1';
    await p.goto(origin + '/pages/index/index' + base);
    await p.locator('.campaign-entry').waitFor();
    assert.equal(await p.locator('.entry-title').innerText(), active.name);
    assert.equal(await p.locator('.entry-product').count(), 3);
    assert.ok(
      await p
        .locator('.entry-media')
        .first()
        .evaluate((el) => el.getBoundingClientRect().width >= 30),
    );
    assert.equal(
      await p
        .locator('.campaign-entry')
        .evaluate((el) => el.getBoundingClientRect().right <= window.innerWidth),
      true,
    );
    const gutter = (selector, container) =>
      p
        .locator(selector)
        .first()
        .evaluate((node, enclosing) => {
          const item = node.getBoundingClientRect();
          const frame = node.closest(enclosing).getBoundingClientRect();
          return [item.left - frame.left, frame.right - item.right].map(Math.round);
        }, container);
    assert.deepEqual(await gutter('.campaign-entry', '.discover__decorated'), [
      16,
      mosaic ? 24 : 16,
    ]);
    if (nativeNavigation) {
      const fallback = p.locator('.discover__section--compact');
      await fallback.locator('.discover__heading-title').filter({ hasText: '用心甄选' }).waitFor();
      assert.equal(await p.locator('.title-text:visible').count(), 0);
      assert.equal(await p.getByText('逛逛商品', { exact: true }).count(), 0);
      assert.equal(await fallback.getByText('查看全部', { exact: true }).count(), 1);
      const gap = await fallback.evaluate((node) => {
        const heading = node.querySelector('.discover__heading');
        const card = node.querySelector('.discover__product');
        return Math.round(
          card.getBoundingClientRect().top - heading.getBoundingClientRect().bottom,
        );
      });
      assert.ok(gap >= 0 && gap <= 12, String(gap));
    }
    await p.screenshot({ path: path.join(out, 'home-' + width + '.png') });
    await p.locator('.campaign-entry').tap();
    await p.locator('.offer-row').first().waitFor();
    assert.equal(await p.locator('.offer-row').count(), 3);
    assert.equal(new URL(p.url()).searchParams.get('pageKey'), 'try-one');
    assert.equal(new URL(p.url()).searchParams.get('activityId'), '17');
    assert.equal((await p.locator('.offer-buy').last().getAttribute('disabled')) !== null, true);
    assert.equal(
      await p
        .locator('.offer-row')
        .evaluateAll((rs) => rs.every((e) => e.getBoundingClientRect().right <= innerWidth)),
      true,
    );
    if (nativeNavigation) {
      assert.equal(await p.locator('.nav-title:visible').last().innerText(), brand);
      assert.equal(await p.locator('.nav-box .nav-icon:visible').count(), 0);
      assert.deepEqual(await gutter('.campaign-hero', '.page-body'), [16, 16]);
      const first = await gutter('.offer-row', '.page-body');
      assert.equal(first[0], 16);
      const last = await p
        .locator('.offer-row')
        .nth(1)
        .evaluate((node) =>
          Math.round(
            node.closest('.page-body').getBoundingClientRect().right -
              node.getBoundingClientRect().right,
          ),
        );
      assert.equal(last, 16);
    }
    await p.screenshot({ path: path.join(out, 'offers-' + width + '.png') });
    const pub = calls.filter((c) => c.endpoint.includes('/discount-activity/activity-'));
    assert.ok(pub.length >= 2);
    assert.ok(pub.every((c) => (c.header ?? null) === (key ?? null)));
    if (width === 390) {
      await p.waitForTimeout(550);
      await p.locator('.offer-buy').nth(1).tap();
      await p.locator('.login-wrap input:visible').first().waitFor();
      await p.locator('.auth-close:visible').first().tap();
      await p.waitForTimeout(500);
      assert.equal(calls.filter((c) => c.endpoint.endsWith('/settlement')).length, 0);
      await p.locator('.offer-buy').nth(1).tap();
      const inputs = p.locator('.login-wrap input:visible');
      await inputs.nth(0).fill('13800000000');
      await inputs.nth(1).fill('1111');
      await p.locator('.agreement-option uni-radio:visible').first().tap();
      await p.locator('.login-btn-start:visible').tap();
      await p.waitForURL((u) => u.pathname.endsWith('/pages/order/confirm'));
      await p.waitForFunction(() => document.body.innerText.includes('陶瓷随行杯'));
      const quotes = calls.filter((c) => c.endpoint.endsWith('/settlement'));
      assert.ok(quotes.length > 0);
      assert.ok(
        quotes.every(
          (c) =>
            c.params.newcomerActivityId === '17' &&
            c.params['items[0].skuId'] === '209' &&
            c.params['items[0].count'] === '1' &&
            !('couponId' in c.params) &&
            !('items[1].skuId' in c.params),
        ),
      );
      const eligibility = calls.filter((c) => c.endpoint.endsWith('/newcomer-eligibility'));
      if (process.env.MX_QA_EXPECT_PREFLIGHT === '1' || eligibility.length) {
        assert.equal(eligibility.length, 1);
        assert.deepEqual(eligibility[0].params, { activityId: '17', skuId: '209' });
        assert.equal(eligibility[0].authorized, true);
      } else {
        assert.ok(calls.filter((c) => c.endpoint.endsWith('/activity-page')).length >= 2);
      }
      assert.equal(await p.locator('.checkout-coupon-choice').count(), 0);
      const coupon = p.locator('.order-item').filter({ hasText: '任选优惠券' });
      await coupon.waitFor();
      assert.match(await coupon.innerText(), /48.00/);
      assert.match(await p.locator('.checkout-payable').first().innerText(), /7.00/);
    }
    if (width > 500) {
      const args = key ? '&appKey=' + key : '';
      active = { ...active, id: 18, name: 'Deuxième sélection' };
      await p.goto(origin + '/pages/index/page?pageKey=try-one&activityId=17' + args);
      await p
        .locator('.shop-state__title')
        .filter({ hasText: /terminée/ })
        .waitFor();
      assert.equal(await p.locator('.offer-buy').count(), 0);
      await p.goto(origin + '/pages/index/index' + base);
      await p.getByText('Deuxième sélection').waitFor();
      active = null;
      await p.reload();
      await p.locator('.shop-state__title').waitFor();
      assert.equal(await p.locator('.campaign-entry').count(), 0);
      await p.waitForFunction(
        () => document.querySelector('.discover__decorated')?.getBoundingClientRect().height < 70,
      );
    }
    if (nativeNavigation) {
      await p.goto(origin + '/pages/index/page?pageKey=general&tenantId=1');
      await p.getByText('用心甄选', { exact: true }).first().waitFor();
      await p.locator('.nav-box .nav-icon:visible').waitFor();
      assert.equal(await p.locator('.nav-title:visible').last().innerText(), brand);

      if (width === 428) {
        withProducts = true;
        await p.goto(origin + '/pages/index/index' + base);
        await p.getByText('常备好物', { exact: true }).first().waitFor();
        await p.locator('.title-text:visible').filter({ hasText: '用心甄选' }).waitFor();
        assert.equal(await p.locator('.discover__section').count(), 0);

        withProducts = false;
        richTitle = true;
        await p.reload();
        await p.getByText('本月臻选', { exact: true }).waitFor();
        await p.locator('.discover__heading-title').filter({ hasText: '逛逛商品' }).waitFor();
        assert.equal(await p.locator('.discover__section--compact').count(), 0);
      }
    }
    assert.deepEqual(errors, []);
    console.log(
      'PASS',
      width,
      key ?? 'default',
      locale,
      mosaic ? 'mosaic/grid' : 'strip/list',
      calls.length,
      'requests',
    );
  } catch (e) {
    console.error(describe());
    console.error((await p.locator('body').innerText()).slice(-1800));
    throw e;
  } finally {
    await ctx.close();
  }
}
try {
  if (nativeNavigation) {
    await run(320, null, false, 'zh-CN');
    await run(428, null, false, 'zh-CN');
  } else {
    await run(390, null, false, 'zh-CN');
    await run(1366, 'app-two', true, 'fr');
  }
} finally {
  await browser.close();
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  BOOTSTRAP,
  pageKeyValid,
  storefrontValid,
  storefrontScope,
  publishedPageParams,
  publishedTemplate,
} from '../sheep/helper/storefront-contract.mjs';

const read = (name) => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const content = (theme, title) => ({
  property: JSON.stringify({ tabBar: { theme } }),
  home: JSON.stringify({ components: [{ id: 'TitleBar', property: { title } }] }),
  user: JSON.stringify({ components: [{ id: 'MenuGrid', property: {} }] }),
});

// 直接执行 Pinia 中的装修读取与赋值逻辑（不启动支付、短信等无关模块）。
function fixture({ tenant = 17, appKey, initial, next }) {
  const binding = appKey ? { tenantId: tenant, appKey, decoration: initial } : null;
  const storefront = { value: binding };
  const storefrontFailed = { value: false };
  const calls = [];
  const q = [...next];
  const load = (source) => {
    calls.push(source);
    return Promise.resolve(q.shift());
  };
  const src = read('sheep/store/app.js')
    .replace(/^import[\s\S]*?;$/gm, '')
    .replace('export default app;', 'return app;');
  const options = new Function(
    'defineStore',
    'prepareStorefront',
    'getTenantId',
    'storefront',
    'storefrontFailed',
    'getLocale',
    'storefrontEnvironment',
    'storefrontScope',
    'publishedTemplate',
    'storefrontValid',
    'refreshStorefrontDecoration',
    'failStorefront',
    'DiyApi',
    src,
  )(
    (_, store) => store,
    async () => binding,
    () => tenant,
    storefront,
    storefrontFailed,
    () => 'en',
    () => 'dev',
    storefrontScope,
    publishedTemplate,
    storefrontValid,
    () => load('app'),
    () => {
      storefrontFailed.value = true;
    },
    { getDefaultAppDecoration: () => load('default') },
  );
  const state = { ...options.state(), defaultDecorationTenant: String(tenant) };
  return {
    state,
    calls,
    storefront,
    storefrontFailed,
    refresh: () => options.actions.refreshTemplate.call(state),
  };
}

test('default home uses only its published snapshot, then clears withdrawn or partial data', async () => {
  const app = fixture({
    next: [
      { code: 0, data: content('porcelainWhite', 'A') },
      { code: 0, data: null },
      { code: 0, data: { home: { components: [{ id: 'TitleBar' }] } } },
      { code: 403 },
    ],
  });
  await app.refresh();
  assert.equal(app.state.template.basic.theme, 'porcelainWhite');
  await app.refresh();
  assert.equal(app.state.decorationStatus, 'unavailable');
  assert.deepEqual(app.state.template, { basic: {}, home: {}, user: {} });
  await app.refresh();
  assert.deepEqual(app.state.template.user, {});
  assert.equal(app.state.template.basic.theme, undefined);
  await app.refresh();
  assert.equal(app.state.decorationStatus, 'unavailable');
  assert.deepEqual(app.calls, ['default', 'default', 'default', 'default']);
  assert.equal(app.storefront.value, null);
});

test('explicit storefront never requests the default after missing, mismatched or withdrawn snapshots', async () => {
  for (const response of [
    { code: 403 },
    { code: 0, data: { appKey: 'another', tenantId: 17, decoration: content('blue', 'B') } },
    { code: 0, data: { appKey: 'shop-a', tenantId: 99, decoration: content('blue', 'B') } },
    { code: 0, data: { appKey: 'shop-a', tenantId: 17, decoration: null } },
  ]) {
    const app = fixture({ appKey: 'shop-a', initial: content('mistPine', 'A'), next: [response] });
    await app.refresh();
    assert.equal(app.state.template.basic.theme, 'mistPine');
    await app.refresh();
    assert.equal(app.state.decorationStatus, 'unavailable');
    assert.deepEqual(app.state.template.home, {});
    assert.deepEqual(app.calls, ['app']);
  }
});

test('independent pages always resolve an app-owned publication, never a material ID', () => {
  const shop = { appKey: 'shop-a' };
  assert.deepEqual(publishedPageParams(shop, 17, undefined, 'news'), {
    appKey: 'shop-a',
    pageKey: 'news',
  });
  assert.equal(publishedPageParams(shop, 17, 'shop-b', 'news'), null);
  assert.deepEqual(publishedPageParams(null, 17, undefined, 'news'), { pageKey: 'news' });
  assert.equal(publishedPageParams(null, 17, 'mx-default-18', 'news'), null);
  assert.equal(publishedPageParams(null, undefined, undefined, 'news'), null);
  assert.equal(publishedPageParams(shop, 17, 'shop-a', undefined), null);
});

function miniEntry({ key, launch, reply }) {
  const code = read('sheep/helper/storefront.js')
    .replace(/^import .*$/gm, '')
    .replaceAll('export ', '')
    .replace(/\/\/ #ifdef H5[\s\S]*?\/\/ #endif/g, '')
    .replaceAll('import.meta.env', 'env');
  const api = new Function(
    'shallowRef',
    'BOOTSTRAP',
    'pageKeyValid',
    'storefrontValid',
    'uni',
    'env',
    code + '\nreturn { selectStorefrontEntry, ensureStorefront, storefrontFailed };',
  )(
    (value) => ({ value }),
    BOOTSTRAP,
    pageKeyValid,
    storefrontValid,
    { getAccountInfoSync: () => ({ miniProgram: { appId: 'wx-fixture' } }) },
    { SHOPRO_MALL_APP_KEY: key, SHOPRO_MALL_STOREFRONT_ALLOW_LEGACY_MINI: 'true' },
  );
  return async () => {
    api.selectStorefrontEntry(launch);
    const sent = [];
    await api.ensureStorefront(
      async (cfg) => {
        sent.push(cfg.params);
        return reply;
      },
      () => {},
    );
    return { blocked: api.storefrontFailed.value, sent };
  };
}
test('unregistered or conflicting mini-program entries remain unavailable even with historical opt-in', async () => {
  assert.deepEqual(await miniEntry({ reply: { code: 1003018991 } })(), {
    blocked: true,
    sent: [{ miniAppId: 'wx-fixture' }],
  });
  assert.deepEqual(
    await miniEntry({ key: 'shop-a', launch: { scene: 'appKey%3Dshop-b' }, reply: { code: 0 } })(),
    { blocked: true, sent: [] },
  );
});

test('no public draft or preview override remains in the active storefront entry points', () => {
  const src = [
    'App.vue',
    'sheep/store/app.js',
    'sheep/api/promotion/diy.js',
    'pages/index/page.vue',
    'pages/index/index.vue',
  ]
    .map(read)
    .join('\n');
  assert.doesNotMatch(
    src,
    /diy-template\/get|diy-page\/get|themePreview|getDiyTemplate\(|getDiyPage\(|options\.templateId/,
  );
});

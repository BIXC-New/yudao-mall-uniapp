import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { accountOverview, decoratePage } from '../sheep/i18n/decoration.js';
import { normalizeDecoration } from '../sheep/helper/storefront-contract.mjs';
import { themePage } from '../sheep/theme/index.js';

const load = (path) =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8').replace(/^\uFEFF/, ''));
const published = normalizeDecoration(load('../static/theme/black-gold-demo.json'));
const titleBar = (title) => ({ id: 'TitleBar', property: { title, style: {} } });
const services = {
  id: 'MenuGrid',
  property: { list: [{ title: '收货地址', url: '/pages/user/address/list' }] },
};

for (const locale of ['zh-CN', 'en', 'ja', 'fr']) {
  const messages = locale === 'zh-CN' ? {} : load(`../sheep/i18n/${locale}.json`);
  const t = (key) => messages[key] || key;
  test(`account overview omits only redundant headers and searches (${locale})`, () => {
    const source = {
      ...published.user,
      components: [
        { id: 'SearchBar', property: {} },
        titleBar('本店会员礼遇'),
        ...published.user.components,
        titleBar('常用服务'),
        services,
      ],
    };
    const original = structuredClone(source);
    const translated = decoratePage(source, locale, t);
    const account = accountOverview(translated, locale, t);

    for (const followTheme of [true, false]) {
      const actual = themePage(account, followTheme).components;
      assert.deepEqual(
        actual.map(({ id }) => id),
        ['TitleBar', 'UserCard', 'UserOrder', 'UserCoupon', 'UserWallet', 'TitleBar', 'MenuGrid'],
      );
      assert.deepEqual(
        actual.filter(({ id }) => id === 'TitleBar').map(({ property }) => property.title),
        [t('本店会员礼遇'), translated.components.at(-2).property.title],
      );
      assert.equal(actual.at(-1).property.list[0].url, services.property.list[0].url);
    }
    assert.deepEqual(source, original);
    const home = decoratePage(published.home, locale, t);
    assert.ok(home.components.some(({ id }) => id === 'SearchBar'));
  });
}

test('native nav cells are filtered independently without removing other merchant controls', () => {
  const search = { type: 'search', placeholder: '搜索商品' };
  const profile = { type: 'text', text: '我的' };
  const linked = { type: 'image', url: '/pages/user/info', imgUrl: '/shop/brand.svg' };
  const text = { type: 'text', text: '本店会员', url: '/pages/index/page?id=7' };
  const source = {
    navigationBar: { mpCells: [profile, search, linked], otherCells: [text, search, profile] },
    components: [
      titleBar('会员专属'),
      titleBar('我的'),
      titleBar('我的账户'),
      titleBar('我的订单'),
    ],
  };
  const actual = accountOverview(source, 'zh-CN', (key) => key);
  assert.deepEqual(actual.navigationBar, { mpCells: [linked], otherCells: [text] });
  assert.deepEqual(actual.components, [titleBar('会员专属'), titleBar('我的订单')]);
  assert.equal(source.navigationBar.mpCells.length, 3);
  assert.deepEqual(
    accountOverview({}, 'zh-CN', (key) => key),
    {},
  );
});

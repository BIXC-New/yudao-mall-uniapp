import test from 'node:test';
import assert from 'node:assert/strict';
import { getThemeStyles, themePage } from '../sheep/theme/index.js';
import { normalizeDecoration } from '../sheep/helper/storefront-contract.mjs';
import { decoratePage, mergeLocaleTemplate } from '../sheep/i18n/decoration.js';

function contrast(first, second) {
  assert.match(first, /^#[0-9a-f]{6}$/i);
  assert.match(second, /^#[0-9a-f]{6}$/i);
  const luminance = (color) => {
    const rgb = color
      .slice(1)
      .match(/../g)
      .map((channel) => {
        const n = parseInt(channel, 16) / 255;
        return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
      });
    return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
  };
  const a = luminance(first),
    b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

test('published Porcelain White decoration keeps the layout, asset links and language-specific text', () => {
  const canvas = {
    page: { backgroundColor: '#171614' },
    components: [
      { id: 'TitleBar', property: { title: '常用服务', titleSize: 26, titleColor: '#ffdd44' } },
      {
        id: 'MenuGrid',
        property: {
          list: [{ title: '这组商品', url: '/pages/goods/list', iconUrl: '/uploads/merchant.svg' }],
          style: { bgColor: '#24211e', marginLeft: 16, marginRight: 16, marginTop: 12 },
        },
      },
    ],
  };
  const tabBar = { theme: 'porcelainWhite', themeConfig: { mode: 'auto', followTheme: true } };
  const published = normalizeDecoration({
    property: JSON.stringify({ tabBar }),
    home: JSON.stringify(canvas),
    user: '{}',
  });
  const normalized = {
    home: published.home,
    basic: { theme: published.property.tabBar.theme, tabbar: published.property.tabBar },
  };
  const en = mergeLocaleTemplate({ basic: {}, home: {}, user: {} }, normalized);
  assert.equal(en.basic.theme, tabBar.theme);
  const palette = getThemeStyles(
    en.basic.theme,
    en.basic.tabbar.themeConfig,
    en.home.page.backgroundColor,
  );
  assert.equal(palette['--ui-BG-1'], '#ffffff');
  assert.equal(palette['--ui-BG'], '#fcfafb');
  assert.equal(palette['--ui-BG-Main'], '#77445e');
  assert.equal(palette['--ui-TC'], '#262329');
  const enPage = themePage(decoratePage(en.home, 'en', (key) => key));
  const zhPage = themePage(en.home);
  assert.equal(enPage.components[0].property.title, 'Services');
  assert.equal(enPage.components[0].property.height, zhPage.components[0].property.height);
  assert.equal(enPage.page.backgroundColor, 'var(--ui-BG-1)');
  const menu = enPage.components[1].property;
  assert.deepEqual(menu.list, canvas.components[1].property.list);
  assert.deepEqual(menu.style, {
    bgColor: 'var(--ui-BG)',
    marginLeft: 16,
    marginRight: 16,
    marginTop: 12,
  });
  assert.deepEqual(published.home, canvas);
  assert.strictEqual(themePage(published.home, false), published.home);
});

test('white and near-white remain legible on all neutral surfaces', () => {
  const p = getThemeStyles('porcelainWhite', { mode: 'light' });
  const ratio = (fg, bg, min) => assert.ok(contrast(p[fg], p[bg]) >= min, `${fg} on ${bg}`);
  for (const bg of ['--ui-BG', '--ui-BG-1', '--ui-BG-2', '--ui-BG-3', '--ui-BG-4']) {
    for (const fg of [
      '--ui-TC',
      '--ui-TC-1',
      '--ui-TC-2',
      '--ui-TC-3',
      '--ui-TC-4',
      '--ui-Placeholder',
      '--shop-price',
      '--ui-Error',
    ]) {
      ratio(fg, bg, 4.5);
    }
  }
  ratio('--shop-action-text', '--ui-BG-Main', 4.5);
  ratio('--shop-promo-text', '--shop-promo-bg', 4.5);
  ratio('--ui-Input-Border', '--ui-Input-BG', 3);
});

test('adding White is opt-in and explicit mode and custom color still win', () => {
  const mist = getThemeStyles('mistPine', { mode: 'auto' }, '#171614');
  assert.equal(mist['--ui-BG-1'], '#f6f4ec');
  assert.equal(mist['--ui-BG'], '#fffdf7');
  assert.equal(mist['--ui-BG-Main'], '#286650');
  assert.equal(getThemeStyles('blackGold')['--ui-BG-Main'], '#d6b982');
  assert.equal(getThemeStyles('blue', { mode: 'light' })['--ui-BG-1'], '#f6f6f6');
  assert.equal(getThemeStyles()['--ui-BG-Main'], '#f37b1d');
  assert.equal(getThemeStyles('porcelainWhite', { mode: 'dark' })['--ui-BG-1'], '#171614');
  const p = getThemeStyles('porcelainWhite', { mode: 'light', primaryColor: '#c2a8b9' });
  assert.equal(p['--ui-BG-1'], '#ffffff');
  assert.equal(p['--ui-BG-Main'], '#c2a8b9');
  assert.ok(contrast(p['--shop-action-text'], p['--ui-BG-Main']) >= 4.5);
  assert.ok(contrast(p['--shop-accent-text'], p['--ui-BG-2']) >= 4.5);
  assert.equal(getThemeStyles('constructor', null)['--ui-BG-Main'], '#f37b1d');
});

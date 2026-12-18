import test from 'node:test';
import assert from 'node:assert/strict';
import { getThemeStyles, themePage } from '../sheep/theme/index.js';
import { normalizeDecoration } from '../sheep/helper/storefront-contract.mjs';

function contrast(first, second) {
  const luminance = (hex) => {
    const [r, g, b] = hex.match(/\w\w/g).map((pair) => {
      const n = parseInt(pair, 16) / 255;
      return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
    });
    return r * 0.2126 + g * 0.7152 + b * 0.0722;
  };
  const a = luminance(first),
    b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

test('published mistPine template uses the paper palette even over a previously dark homepage', () => {
  const original = {
    page: { backgroundColor: '#171614' },
    components: [
      { id: 'MenuGrid', property: { list: [], style: { marginTop: 12, bgColor: '#24211e' } } },
    ],
  };
  const data = normalizeDecoration({
    property: JSON.stringify({
      tabBar: { theme: 'mistPine', themeConfig: { mode: 'auto', followTheme: true } },
    }),
    home: JSON.stringify(original),
    user: '{}',
  });
  const { theme, themeConfig } = data.property.tabBar;
  const p = getThemeStyles(theme, themeConfig, data.home.page.backgroundColor);
  assert.equal(p['--ui-BG-1'], '#f6f4ec');
  assert.equal(p['--ui-BG'], '#fffdf7');
  assert.equal(p['--ui-TC'], '#233831');
  assert.equal(p['--ui-BG-Main'], '#286650');
  assert.equal(p['--nav-surface'], p['--ui-BG']);
  assert.equal(p['--shop-price'], p['--shop-accent-text']);
  assert.equal(themePage(data.home).components[0].property.style.marginTop, 12);
  assert.deepEqual(data.home, original);
  assert.deepEqual(getThemeStyles(theme, { mode: 'light' }), p);
});

test('mistPine foregrounds, focus and input borders work on their actual surfaces', () => {
  const p = getThemeStyles('mistPine');
  const expectRatio = (fg, bg, minimum) =>
    assert.ok(contrast(p[fg], p[bg]) >= minimum, [fg, bg, minimum].join(' / '));
  for (const bg of ['--ui-BG', '--ui-BG-1', '--ui-BG-2']) {
    for (const fg of [
      '--ui-TC',
      '--ui-TC-1',
      '--ui-TC-2',
      '--ui-TC-3',
      '--ui-Placeholder',
      '--shop-accent-text',
      '--ui-Error',
    ])
      expectRatio(fg, bg, 4.5);
  }
  expectRatio('--shop-action-text', '--ui-BG-Main', 4.5);
  expectRatio('--shop-promo-text', '--shop-promo-bg', 4.5);
  expectRatio('--ui-Input-Border', '--ui-Input-BG', 3);
});

test('explicit custom accent, dark mode and manual component colors take precedence', () => {
  const p = getThemeStyles('mistPine', { mode: 'light', primaryColor: '#e0cace' });
  assert.equal(p['--ui-BG-Main'], '#e0cace');
  assert.ok(contrast(p['--ui-BG-Main'], p['--shop-action-text']) >= 4.5);
  assert.ok(contrast(p['--shop-accent-text'], p['--ui-BG-2']) >= 4.5);
  assert.equal(getThemeStyles('mistPine', { mode: 'dark' })['--ui-BG'], '#24211e');
  const manual = { page: { backgroundColor: '#1f1460' }, components: [] };
  assert.strictEqual(themePage(manual, false), manual);
  assert.equal(getThemeStyles('blackGold')['--ui-BG'], '#24211e');
  assert.equal(
    getThemeStyles('blue', { mode: 'light', primaryColor: '#31536a' })['--ui-BG-Main'],
    '#31536a',
  );
  assert.equal(getThemeStyles('blue', { mode: 'light' })['--ui-BG'], '#ffffff');
  assert.equal(getThemeStyles('')['--ui-BG-Main'], '#f37b1d');
});

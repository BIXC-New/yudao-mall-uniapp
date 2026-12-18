import test from 'node:test';
import assert from 'node:assert/strict';
import { getThemeStyles, themePage } from '../sheep/theme/index.js';

test('the same page receives a different surface, text, price and accent when the mall theme changes', () => {
  const dark = getThemeStyles('blackGold', { mode: 'dark', primaryColor: '#d6b982' });
  const light = getThemeStyles('blue', { mode: 'light', primaryColor: '#31536a' });
  assert.equal(dark['--ui-BG'], '#24211e');
  assert.equal(light['--ui-BG'], '#ffffff');
  assert.equal(light['--ui-BG-Main'], '#31536a');
  assert.equal(dark['--ui-BG-Main'], '#d6b982');
  for (const token of [
    '--ui-TC',
    '--shop-price',
    '--shop-promo-bg',
    '--ui-Line',
    '--nav-surface',
  ]) {
    assert.notEqual(dark[token], light[token], token);
  }
  assert.equal(light['--shop-action-text'], '#ffffff');
});

test('merchant decoration retains its exact original colors when follow-theme is disabled', () => {
  const home = {
    page: { backgroundColor: '#171614' },
    components: [
      {
        id: 'TitleBar',
        property: { title: 'Custom', titleColor: '#babbcc', style: { bgColor: '#414243' } },
      },
    ],
  };
  assert.strictEqual(themePage(home, false), home);
  const themed = themePage(home, true);
  assert.equal(themed.components[0].property.titleColor, 'var(--ui-TC)');
  assert.equal(home.components[0].property.titleColor, '#babbcc');
  assert.equal(themed.page.backgroundColor, 'var(--ui-BG-1)');
});

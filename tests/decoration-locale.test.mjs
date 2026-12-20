import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decoratePage, decorationText } from '../sheep/i18n/decoration.js';
import { serviceIcon, themePage } from '../sheep/theme/index.js';

const messages = JSON.parse(readFileSync(new URL('../sheep/i18n/en.json', import.meta.url)));
const t = (key) => messages[key] ?? key;

test('render starter labels, but preserve merchant text, deep links, uploaded icons and order', () => {
  const link = '/pages/public/richtext?title=关于我们';
  const long = 'AnUnbrokenMerchantLabel'.repeat(8);
  const rows = ['签到', 'My atelier', '店主私藏', long].map((title) => ({
    title,
    url: link,
    iconUrl: '/uploads/custom.svg',
    badge: { text: '店主私藏' },
  }));
  const page = {
    navigationBar: { otherCells: [{ type: 'text', text: '亲密 · 有度' }] },
    components: [
      { id: 'TitleBar', property: { title: '常用服务', titleSize: 26 } },
      { id: 'MenuGrid', property: { list: rows } },
    ],
  };
  const en = decoratePage(page, 'en', t);
  assert.equal(en.components[0].property.title, 'Services');
  assert.equal(en.navigationBar.otherCells[0].text, 'Intimacy in balance');
  assert.deepEqual(en.components[1].property.list, [
    { ...rows[0], title: t('签到') },
    ...rows.slice(1),
  ]);
  assert.strictEqual(decoratePage(page, 'zh-CN', t), page);
  assert.equal(rows[0].title, '签到');
  assert.equal(decorationText('分类', 'en', t), t('分类'));
  assert.equal(decorationText('Browse now', 'en', t), 'Browse now');
  assert.equal(
    themePage(page).components[0].property.height,
    themePage(en).components[0].property.height,
  );
});

test('only built-in placeholders are recolored when theme following is enabled', () => {
  const item = { url: '/pages/app/sign', iconUrl: '/static/theme/nav-0-1.svg' };
  assert.equal(serviceIcon(item, true), 'calendar');
  assert.ok(!serviceIcon(item, false));
  assert.ok(
    !serviceIcon({ ...item, iconUrl: 'https://merchant.example/static/theme/nav-0-1.svg' }, true),
  );
});

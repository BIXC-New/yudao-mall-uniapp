import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const component = (name) => read('pages/commission/components/commission-' + name + '.vue');
const markup = (name) => component(name).split('</template>')[0];
const iconCss = read('uni_modules/uni-icons/components/uni-icons/uniicons.css');
const routes = [
  'team',
  'wallet',
  'order',
  'goods',
  'action:showShareModal',
  'promoter',
  'commission-ranking',
].map((r) => (r.startsWith('action:') ? r : '/pages/commission/' + r));

test('every commission shortcut keeps its translated label, destination and a distinct bundled glyph', () => {
  const menu = component('menu');
  const entries = [...menu.matchAll(/icon: '([^']+)', label: '([^']+)', path: '([^']+)'/g)];
  assert.deepEqual(
    entries.map(([, , , path]) => path),
    routes,
  );
  const english = JSON.parse(read('sheep/i18n/en.json'));
  assert.deepEqual(
    entries.map(([, , key]) => key),
    ['我的团队', '佣金明细', '分销订单', '推广商品', '邀请海报', '推广排行', '佣金排行'],
  );
  assert.equal(new Set(entries.map(([, icon]) => icon)).size, entries.length);
  entries.forEach(([, icon, label]) => {
    assert.ok(english[label], label);
    assert.match(iconCss, new RegExp('\\.uniui-' + icon + ':before\\s*\\{\\s*content:'));
  });
  assert.match(markup('menu'), /t\(item\.label\)/);
});

test('decoration images do not depend on a static server and real member avatars have a fallback', () => {
  for (const name of ['menu', 'info', 'log', 'auth']) {
    assert.doesNotMatch(markup(name), /\$url\.static/);
    assert.match(markup(name), /color="var\(--shop-accent-text\)"/);
  }
  const info = component('info');
  assert.match(info, /sheep\.\$url\.cdn\(userInfo\.value\.avatar\)/);
  assert.match(info, /v-if="avatarUrl && !avatarFailed"/);
  assert.match(info, /@error="avatarFailed = true"/);
  assert.match(info, /<uni-icons\s+v-else\s+type="person"/);
});

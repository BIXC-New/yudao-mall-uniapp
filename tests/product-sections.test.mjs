import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (file) => readFileSync(new URL('../pages/goods/' + file, import.meta.url), 'utf8');
const controller = new Function(
  'reactive',
  'watch',
  'nextTick',
  'onBeforeUnmount',
  'sheep',
  'uni',
  'setTimeout',
  'clearTimeout',
  read('components/detail/use-product-sections.js')
    .replace(/^import .*$/gm, '')
    .replace('export function useProductSections', 'return function'),
);

function fixture() {
  let pending,
    stop,
    top = 0,
    max = 1570,
    reviews = 1920;
  const uni = {
    createSelectorQuery() {
      const q = {
        select: () => q,
        boundingClientRect: () => q,
        selectViewport: () => q,
        fields: () => q,
        exec(fn) {
          fn([
            { top: 900 - top },
            { top: reviews - top, bottom: reviews - top + 160 },
            { height: 600, scrollTop: top, scrollHeight: max + 600 },
          ]);
        },
      };
      return q;
    },
    pageScrollTo({ scrollTop }) {
      top = Math.min(max, scrollTop);
    },
  };
  const s = controller(
    (x) => x,
    (key, fn) => fn(),
    (fn) => fn(),
    (cb) => {
      stop = cb;
    },
    { $platform: { navbar: 48 } },
    uni,
    (cb) => {
      pending = cb;
      return 7;
    },
    () => {
      pending = null;
    },
  )(() => 7);
  const flush = () => {
    const run = pending;
    pending = null;
    run?.();
  };
  const visit = (y) => {
    top = y;
    s.syncScroll({ scrollTop: y });
    flush();
  };
  return {
    ...s,
    flush,
    visit,
    top: () => top,
    stop,
    resize(r, m) {
      reviews = r;
      max = m;
    },
  };
}

test('the four product pages render real details before reviews and share the same navigation', () => {
  for (const name of ['index', 'seckill', 'groupon', 'point']) {
    const page = read(name + '.vue');
    assert.match(
      page,
      /id="goods-detail"[\s\S]*<detail-content-card[\s\S]*id="goods-reviews"[\s\S]*<detail-comment-card/,
    );
    assert.match(page, /:active="sections.reviewsVisible"/);
    assert.match(page, /onPageScroll\(syncScroll\)/);
  }
  assert.match(
    read('components/detail/detail-navbar.vue'),
    /label: '商品'[\s\S]*label: '详情'[\s\S]*label: '评价'/,
  );
});

test('scrolling reveals details first, loads reviews only when visible and selects short final reviews at bottom', () => {
  const s = fixture();
  s.flush();
  assert.equal(s.sections.active, 'goods');
  assert.equal(s.sections.reviewsVisible, false);
  s.visit(880);
  assert.equal(s.sections.active, 'detail');
  assert.equal(s.sections.reviewsVisible, false);
  s.visit(1420);
  assert.equal(s.sections.reviewsVisible, true);
  assert.equal(s.sections.active, 'detail');
  s.visit(1570);
  assert.equal(s.sections.active, 'comment');
  s.visit(0);
  assert.equal(s.sections.active, 'goods');
  assert.equal(s.sections.reviewsVisible, true);
});

test('tabs remeasure after rich content changes, respect the fixed header and pin a clamped final target', () => {
  const s = fixture();
  s.flush();
  s.visit(520);
  s.goToSection('detail');
  assert.equal(s.top(), 852);
  s.visit(s.top());
  assert.equal(s.sections.active, 'detail');
  s.resize(2350, 1940);
  s.goToSection('comment');
  assert.equal(s.top(), 1940);
  s.visit(s.top());
  assert.equal(s.sections.active, 'comment');
  s.goToSection('goods');
  assert.equal(s.top(), 0);
  assert.equal(s.sections.active, 'goods');
});

test('an explicitly chosen section remains active if two targets clamp at the same offset', () => {
  const s = fixture();
  s.resize(1000, 630);
  s.flush();
  s.visit(180);
  s.goToSection('detail');
  s.visit(s.top());
  assert.equal(s.sections.active, 'detail');
  s.goToSection('comment');
  s.visit(s.top());
  assert.equal(s.sections.active, 'comment');
  s.visit(240);
  assert.equal(s.sections.active, 'goods');
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../pages/index/cart.vue', import.meta.url), 'utf8');
const handlers = source.slice(
  source.indexOf('  function productUrl('),
  source.indexOf('  const state = reactive('),
);
const item = { spu: { id: 42, status: 1, stock: 0 } };

function setup(editMode) {
  const state = { editMode };
  const trail = [];
  const fn = runInNewContext(handlers + '\n({ productUrl, openCartProduct, followProductLink })', {
    state,
    sheep: { $router: { go: (url) => trail.push(url) } },
  });
  return { state, trail, ...fn };
}

test('edit mode removes image/title links and blocks stale clicks until editing is cancelled', () => {
  const cart = setup(true);
  assert.equal(cart.productUrl(item), '');
  cart.openCartProduct(item);
  let prevented = false;
  cart.followProductLink(
    {
      button: 0,
      ctrlKey: true,
      preventDefault() {
        prevented = true;
      },
    },
    item,
  );
  assert.equal(prevented, true);
  assert.deepEqual(cart.trail, []);
  assert.match(source, /v-if="productUrl\(item\)" #product-image/);
  assert.match(source, /v-if="productUrl\(item\)" #product-title/);
  assert.match(source, /:clickable="!!productUrl\(item\)"/);

  cart.state.editMode = false;
  assert.equal(cart.productUrl(item), '/pages/goods/index?id=42');
  cart.openCartProduct(item);
  assert.deepEqual(cart.trail, ['/pages/goods/index?id=42']);
});

test('browse mode permits normal navigation and modifier-clicks, including published sold-out goods', () => {
  const cart = setup(false);
  let prevented = false;
  const event = {
    button: 0,
    ctrlKey: true,
    preventDefault() {
      prevented = true;
    },
  };
  cart.followProductLink(event, item);
  assert.equal(prevented, false);
  assert.deepEqual(cart.trail, []);

  cart.followProductLink({ ...event, ctrlKey: false }, item);
  assert.equal(prevented, true);
  assert.deepEqual(cart.trail, ['/pages/goods/index?id=42']);
  assert.equal(cart.productUrl({ spu: { id: 42, status: 0 } }), '');
});

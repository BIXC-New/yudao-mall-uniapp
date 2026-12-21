import test from 'node:test';
import assert from 'node:assert/strict';
import { magicCubeLayout } from '../sheep/helper/magic-cube.mjs';

const tile = (left, top, width, height, item = {}) => ({
  left,
  top,
  width,
  height,
  imgUrl: '/fixture.jpg',
  url: '/pages/goods/index?id=7',
  ...item,
});

test('one square and two horizontal tiles use the full four-unit content column', () => {
  const layout = magicCubeLayout({
    list: [tile(0, 0, 2, 2), tile(2, 0, 2, 1), tile(2, 1, 2, 1)],
    space: 8,
    borderRadiusTop: 12,
    borderRadiusBottom: 13,
    style: { marginLeft: 16, marginRight: 16, paddingRight: 6 },
  });
  assert.deepEqual(
    layout.items.map((item) => item.position),
    [
      { gridColumn: '1 / span 2', gridRow: '1 / span 2' },
      { gridColumn: '3 / span 2', gridRow: '1 / span 1' },
      { gridColumn: '3 / span 2', gridRow: '2 / span 1' },
    ],
  );
  assert.equal(layout.grid.gridTemplateRows, 'repeat(2, minmax(0, 1fr))');
  assert.match(layout.spacer.paddingTop, /calc\(50% - min\(4px, 2.5%\)\)/);
  assert.equal(layout.radius.borderTopLeftRadius, '12px');
  assert.equal(layout.radius.borderBottomLeftRadius, '13px');
});

test('sparse, four-row and numeric-string legacy configuration retain original positions and order', () => {
  const layout = magicCubeLayout({
    list: [tile('3', '3', '1', '1', { alt: ' 商品三 ' }), tile(0, 2, 1, 1), tile(1, 0, 1, 1)],
    space: '4',
  });
  assert.deepEqual(
    layout.items.map((item) => item.key),
    [15, 8, 1],
  );
  assert.equal(layout.items[0].alt, '商品三');
  assert.equal(layout.spacer.paddingTop, '100%');
  assert.equal(layout.grid.gridTemplateRows, 'repeat(4, minmax(0, 1fr))');
});

test('undefined, malformed geometry, overflows and overlaps never emit invalid CSS', () => {
  for (const v of [undefined, null, {}, { list: {} }]) {
    assert.deepEqual(magicCubeLayout(v).items, []);
  }
  const layout = magicCubeLayout({
    list: [
      null,
      tile(-1, 0, 2, 1),
      tile(4, 0, 1, 1),
      tile(0, 2, 5, 1),
      tile(1, 3, 1, 2),
      tile(0, 0, 2, 1),
      tile(1, 0, 1, 2),
      tile(3, 3, 1, 1, { imgUrl: null, url: [] }),
    ],
    space: -100,
    borderRadiusBottom: '9999',
  });
  assert.deepEqual(
    layout.items.map((item) => item.key),
    [0, 15],
  );
  assert.equal(layout.items[1].imgUrl, '');
  assert.equal(layout.items[1].url, '');
  assert.equal(layout.grid.columnGap, 'min(0px, 5%)');
  assert.equal(layout.radius.borderBottomLeftRadius, '100px');
});

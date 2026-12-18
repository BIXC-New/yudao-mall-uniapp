import test from 'node:test';
import assert from 'node:assert/strict';
import { productShowcaseSlides } from '../sheep/helper/product-showcase.mjs';

test('a product showcase is images only and keeps the ordered per-image product link', () => {
  const first = { type: 'img', imgUrl: '/files/a.jpg', url: '/pages/goods/index?id=311' };
  const second = { type: 'img', imgUrl: '/files/b.jpg', url: '/pages/goods/index?id=72' };
  const slides = productShowcaseSlides([
    first,
    null,
    { type: 'img', imgUrl: '   ' },
    { type: 'video', videoUrl: '/clip.mp4' },
    second,
  ]);
  assert.deepEqual(slides, [first, second]);
  assert.notStrictEqual(slides[0], first);
  assert.deepEqual(productShowcaseSlides(null), []);
  assert.deepEqual(productShowcaseSlides({ items: [first] }), []);
});

test('missing, off-contract and external destinations stay presentation-only', () => {
  for (const url of [
    '',
    undefined,
    310,
    { url: '/pages/goods/index', params: { id: 310 } },
    'https://other.example/pages/goods/index?id=310',
    '//other.example/pages/goods/index?id=310',
    '/pages/goods/index',
    '/pages/goods/index?id=0',
    '/pages/goods/index?id=-1',
    '/pages/goods/index?id=2/../../index',
    '/pages/goods/index?id=30\n',
    '/pages/goods/index?id=310&url=https://other.example',
    '/pages/goods/list?id=310',
  ]) {
    const slide = { type: 'img', imgUrl: '/files/test.jpg', url };
    assert.deepEqual(productShowcaseSlides([slide]), [{ ...slide, url: '' }]);
    assert.equal(slide.url, url);
  }
});

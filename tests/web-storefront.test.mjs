import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  WEB_ROOTS,
  normalizeSearch,
  webCurrentSection,
  webAlipayChannel,
  isAlipayRedirect,
} from '../sheep/helper/web-storefront.mjs';
import { getThemeStyles } from '../sheep/theme/index.js';

test('public browser links keep their section across deep links and checkout', () => {
  assert.equal(webCurrentSection('/'), WEB_ROOTS[0]);
  assert.equal(webCurrentSection('/pages/goods/index?id=88'), WEB_ROOTS[1]);
  assert.equal(webCurrentSection('/pages/order/confirm?data=test'), WEB_ROOTS[2]);
  assert.equal(webCurrentSection('/pages/order/detail'), WEB_ROOTS[3]);
  assert.equal(webCurrentSection('/pages/index/search'), WEB_ROOTS[1]);
});
test('browser search accepts literal special characters and trims blank searches', () => {
  assert.equal(normalizeSearch('  mug & travel  '), 'mug & travel');
  assert.equal(normalizeSearch('     '), '');
  assert.equal([...normalizeSearch('杯'.repeat(100))].length, 80);
});
test('PC never falls back to a mobile-only provider channel', () => {
  assert.equal(webAlipayChannel(['alipay_wap'], true), '');
  assert.equal(webAlipayChannel(['alipay_wap', 'alipay_pc'], true), 'alipay_pc');
  assert.equal(webAlipayChannel(['alipay_wap', 'alipay_pc'], false), 'alipay_wap');
});
test('PC redirects accept only HTTPS Alipay gateway URLs, not HTML or arbitrary hosts', () => {
  assert.equal(
    isAlipayRedirect('https://openapi.alipay.com/gateway.do?method=alipay.trade.page.pay'),
    true,
  );
  assert.equal(
    isAlipayRedirect('https://openapi-sandbox.dl.alipaydev.com/gateway.do?method=test'),
    true,
  );
  for (const url of [
    '<form></form>',
    'javascript:void(0)',
    'http://openapi.alipay.com/',
    '//openapi.alipay.com/',
    'https://openapi.alipay.com.example.org/',
    'https://openapi.alipay.com:444/',
    'https://guest@openapi.alipay.com/',
  ]) {
    assert.equal(isAlipayRedirect(url), false, url);
  }
});
test('custom gray stays unchanged while its action text reaches minimum contrast', () => {
  for (const color of ['#777777', '#808080', '#838383']) {
    const palette = getThemeStyles('blackGold', { primaryColor: color });
    assert.equal(palette['--ui-BG-Main'], color);
    assert.equal(palette['--shop-action-text'], '#000000');
  }
  assert.equal(getThemeStyles('blackGold')['--shop-action-text'], '#211c14');
  assert.equal(
    getThemeStyles('blue', { primaryColor: '#31536a' })['--shop-action-text'],
    '#ffffff',
  );
});

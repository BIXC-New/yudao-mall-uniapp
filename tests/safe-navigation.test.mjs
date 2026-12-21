import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  isHttpsDestination,
  sameOriginReturnUrl,
  isRichTextLink,
  webViewDestination,
} from '../sheep/helper/safe-navigation.mjs';

test('Web view accepts HTTPS destinations without crashing on absent or malformed options', () => {
  const url = 'https://docs.example.invalid/shop?q=example%20value';
  assert.equal(webViewDestination(url), url);
  assert.equal(webViewDestination(encodeURIComponent(url)), url);
  for (const invalid of [
    null,
    '%',
    'http://docs.example.invalid',
    'https://user@example.invalid',
    '/pages/book',
  ]) {
    assert.equal(webViewDestination(invalid), '');
  }
});

test('rich text keeps anchors, storefront routes and HTTPS links', () => {
  assert.ok(isRichTextLink('#details'));
  assert.ok(isRichTextLink('/pages/goods/index?id=123'));
  assert.ok(isRichTextLink('https://docs.example.invalid/guide'));
  assert.equal(isRichTextLink('//docs.example.invalid'), false);
  assert.equal(isHttpsDestination('https://docs.example.invalid is not a URL'), false);
});

test('stored sign-in return target is checked against the exact browser origin', () => {
  const origin = 'https://shop.example.invalid';
  assert.equal(
    sameOriginReturnUrl(origin + '/pages/index/user', origin),
    origin + '/pages/index/user',
  );
  for (const wrong of [
    undefined,
    '/pages/index/user',
    'https://other.example.invalid/',
    'https://shop.example.invalid:8000/',
  ]) {
    assert.equal(sameOriginReturnUrl(wrong, origin), '');
  }
});

test('refresh token uses JSON request body and disables the stale access header', () => {
  const file = readFileSync(new URL('../sheep/api/member/auth.js', import.meta.url), 'utf8');
  const route = file.slice(file.indexOf('  refreshToken: ('), file.indexOf('  // 社交授权'));
  assert.match(route, /method: 'POST'/);
  assert.match(route, /data: browserCookieAuth \? \{\} : \{ refreshToken \}/);
  assert.match(route, /credential: true/);
  assert.match(route, /isToken: false/);
  assert.doesNotMatch(route, /params:/);
});

test('mall rich-text parser omits third-party frames and preserves benign markup', async () => {
  const parser = new URL('../uni_modules/mp-html/components/mp-html/parser.js', import.meta.url);
  const helper = new URL('../sheep/helper/safe-navigation.mjs', import.meta.url);
  const src = readFileSync(parser, 'utf8')
    .replace('../../../../sheep/helper/safe-navigation.mjs', helper.href)
    .replace('./app-video-html.mjs', new URL('./app-video-html.mjs', parser).href);
  globalThis.uni = { getDeviceInfo: () => ({}), getWindowInfo: () => ({ windowWidth: 390 }) };
  try {
    const { default: Parser } = await import(
      'data:text/javascript;base64,' + Buffer.from(src).toString('base64')
    );
    const output = new Parser({ nodes: [] }).parse(
      '<p>Size guide</p><iframe src="https://media.example.invalid/demo"></iframe>' +
        '<embed src="https://media.example.invalid/note"><a href="https://docs.example.invalid/">Documentation</a>',
    );
    assert.deepEqual(
      output.map((node) => node.name),
      ['p', 'a'],
    );
    assert.equal(output[1].attrs.href, 'https://docs.example.invalid/');
  } finally {
    delete globalThis.uni;
  }
});

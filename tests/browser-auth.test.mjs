import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  browserCookieMode,
  createBrowserCookieFlow,
  isBrowserAuthRequest,
  browserSessionChanged,
  withBrowserAuthLock,
} from '../sheep/helper/browser-auth.mjs';

test('browser cookie opt-in is explicit, HTTPS and same-origin only', () => {
  const config = {
    flag: 'true',
    storefront: '1',
    origin: 'https://shop.example.invalid',
    baseUrl: '',
    apiPath: '/app-api',
  };
  assert.ok(browserCookieMode(config));
  assert.ok(browserCookieMode({ ...config, baseUrl: config.origin }));
  for (const patch of [
    { flag: 'false' },
    { flag: true },
    { storefront: undefined },
    { origin: 'http://localhost' },
    { baseUrl: 'https://other.example.invalid' },
    { apiPath: '/other' },
  ]) {
    assert.equal(browserCookieMode({ ...config, ...patch }), false);
  }
  for (const route of [
    'login',
    'register',
    'sms-login',
    'social-login',
    'weixin-mini-app-login',
    'refresh-token',
    'logout',
  ]) {
    assert.ok(isBrowserAuthRequest('POST', '/member/auth/' + route));
    assert.equal(isBrowserAuthRequest('GET', '/member/auth/' + route), false);
  }
  assert.equal(isBrowserAuthRequest('POST', '/member/auth/password-challenge'), false);
});

test('logout waits for the previous cookie update and rejects new session issuance while pending', async () => {
  const flow = createBrowserCookieFlow();
  const order = [];
  let finish;
  const issue = flow.issue(
    () =>
      new Promise((resolve) => {
        finish = () => {
          order.push('issue');
          resolve();
        };
      }),
  );
  const logout = flow.logout(() => order.push('logout'));
  assert.equal(flow.loggingOut, true);
  assert.equal((await flow.issue(() => assert.fail())).code, 401);
  assert.equal(
    flow.logout(() => assert.fail()),
    logout,
  );
  finish();
  await Promise.all([issue, logout]);
  assert.deepEqual(order, ['issue', 'logout']);
  assert.equal(flow.loggingOut, false);
});

test('Web Locks coordinate browser auth across origin; changed access blocks stale requests', async () => {
  let name;
  const locks = {
    request: (key, action) => {
      name = key;
      return action();
    },
  };
  assert.equal(await withBrowserAuthLock(locks, () => 'done'), 'done');
  assert.equal(name, 'storefront-auth');
  assert.equal(
    withBrowserAuthLock(undefined, () => 'fallback'),
    'fallback',
  );
  assert.equal(browserSessionChanged('Bearer previous', 'next'), true);
  assert.equal(browserSessionChanged('Bearer next', 'next'), false);
  assert.equal(browserSessionChanged(undefined, 'next'), false);
});

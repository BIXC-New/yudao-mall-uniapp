import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { isBrowserAuthRequest } from '../sheep/helper/browser-auth.mjs';
import { isLoginCaptchaRoute, SLIDER_TYPE } from '../sheep/api/member/login-captcha-contract.mjs';

const source = (name) => readFileSync(new URL('../sheep/' + name, import.meta.url), 'utf8');

function hooks(h5) {
  const user = { isLogin: true, detachIfChanged() {} };
  const modal = {
    auth: '',
    lastTimer: { smsLogin: 0, resetPassword: 0, changePassword: 0, changeMobile: 0 },
    $patch(fn) {
      fn(this);
    },
  };
  const queue = [];
  const sent = [];
  const logic = source('hooks/useModal.js')
    .replace(/^import .*;$/gm, '')
    .replace(/\/\/ #(ifdef|ifndef) H5[\s\S]*?\/\/ #endif/g, (block, directive) =>
      (directive === 'ifdef') === h5 ? block : '',
    )
    .replaceAll('export function ', 'function ');
  const api = new Function(
    '$store',
    'setTimeout',
    'dayjs',
    'test',
    'AuthUtil',
    logic + '\nreturn { showAuthModal, getSmsCode };',
  )(
    (key) => ({ user, modal }[key]),
    (cb) => queue.push(cb),
    () => ({ unix: () => 800 }),
    { mobile: () => true },
    {
      sendSmsCode: async (_, scene) => {
        sent.push(scene);
        return { code: 0 };
      },
    },
  );
  return { ...api, user, modal, sent, flush: () => queue.splice(0).forEach((cb) => cb()) };
}

for (const [label, h5] of [
  ['App/mini', false],
  ['H5', true],
]) {
  test(
    label +
      ': block signed-in login only; allow recovery, binding, password change and registration',
    () => {
      const h = hooks(h5);
      for (const name of ['accountLogin', 'smsLogin']) {
        h.showAuthModal(name);
        h.flush();
        assert.equal(h.modal.auth, '');
      }
      h.getSmsCode('smsLogin', 'fixture');
      assert.deepEqual(h.sent, []);
      for (const name of ['resetPassword', 'changePassword', 'changeMobile', 'register']) {
        h.showAuthModal(name);
        h.flush();
        assert.equal(h.modal.auth, name);
        h.getSmsCode(name, 'fixture');
      }
      assert.deepEqual(h.sent, [4, 3, 2, 5]);
      h.user.isLogin = false;
      h.showAuthModal();
      h.flush();
      assert.equal(h.modal.auth, 'smsLogin');
      h.getSmsCode('smsLogin', 'fixture');
      assert.deepEqual(h.sent, [4, 3, 2, 5, 1]);
    },
  );
}

test('H5 checks again when a login completes before the modal opens', () => {
  const h = hooks(true);
  h.user.isLogin = false;
  h.showAuthModal('accountLogin');
  h.user.isLogin = true;
  h.flush();
  assert.equal(h.modal.auth, '');
});

test('CAPTCHA get/check retain the current authorization without refreshing, replaying or setting a browser marker', async () => {
  const captcha = source('api/member/login-captcha.js')
    .replace(/^import .*;$/gm, '')
    .replaceAll('export const ', 'const ');
  const { loadLoginCaptcha, checkLoginCaptcha } = new Function(
    'request',
    'SLIDER_TYPE',
    captcha + '\nreturn { loadLoginCaptcha, checkLoginCaptcha };',
  )((config) => config, SLIDER_TYPE);
  const transport = source('request/index.js');
  const attach = new Function(
    'config',
    'getAccessToken',
    'getTerminal',
    'browserCookieAuth',
    'isBrowserAuthRequest',
    transport.slice(
      transport.indexOf('    const token = config.custom.isToken'),
      transport.indexOf("    config.header['Accept']"),
    ),
  );
  const decode = new Function(
    'response',
    'isLoginCaptchaRoute',
    'refreshToken',
    transport.slice(
      transport.indexOf('    if (isLoginCaptchaRoute('),
      transport.indexOf('    // 约定：'),
    ),
  );
  for (const config of [loadLoginCaptcha(), checkLoginCaptcha('fixture-ticket', 'fixture-point')]) {
    assert.ok(isLoginCaptchaRoute(config.url));
    assert.equal(config.custom.credential, true);
    assert.ok(!config.custom.auth);
    for (const token of ['', 'fixture-session']) {
      config.header = {};
      attach(
        config,
        () => token,
        () => 10,
        true,
        isBrowserAuthRequest,
      );
      assert.equal(config.header.Authorization, token || undefined);
      assert.equal(config.header['X-Browser-Auth'], undefined);
      assert.ok(!config.withCredentials);
    }
    const denial = { code: 401 };
    assert.equal(
      decode({ config, data: denial }, isLoginCaptchaRoute, () => assert.fail('one-shot retry')),
      denial,
    );
    assert.equal(config.data, undefined);
  }
});

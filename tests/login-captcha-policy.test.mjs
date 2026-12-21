import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  readLoginCaptchaRequired,
  isLoginCaptchaRoute,
} from '../sheep/api/member/login-captcha-contract.mjs';

const form = readFileSync(
  new URL('../sheep/components/s-auth-modal/components/account-login.vue', import.meta.url),
  'utf8',
);
const script = form
  .split('<script setup>')[1]
  .split('</script>')[0]
  .replace(/^\s*import [^;]+;$/gm, '');

function harness({ compact, fetchPolicy, verify = async () => 'fixture-ticket' }) {
  const sent = [];
  const props = { compact, agreeStatus: true };
  let mount, dispose;
  const s = new Function(
    'ref',
    'reactive',
    'unref',
    'watch',
    'onMounted',
    'onBeforeUnmount',
    'defineProps',
    'defineEmits',
    'defineExpose',
    'mobile',
    'password',
    'sheep',
    'getLoginCaptchaRequired',
    'AuthUtil',
    'closeAuthModal',
    'uni',
    script +
      '\nreturn {captcha, captchaRequired, accountLoginRef, stageOpen, state, accountLoginSubmit, verifyAndLogin};',
  )(
    (value) => ({ value }),
    (x) => x,
    (x) => x.value,
    () => {},
    (fn) => (mount = fn),
    (fn) => (dispose = fn),
    () => props,
    () => () => {},
    () => {},
    {},
    {},
    { $store: () => ({ auth: 'accountLogin' }) },
    () => readLoginCaptchaRequired(fetchPolicy),
    {
      login: async (x) => {
        sent.push(x);
        return { code: 0 };
      },
    },
    () => {},
    {},
  );
  s.accountLoginRef.value = { validate: async () => true };
  s.state.model.mobile = 'synthetic-account';
  s.state.model.password = 'synthetic-password';
  return {
    s,
    sent,
    mount,
    dispose,
    enablePuzzle: () => {
      s.captcha.value = { verify, reload: async () => {} };
    },
  };
}

test('policy uses normal envelope, errors and malformed or legacy replies require CAPTCHA', async () => {
  assert.equal(isLoginCaptchaRoute('/member/auth/login-captcha/policy'), false);
  assert.equal(await readLoginCaptchaRequired(async () => ({ code: 0, data: false })), false);
  for (const reply of [
    null,
    {},
    { code: 1, data: false },
    { code: '0', data: false },
    { code: 0, data: 'false' },
    { code: 0, data: 0 },
    { code: 0, data: true },
  ])
    assert.equal(await readLoginCaptchaRequired(async () => reply), true);
  assert.equal(
    await readLoginCaptchaRequired(async () => {
      throw new Error('offline');
    }),
    true,
  );
});

for (const compact of [false, true]) {
  test(
    'explicit server off: no puzzle or ticket; password login submits once, compact=' + compact,
    async () => {
      const h = harness({ compact, fetchPolicy: async () => ({ code: 0, data: false }) });
      await h.s.accountLoginSubmit();
      assert.equal(h.sent.length, 0);
      await h.mount();
      await Promise.all([h.s.accountLoginSubmit(), h.s.accountLoginSubmit()]);
      assert.equal(h.s.stageOpen.value, false);
      assert.equal(h.sent.length, 1);
      assert.equal(Object.hasOwn(h.sent[0], 'captchaVerification'), false);
      assert.equal(h.sent[0].password, 'synthetic-password');
      assert.match(form, /v-if="captchaRequired === true && !compact && !stageOpen"/);
    },
  );
  test('server on: require mounted CAPTCHA and a valid ticket, compact=' + compact, async () => {
    const h = harness({ compact, fetchPolicy: async () => ({ code: 0, data: true }) });
    await h.mount();
    await h.s.accountLoginSubmit();
    assert.equal(h.s.stageOpen.value, compact);
    assert.equal(h.sent.length, 0);
    h.enablePuzzle();
    await h.s.verifyAndLogin();
    assert.equal(h.sent.length, 1);
    assert.equal(h.sent[0].captchaVerification, 'fixture-ticket');
  });
}

test('closing before the policy resolves does not apply an old disabled policy', async () => {
  let resolve;
  const h = harness({
    compact: true,
    fetchPolicy: () =>
      new Promise((r) => {
        resolve = r;
      }),
  });
  const loading = h.mount();
  h.dispose();
  resolve({ code: 0, data: false });
  await loading;
  assert.equal(h.s.captchaRequired.value, null);
  await h.s.accountLoginSubmit();
  assert.equal(h.sent.length, 0);
});

test('policy read failure in mini program still opens the challenge and cannot submit without a ticket', async () => {
  const h = harness({
    compact: true,
    fetchPolicy: async () => {
      throw new Error('offline');
    },
    verify: async () => undefined,
  });
  await h.mount();
  await h.s.accountLoginSubmit();
  assert.equal(h.s.stageOpen.value, true);
  h.enablePuzzle();
  await h.s.verifyAndLogin();
  assert.equal(h.sent.length, 0);
});

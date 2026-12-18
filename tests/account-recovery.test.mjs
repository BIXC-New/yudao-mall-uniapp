import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const source = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const mobileVue = source('sheep/components/s-auth-modal/components/change-mobile.vue');
function harness(bound, success = true) {
  const calls = [];
  const user = {
    userInfo: { mobile: bound ? '13000000001' : '' },
    async logout() {
      calls.push('logout');
    },
    async getInfo() {
      calls.push('profile');
    },
  };
  const api = {
    async updateUserMobile(body) {
      calls.push(body);
      return { code: success ? 0 : 1 };
    },
    async updateUserMobileByWeixin() {
      calls.push('wx');
      return { code: 0 };
    },
  };
  const script = mobileVue
    .match(/<script setup>([\s\S]*?)<\/script>/)[1]
    .replace(/^\s*import [^\n]*;$/gm, '');
  const ref = (value) => ({ value });
  const computed = (get) => ({
    get value() {
      return get();
    },
  });
  const f = new Function(
    'UserApi',
    'sheep',
    'computed',
    'ref',
    'reactive',
    'unref',
    'closeAuthModal',
    'showAuthModal',
    'mobile',
    'code',
    script + '\nreturn {changeMobileSubmit,getPhoneNumber,state,changeMobileRef};',
  );
  const run = f(
    api,
    { $store: () => user },
    computed,
    ref,
    (v) => v,
    (v) => v.value,
    () => calls.push('close'),
    (v) => calls.push(v),
    {},
    {},
  );
  run.changeMobileRef.value = { validate: async () => true };
  Object.assign(run.state.model, { mobile: '13000000002', code: '2222', oldCode: '1111' });
  return { ...run, calls };
}
test('first binding submits only the new factor and refreshes profile', async () => {
  const h = harness(false);
  await h.changeMobileSubmit();
  assert.deepEqual(h.calls, [{ mobile: '13000000002', code: '2222' }, 'close', 'profile']);
  assert.ok(!h.state.rules.oldCode);
});
test('replacement submits both factors and resets local session only after success', async () => {
  const h = harness(true);
  await h.changeMobileSubmit();
  assert.deepEqual(h.calls, [
    { mobile: '13000000002', code: '2222', oldCode: '1111' },
    'close',
    'logout',
    'accountLogin',
  ]);
  assert.ok(h.state.rules.oldCode);
  const failed = harness(true, false);
  await failed.changeMobileSubmit();
  assert.equal(failed.calls.length, 1);
});
test('WeChat first binding only and no duplicate in-flight SMS submission', async () => {
  const w = harness(true);
  await w.getPhoneNumber({ detail: { code: 'fixture', errMsg: 'getPhoneNumber:ok' } });
  assert.deepEqual(w.calls, []);
  const h = harness(false);
  await h.getPhoneNumber({ detail: { code: 'fixture', errMsg: 'getPhoneNumber:ok' } });
  assert.deepEqual(h.calls, ['wx', 'close', 'profile']);
  const once = harness(true);
  await Promise.all([once.changeMobileSubmit(), once.changeMobileSubmit()]);
  assert.equal(once.calls.filter((x) => typeof x === 'object').length, 1);
});
test('old/new SMS have independent purpose and translated labels in each supported catalog', () => {
  assert.match(mobileVue, /getSmsCode\('verifyOldMobile'\)/);
  assert.match(mobileVue, /getSmsCode\('changeMobile', state.model.mobile\)/);
  assert.match(mobileVue, /v-if="!replacing && !registeredStorefront/);
  for (const locale of ['en', 'fr', 'ja']) {
    const catalog = JSON.parse(source('sheep/i18n/' + locale + '.json'));
    for (const key of ['原手机验证码', '新手机号', '新手机验证码', '微信绑定手机号'])
      assert.ok(catalog[key] && catalog[key] !== key);
  }
});

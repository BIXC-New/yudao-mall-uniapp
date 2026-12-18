import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ageError,
  ageResult,
  gateAction,
  isCatalogRead,
  validBirthday,
} from '../sheep/helper/age-policy.mjs';
import { sendPassword } from '../sheep/api/member/password-envelope.mjs';

test('date shape rejects future and invalid calendar dates, not a local age decision', () => {
  for (const value of ['2001-02-29', '2026-01-02', '', '1900-02-29', '2026-1-1']) {
    assert.equal(validBirthday(value, '2026-01-01'), false);
  }
  assert.equal(validBirthday('2000-02-29', '2026-01-01'), true);
  assert.equal(validBirthday('2026-01-01', '2026-01-01'), true);
});
test('the server alone can verify age; missing or malformed decisions are blocked', () => {
  for (const minimumAge of [18, 19]) {
    for (const status of ['REQUIRED', 'UNDERAGE', 'VERIFIED']) {
      assert.deepEqual(ageResult({ code: 0, data: { status, minimumAge } }), {
        status,
        minimumAge,
      });
    }
  }
  for (const result of [
    null,
    {},
    { code: 0, data: { status: 'VERIFIED' } },
    { code: 401, data: { minimumAge: 19, status: 'VERIFIED' } },
  ]) {
    assert.equal(ageResult(result).status, 'ERROR');
  }
});
test('public catalog, auth and setup do not trigger login; private actions still do', () => {
  for (const path of [
    '/product/spu/page',
    '/product/spu/get-detail?id=7',
    '/product/category/list',
    '/trade/order/settlement-product',
    '/promotion/activity/list-by-spu-id',
  ]) {
    assert.equal(isCatalogRead(path), true);
    assert.equal(gateAction(path, 401, false), '');
  }
  for (const path of [
    '/trade/cart/add',
    '/trade/order/settlement',
    '/trade/order/create',
    '/member/user/get',
    '/product/favorite/page',
  ]) {
    assert.equal(isCatalogRead(path), false);
    assert.equal(gateAction(path, 401, false), 'LOGIN');
  }
  assert.equal(isCatalogRead('/product/spu/page', 'POST'), false);
  assert.equal(gateAction('/trade/cart/add', 1004001005, true), '');
  assert.equal(gateAction('/trade/order/create', 1004001006, true), '');
  for (const path of [
    '/member/auth/login',
    '/member/auth/age-policy',
    '/member/user/age-status',
    '/member/user/complete-age-profile',
    '/promotion/diy-template/used',
    '/trade/config/mall-language',
    '/system/tenant/get-by-website',
    '/promotion/article/get',
  ]) {
    assert.equal(gateAction(path, 401, false), '');
    assert.equal(gateAction(path, 1004001005, true), '');
  }
  assert.ok(ageError(1004001008));
});
test('registration carries birthday and optional gender in the sealed body, not the challenge', async () => {
  const calls = [];
  const data = {
    mobile: 'fixture',
    code: '0000',
    password: 'Synthetic01',
    birthday: '2000-02-29',
    sex: 0,
  };
  await sendPassword(
    async (config) => {
      calls.push(config);
      return { code: 0, data: { required: true } };
    },
    { url: '/member/auth/register', data },
    async (_c, body) => {
      assert.deepEqual(body, data);
      return { sealedPassword: 'fixture' };
    },
  );
  assert.equal(calls.length, 2);
  assert.ok(!JSON.stringify(calls).includes(data.birthday));
  assert.deepEqual(calls[1].data, { sealedPassword: 'fixture' });
});

test('missing and underage decisions never trigger a global modal or sign-out', () => {
  for (const path of [
    '/product/spu/page',
    '/trade/cart/add',
    '/member/user/get',
    '/trade/order/settlement?items=1',
    '/trade/order/create',
  ]) {
    for (const code of [1004001005, 1004001006]) assert.equal(gateAction(path, code, true), '');
  }
});

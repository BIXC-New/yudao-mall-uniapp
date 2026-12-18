import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BOOTSTRAP, pageKeyValid, storefrontValid } from '../sheep/helper/storefront-contract.mjs';

// Exercise the H5 entry logic with the same platform directives as the app.
function fixture(key = 'shop-a') {
  const code = readFileSync(new URL('../sheep/helper/storefront.js', import.meta.url), 'utf8')
    .replace(/^import .*$/gm, '')
    .replaceAll('export ', '')
    .replace(/\/\/ #ifdef MP-WEIXIN[\s\S]*?\/\/ #endif/g, '')
    .replaceAll('import.meta.env', 'env');
  return new Function(
    'shallowRef',
    'BOOTSTRAP',
    'pageKeyValid',
    'storefrontValid',
    'window',
    'env',
    code +
      '\nreturn {ensureStorefront, retryStorefront, storefrontFailed, canRetryStorefront, failStorefront};',
  )(
    (value) => ({ value }),
    BOOTSTRAP,
    pageKeyValid,
    storefrontValid,
    { location: { search: '?appKey=' + key } },
    {},
  );
}
const ok = { code: 0, data: { appKey: 'shop-a', tenantId: 10 } };
test('temporary failure retries the same store once on demand and shares the active request', async () => {
  const app = fixture();
  const calls = [];
  const send = async (cfg) => {
    calls.push(cfg.params.appKey);
    return calls.length === 1 ? { code: 503 } : ok;
  };
  const load = () => app.ensureStorefront(send, () => {});
  await load();
  await load();
  assert.equal(app.canRetryStorefront.value, true);
  app.retryStorefront();
  await Promise.all([load(), load()]);
  assert.deepEqual(calls, ['shop-a', 'shop-a']);
  assert.equal(app.storefrontFailed.value, false);
});
test('disabled and mismatched stores stay blocked even after a retry attempt', async () => {
  for (const response of [{ code: 403 }, { code: 0, data: { appKey: 'shop-b', tenantId: 20 } }]) {
    const app = fixture();
    await app.ensureStorefront(async () => response, assert.fail);
    app.retryStorefront();
    await app.ensureStorefront(assert.fail, assert.fail);
    assert.equal(app.storefrontFailed.value, true);
    assert.equal(app.canRetryStorefront.value, false);
  }
});
test('recovery after a failed refresh does not change the active tenant', async () => {
  const app = fixture();
  await app.ensureStorefront(
    async () => ok,
    () => {},
  );
  app.failStorefront(503);
  app.retryStorefront();
  await app.ensureStorefront(
    async () => ({ code: 0, data: { ...ok.data, tenantId: 20 } }),
    assert.fail,
  );
  assert.equal(app.storefrontFailed.value, true);
  assert.equal(app.canRetryStorefront.value, false);
});

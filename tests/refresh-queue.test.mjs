import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

const source = readFileSync(new URL('../sheep/request/index.js', import.meta.url), 'utf8');
const logic = source.slice(source.indexOf('let requestList = []'), source.indexOf('const handleAuthorized ='));
function mockRefresh() {
  const writes = [];
  const refreshCalls = [];
  let settle;
  const pending = new Promise(resolve => { settle = resolve; });
  const run = new Function('AuthUtil', 'getRefreshToken', 'getAccessToken', 'request', 'handleAuthorized', 't',
    logic + '\nreturn refreshToken;')(
    { refreshToken: value => { refreshCalls.push(value); return pending; } },
    () => 'fixture-refresh', () => 'fixture-access',
    request => { writes.push(request); return Promise.resolve({ code: 0 }); },
    () => Promise.reject({ code: 401 }), key => key,
  );
  return { run, settle, writes, refreshCalls };
}

const fixture = name => ({ url: '/fixture/' + name, header: {}, custom: {} });

test('failed refresh rejects every waiting request without retrying it', async () => {
  const { run, settle, writes, refreshCalls } = mockRefresh();
  const results = Promise.allSettled([run(fixture('first')), run(fixture('queued'))]);
  settle({ code: 401 });
  assert.deepEqual((await results).map(x => [x.status, x.reason.code]), [
    ['rejected', 401], ['rejected', 401],
  ]);
  assert.equal(refreshCalls.length, 1);
  assert.deepEqual(writes, []);
});

test('successful refresh retries each request once with the new credential', async () => {
  const { run, settle, writes, refreshCalls } = mockRefresh();
  const results = Promise.all([run(fixture('first')), run(fixture('queued'))]);
  settle({ code: 0, data: { accessToken: 'fixture-access' } });
  await results;
  assert.equal(refreshCalls.length, 1);
  assert.equal(writes.length, 2);
  for (const request of writes) {
    assert.equal(request.header.Authorization, 'Bearer fixture-access');
    assert.equal(request.custom.authRefreshAttempted, true);
  }
  await assert.rejects(run(writes[0]), value => value?.code === 401);
  assert.equal(refreshCalls.length, 1);
  assert.equal(writes.length, 2);
});

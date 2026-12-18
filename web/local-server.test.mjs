import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { configureLocalWeb, localOnly } from './local-server.mjs';

test('only explicit loopback serve opts in; cannot register on a build', (t) => {
  const previous = process.env.NODE_ENV;
  t.after(() => {
    if (previous === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = previous;
    }
  });
  process.env.NODE_ENV = 'development';
  const env = { command: 'serve', mode: 'development' };
  assert.throws(() => configureLocalWeb({}, { ...env, command: 'build' }, 'true'));
  assert.throws(() => configureLocalWeb({}, { ...env, mode: 'production' }, 'true'));
  for (const flag of [undefined, '1', 'TRUE', 'false', 'true']) {
    const config = { plugins: [], env: {} };
    configureLocalWeb(config, env, flag);
    config.plugins[0].configResolved(config);
    assert.equal(config.env.SHOPRO_WEB_DEV_PLAINTEXT_PASSWORD, String(flag === 'true'));
    assert.equal(config.server.host, '127.0.0.1');
    assert.equal(config.server.port, 3000);
    assert.equal(config.server.cors, false);
    const [pattern, settings] = Object.entries(config.server.proxy)[0];
    assert.equal(settings.target, 'http://127.0.0.1:48080');
    assert.match('/app-api/check', new RegExp(pattern));
    assert.doesNotMatch('/app-api-other', new RegExp(pattern));
    const proxy = new EventEmitter();
    settings.configure(proxy);
    const response = { statusCode: 307, headers: { location: 'https://example.invalid/' } };
    proxy.emit('proxyRes', response);
    assert.equal(response.statusCode, 502);
    assert.equal(response.headers.location, undefined);
    config.server.host = '0.0.0.0';
    assert.throws(() => config.plugins[0].configResolved(config));
  }
  process.env.NODE_ENV = 'production';
  assert.throws(() => configureLocalWeb({}, env, 'true'));
});

test('reject other hostnames, origins and cross-site requests before proxying', () => {
  const host = '127.0.0.1:3000';
  const run = (headers) => {
    let status;
    const res = {
      writeHead(code) {
        status = code;
        return this;
      },
      end() {},
    };
    localOnly({ headers }, res, () => {
      status = 200;
    });
    return status;
  };
  assert.equal(run({ host }), 200);
  assert.equal(run({ host, origin: 'http://' + host }), 200);
  assert.equal(run({ host: 'example.invalid:3000' }), 403);
  assert.equal(run({ host, origin: 'http://127.0.0.1:3001' }), 403);
  assert.equal(run({ host, 'sec-fetch-site': 'cross-site' }), 403);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { constants, createDecipheriv, generateKeyPairSync, privateDecrypt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { credentialFailure } from '../sheep/request/credential-result.mjs';
import { allowPlainPassword, isApiRoute, transportPolicy } from '../sheep/config/transport.mjs';
import { sealPassword, sendPassword } from '../sheep/api/member/password-envelope.mjs';

const local = {
  development: true,
  platform: 'app',
  devUrl: 'https://127.0.0.1:48080',
  prodUrl: 'https://prod.example.invalid',
  trialUrl: 'https://trial.example.invalid',
  skipVerify: '1',
};

test('App certificate checks require an explicit opt-out on a loopback development origin', () => {
  for (const devUrl of ['https://localhost:48080', 'https://127.0.0.1', 'https://[::1]/api']) {
    assert.equal(transportPolicy({ ...local, devUrl }).sslVerify, false);
    assert.equal(transportPolicy({ ...local, devUrl, skipVerify: '0' }).sslVerify, true);
  }
  for (const devUrl of [
    'https://example.invalid',
    'https://127.0.0.1.example.invalid',
    'https://localhost@external.invalid',
    'https://localhost\\@example.invalid',
    'https://192.168.1.1',
  ]) {
    assert.equal(transportPolicy({ ...local, devUrl }).sslVerify, true);
  }
  assert.deepEqual(transportPolicy({ ...local, development: false }), {
    baseUrl: local.prodUrl,
    allowed: true,
    sslVerify: true,
  });
  assert.equal(
    transportPolicy({ ...local, development: false, prodUrl: 'http://localhost' }).allowed,
    false,
  );
});

test('WeChat release/trial/unknown cannot inherit a development flag; H5 must validate the page too', () => {
  for (const wxStage of ['trial', 'release', 'unknown', undefined]) {
    const policy = transportPolicy({ ...local, platform: 'mp-weixin', wxStage });
    assert.equal(policy.baseUrl, wxStage === 'trial' ? local.trialUrl : local.prodUrl);
    assert.equal(policy.sslVerify, true);
  }
  const web = { ...local, platform: 'h5', prodUrl: '', development: false };
  assert.ok(transportPolicy({ ...web, origin: 'https://store.example.invalid' }).allowed);
  assert.equal(transportPolicy({ ...web, origin: 'http://store.example.invalid' }).allowed, false);
  assert.equal(
    transportPolicy({
      ...web,
      origin: 'https://store.example.invalid',
      prodUrl: 'http://localhost',
    }).allowed,
    false,
  );
  assert.equal(transportPolicy({ ...web, platform: 'app' }).allowed, false);
  for (const path of [
    '//untrusted.invalid',
    'https://remote.invalid',
    '/\\external',
    'http://insecure.invalid',
  ]) {
    assert.equal(isApiRoute(path), false);
  }
  for (const path of ['/member/auth/login', 'promotion/seckill-config/list'])
    assert.ok(isApiRoute(path));
});

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const challenge = {
  required: true,
  nonce: 'sample-once',
  kid: 'test-key',
  publicKey: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
};
const decode = (value) => Buffer.from(value, 'base64url');
function open(compact) {
  const [header, wrapped, iv, encrypted, tag] = compact.split('.');
  assert.deepEqual(JSON.parse(decode(header)), {
    alg: 'RSA-OAEP-256',
    enc: 'A256GCM',
    kid: challenge.kid,
  });
  const key = privateDecrypt(
    { key: privateKey, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' },
    decode(wrapped),
  );
  const aes = createDecipheriv('aes-256-gcm', key, decode(iv));
  aes.setAuthTag(decode(tag));
  aes.setAAD(Buffer.from(header));
  return JSON.parse(Buffer.concat([aes.update(decode(encrypted)), aes.final()]));
}

test('JWE interoperates with independent Node RSA-OAEP and AES-GCM primitives and is randomized', async () => {
  const body = { mobile: 'example', password: 'Synthetic-密码-01' };
  const a = await sealPassword(challenge, body);
  const b = await sealPassword(challenge, body);
  assert.notEqual(a.sealedPassword, b.sealedPassword);
  assert.deepEqual(open(a.sealedPassword), { nonce: challenge.nonce, body });
  const parts = a.sealedPassword.split('.');
  parts[3] = (parts[3][0] === 'a' ? 'b' : 'a') + parts[3].slice(1);
  assert.throws(() => open(parts.join('.')));
});

test('all four operations use challenge first, route-specific field allowlists, and no credential replay', async () => {
  for (const [url, method, fields] of [
    [
      '/member/auth/login',
      'POST',
      ['mobile', 'password', 'socialType', 'socialCode', 'socialState'],
    ],
    ['/member/auth/register', 'POST', ['mobile', 'code', 'nickname', 'password']],
    ['/member/user/update-password', 'PUT', ['code', 'password']],
    ['/member/user/reset-password', 'PUT', ['mobile', 'code', 'password']],
  ]) {
    const data = {
      mobile: 'example',
      password: 'Synthetic-Password',
      code: '0000',
      nickname: '测试',
      socialType: 1,
      socialCode: 'sample',
      socialState: 'test',
      other: 'not on wire',
    };
    const calls = [];
    const result = await sendPassword(
      async (config) => {
        calls.push(config);
        return calls.length === 1 ? { code: 0, data: challenge } : { code: 0 };
      },
      { url, data },
    );
    assert.equal(result.code, 0);
    assert.equal(calls.length, 2);
    const [first, last] = calls;
    const auth = url.endsWith('/update-password');
    assert.equal(first.url, '/member/auth/password-challenge');
    assert.equal(first.method, 'POST');
    assert.deepEqual(first.data, { path: url, account: auth ? '' : data.mobile });
    assert.equal(last.url, url);
    assert.equal(last.method, method);
    assert.ok(
      calls.every(
        (c) => c.custom.credential && c.custom.auth === auth && c.custom.isToken === auth,
      ),
    );
    assert.ok(!JSON.stringify(calls).includes(data.password));
    assert.deepEqual(Object.keys(last.data), ['sealedPassword']);
    assert.deepEqual(
      open(last.data.sealedPassword).body,
      Object.fromEntries(fields.map((f) => [f, data[f]])),
    );
  }
});

test('challenge errors, invalid policy or absent native cryptography cannot downgrade', async () => {
  const url = '/member/auth/login';
  const data = { mobile: 'example', password: 'Synthetic-only' };
  for (const reply of [
    false,
    { code: 401 },
    { code: 0, data: {} },
    { code: 0, data: { required: 'false' } },
    { code: 0, data: challenge },
  ]) {
    let calls = 0;
    await assert.rejects(
      sendPassword(
        async () => {
          calls++;
          return reply;
        },
        { url, data },
        (c, body) => sealPassword(c, body, {}),
      ),
    );
    assert.equal(calls, 1);
  }
  const calls = [];
  await sendPassword(
    async (config) => {
      calls.push(config);
      return { code: 0, data: { required: false } };
    },
    { url, data },
  );
  assert.deepEqual(calls[1].data, data);
});

test('App request interceptor overrides per-call SSL options, and credentials never re-enter the refresh queue', () => {
  const source = readFileSync(new URL('../sheep/request/index.js', import.meta.url), 'utf8');
  assert.match(source, /config\.sslVerify = sslVerify/);
  assert.doesNotMatch(source, /sslVerify:\s*false/);
  const stop = source.indexOf('return credentialFailure(response)');
  assert.ok(stop > 0 && stop < source.indexOf('return refreshToken(response.config)'));
});

test('only a server UUID survives credential failures; sensitive error text is never returned', async () => {
  const id = 'd75b2db4-2605-47be-a549-a42c7e1a15fa';
  for (const key of ['X-Request-ID', 'x-request-id', 'X-REQUEST-id']) {
    const safe = credentialFailure({
      data: { code: 401, msg: 'Synthetic-password' },
      header: { [key]: id },
    });
    assert.deepEqual(safe, { code: 401, requestId: id });
    let count = 0;
    assert.equal(
      await sendPassword(
        async () => {
          count++;
          return safe;
        },
        { url: '/member/auth/login', data: { mobile: 'example', password: 'Synthetic-password' } },
      ),
      safe,
    );
    assert.equal(count, 1);
  }
  for (const bad of [id + 'x', id + '\n', [id], 'not-an-id', null]) {
    assert.deepEqual(credentialFailure({ statusCode: 502, header: { 'X-Request-ID': bad } }), {
      code: 502,
    });
  }
  assert.deepEqual(credentialFailure({ errMsg: 'timeout' }), { code: -1 });
});

test('plain password Web development opt-in requires exact flag, loopback and same-origin /app-api', () => {
  const options = {
    independentWeb: true,
    development: true,
    origin: 'http://localhost:5173',
    baseUrl: '',
    apiPath: '/app-api',
    flag: 'true',
  };
  assert.equal(allowPlainPassword(options), true);
  assert.equal(
    allowPlainPassword({ ...options, origin: 'http://[::1]:5173', baseUrl: 'http://[::1]:5173' }),
    true,
  );
  for (const patch of [
    { flag: undefined },
    { flag: 'false' },
    { flag: true },
    { flag: 'TRUE' },
    { origin: 'https://localhost.example.invalid' },
    { origin: 'http://127.0.0.1@remote.invalid' },
    { apiPath: '/example' },
    { baseUrl: 'http://localhost:48080' },
    { baseUrl: 'https://remote.invalid' },
  ])
    assert.equal(allowPlainPassword({ ...options, ...patch }), false);
  // Release and non-storefront clients retain their existing, independently enforced HTTPS policy.
  assert.equal(allowPlainPassword({ ...options, development: false }), true);
  assert.equal(allowPlainPassword({ ...options, independentWeb: false }), true);
  assert.equal(
    transportPolicy({ ...options, platform: 'h5', development: false, prodUrl: '' }).allowed,
    false,
  );
});

test('dev opt-in only permits a plaintext request after an explicit successful challenge', async () => {
  const config = { url: '/member/auth/login', data: { mobile: 'example', password: 'synthetic' } };
  for (const [reply, allow, expected] of [
    [{ code: 0, data: { required: false } }, false, null],
    [{ code: 0, data: { required: false } }, true, config.data],
    [{ code: 0, data: { required: true } }, true, { sealedPassword: 'synthetic-jwe' }],
    [{ code: 404 }, true, null],
    [null, true, null],
    [{ code: 0, data: {} }, true, null],
  ]) {
    const calls = [];
    const result = sendPassword(
      async (call) => {
        calls.push(call);
        return reply;
      },
      config,
      async () => ({ sealedPassword: 'synthetic-jwe' }),
      allow,
    );
    if (expected) {
      await result;
    } else {
      await assert.rejects(result);
    }
    assert.equal(calls.length, expected ? 2 : 1);
    assert.equal(calls[0].url, '/member/auth/password-challenge');
    if (expected) {
      assert.deepEqual(calls[1].data, expected);
    }
  }
});

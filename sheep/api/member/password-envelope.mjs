// 采用 JWE 紧凑序列化（RSA-OAEP-256 + A256GCM），不内置密钥，也不用 JavaScript 伪随机数。
// 原生端缺少必要的加密能力时，不模拟 WebCrypto。
function encode(bytes) {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export async function sealPassword(challenge, body, cryptoProvider = globalThis.crypto) {
  const { nonce, kid, publicKey } = challenge;
  if (![nonce, kid, publicKey].every((value) => typeof value === 'string' && value.length > 0)) {
    throw new Error('Invalid password challenge');
  }
  const subtle = cryptoProvider?.subtle;
  if (
    !subtle ||
    typeof TextEncoder !== 'function' ||
    typeof btoa !== 'function' ||
    typeof atob !== 'function' ||
    globalThis.isSecureContext === false
  ) {
    throw new Error('Secure encryption unavailable');
  }
  const encoder = new TextEncoder();
  const header = encode(
    encoder.encode(JSON.stringify({ alg: 'RSA-OAEP-256', enc: 'A256GCM', kid })),
  );
  const rsa = await subtle.importKey(
    'spki',
    Uint8Array.from(atob(publicKey), (c) => c.charCodeAt(0)),
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['wrapKey'],
  );
  if (rsa.algorithm.modulusLength < 2048) {
    throw new Error('Unsupported public key');
  }
  const aes = await subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
  const wrapped = await subtle.wrapKey('raw', aes, rsa, 'RSA-OAEP');
  const iv = cryptoProvider.getRandomValues(new Uint8Array(12));
  const plaintext = encoder.encode(JSON.stringify({ nonce, body }));
  try {
    const output = new Uint8Array(
      await subtle.encrypt(
        {
          name: 'AES-GCM',
          iv,
          additionalData: encoder.encode(header),
          tagLength: 128,
        },
        aes,
        plaintext,
      ),
    );
    return {
      sealedPassword: [
        header,
        encode(new Uint8Array(wrapped)),
        encode(iv),
        encode(output.subarray(0, -16)),
        encode(output.subarray(-16)),
      ].join('.'),
    };
  } finally {
    plaintext.fill(0);
  }
}

const routes = {
  '/member/auth/login': [
    'POST',
    'mobile',
    'password',
    'socialType',
    'socialCode',
    'socialState',
    'captchaVerification',
  ],
  '/member/auth/register': ['POST', 'mobile', 'password', 'code', 'nickname', 'birthday', 'sex'],
  '/member/user/update-password': ['PUT', 'password', 'code'],
  '/member/user/reset-password': ['PUT', 'mobile', 'password', 'code'],
};

// 由调用方注入传输实现，使各端遵守相同的请求约定。
export async function sendPassword(
  request,
  { url, data, custom },
  seal = sealPassword,
  allowPlain = true,
) {
  const [method, ...fields] = routes[url];
  const authenticated = url === '/member/user/update-password';
  const body = {};
  for (const key of fields) {
    if (data[key] !== undefined) {
      body[key] = data[key];
    }
  }
  const options = { credential: true, auth: authenticated, isToken: authenticated };
  const response = await request({
    url: '/member/auth/password-challenge',
    method: 'POST',
    data: { path: url, account: authenticated ? '' : body.mobile },
    custom: { ...options, showError: false, showLoading: false },
  });
  if (response?.code !== 0 && response?.requestId) {
    return response;
  }
  if (response?.code !== 0 || typeof response.data?.required !== 'boolean') {
    throw new Error('Password challenge unavailable');
  }
  // 仅在服务端显式开启迁移窗口时，才允许通过已验证的安全连接发送明文 JSON。
  if (!response.data.required && !allowPlain) {
    throw new Error('Plain password submission disabled');
  }
  const payload = response.data.required ? await seal(response.data, body) : body;
  return request({ url, method, data: payload, custom: { ...custom, ...options } });
}

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source = fs
  .readFileSync(new URL('../pages/chat/util/useWebSocket.js', import.meta.url), 'utf8')
  .replace(/^import .*;$/gm, '')
  .replace('export function', 'function');
const turn = () => new Promise((resolve) => setImmediate(resolve));
test('chat requests a new scoped ticket for each connection and drops stale unmounted work', async () => {
  let grants = 0,
    timer,
    unmount,
    signedIn = true;
  const sockets = [];
  const c = {
    baseUrl: 'https://shop.example',
    websocketPath: '/infra/ws',
    reactive: (x) => x,
    shallowRef: (x) => ({ value: x }),
    getAccessToken: () => signedIn,
    copyValueToTarget: Object.assign,
    onBeforeUnmount: (f) => (unmount = f),
    setInterval() {},
    clearInterval() {},
    setTimeout(f) {
      timer = f;
      return 1;
    },
    clearTimeout() {},
    request: async (cfg) => {
      assert.equal(cfg.url, '/member/auth/channel-ticket');
      assert.equal(cfg.params.audience, 'WS');
      assert.equal(cfg.method, 'POST');
      assert.equal(cfg.custom.isToken, true);
      return { code: 0, data: String(++grants).padStart(32, '0') };
    },
    uni: {
      connectSocket: ({ url }) => {
        const socket = {
          url,
          onOpen(f) {
            this.open = f;
          },
          onMessage() {},
          onClose(f) {
            this.closed = f;
          },
          close() {},
        };
        sockets.push(socket);
        return socket;
      },
    },
  };
  vm.runInNewContext(source, c);
  c.useWebSocket({ url: 'https://ignored.example' });
  await turn();
  assert.equal(new URL(sockets[0].url).origin, 'wss://shop.example');
  assert.deepEqual([...new URL(sockets[0].url).searchParams.keys()], ['ticket']);
  sockets[0].closed();
  timer();
  await turn();
  assert.equal(sockets.length, 2);
  assert.notEqual(sockets[1].url, sockets[0].url);
  sockets[1].closed();
  timer();
  unmount();
  await turn();
  assert.equal(sockets.length, 2);
  signedIn = false;
  c.useWebSocket({});
  await turn();
  assert.equal(grants, 3);
});

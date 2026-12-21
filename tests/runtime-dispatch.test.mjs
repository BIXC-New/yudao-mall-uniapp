import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const withoutImports = (source) => source.replace(/^ *import[\s\S]*?;[ \t]*$/gm, '');

test('弹窗按已登记的方位和别名分发，拒绝其他模式', () => {
  const script = read('sheep/ui/su-popup/su-popup.vue').match(/<script>([\s\S]*?)<\/script>/)[1];
  const popup = new Function(
    'sheep',
    'keypress',
    withoutImports(script).replace('export default', 'return'),
  )({}, {});
  const calls = [];
  const context = Object.fromEntries(
    ['top', 'bottom', 'left', 'right', 'center'].map((name) => [
      name,
      (refresh) => calls.push([name, refresh]),
    ]),
  );
  const run = (mode, refresh) => popup.methods.applyPopupLayout.call(context, mode, refresh);
  assert.equal(run('message', true), true);
  assert.equal(run('share'), true);
  assert.equal(run('dialog'), true);
  assert.equal(run('fullscreen'), false);
  assert.deepEqual(calls, [
    ['top', true],
    ['bottom', false],
    ['center', false],
  ]);
});

test('旧收银台只调用当前平台登记的方式，无效选择不会请求支付', async () => {
  const source = withoutImports(read('sheep/platform/pay.js'))
    .replace('export default class SheepPay', 'class SheepPay')
    .replace(/^export /gm, '');
  const sheep = { $platform: { name: 'H5' } };
  const Pay = new Function(
    'sheep',
    'prepareStorefront',
    'storefrontFailed',
    'storefront',
    source + '\nreturn SheepPay;',
  )(sheep, async () => {}, { value: false }, { value: null });
  const instance = Object.create(Pay.prototype);
  const calls = [];
  instance.alipayPcPay = () => calls.push('alipay_pc');
  instance.walletPay = () => calls.push('wallet');
  instance.payResult = (result) => calls.push(result);
  for (const payment of ['alipay_pc', 'wallet', 'unsupported']) {
    instance.payment = payment;
    await instance.payAction();
  }
  sheep.$platform.name = 'UnknownPlatform';
  instance.payment = 'wallet';
  await instance.payAction();
  assert.deepEqual(calls, ['alipay_pc', 'wallet', 'fail', 'fail']);
});

test('佣金查询失败不输出网络异常并保留合法的零佣金', async () => {
  const source = read('pages/commission/goods.vue');
  const a = source.indexOf('  async function getGoodsList()');
  const b = source.indexOf('\n  onLoad', a);
  const state = { pagination: { list: [], pageSize: 8, pageNo: 1 } };
  const getGoodsList = new Function(
    'state',
    'SpuApi',
    'BrokerageApi',
    'concat',
    'console',
    source.slice(a, b) + '\nreturn getGoodsList;',
  )(
    state,
    {
      async getSpuPage() {
        return { code: 0, data: { list: [{ id: 1 }, { id: 2 }], total: 2 } };
      },
    },
    {
      async getProductBrokeragePrice(id) {
        if (id === 1) {
          throw new Error('Service busy');
        }
        return { code: 0, data: { brokerageMinPrice: 0, brokerageMaxPrice: 0 } };
      },
    },
    (...rows) => rows.flat(),
    { error: assert.fail },
  );
  await getGoodsList();
  assert.equal(state.pagination.list[0].brokerageUnavailable, true);
  assert.equal(state.pagination.list[1].brokerageMinPrice, 0);
  assert.equal(state.pagination.list[1].brokerageMaxPrice, 0);
});

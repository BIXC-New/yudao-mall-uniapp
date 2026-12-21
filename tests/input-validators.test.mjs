import test from 'node:test';
import assert from 'node:assert/strict';
import validators from '../sheep/helper/test.js';

test('收款账号邮箱保留点号、短横线与子域名，限制字段长度', () => {
  assert.equal(validators.email('shop-ops.cn@pay.branch-example.invalid'), true);
  assert.equal(validators.email('shop_cn@example.invalid'), true);
  assert.equal(validators.email('not an email'), false);
  assert.equal(validators.email('a'.repeat(65) + '@example.invalid'), false);
  assert.equal(validators.email('shop@example'), false);
  assert.equal(validators.email(undefined), false);
});

test('通用链接格式兼容既有协议和查询参数', () => {
  assert.equal(validators.url('https://docs.example.invalid/help?lang=en'), true);
  assert.equal(validators.url('http://127.0.0.1:3000'), true);
  assert.equal(validators.url('rtsp://media.example.invalid/live'), true);
  assert.equal(validators.url('ftp://files.example.invalid/docs'), true);
  assert.equal(validators.url('not a link'), false);
});

test('验证码只接受指定长度的十进制数字，保留首位为零', () => {
  assert.equal(validators.code('012345'), true);
  assert.equal(validators.code('0123', 4), true);
  assert.equal(validators.code(1234, 4), true);
  assert.equal(validators.code('0123', 6), false);
  assert.equal(validators.code('0123', 4.5), false);
  assert.equal(validators.code('0123', '4'), false);
  assert.equal(validators.code('12 4', 4), false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chatTextParts } from '../pages/chat/util/message-text.mjs';

test('客服消息以文字保留原始标点、换行和非表情标签', () => {
  const text = '您好\n尺寸 [L]；甲 < 乙 & A > B。 <b>备注</b> Hello 👋';
  const expected = [{ type: 'text', text }];
  assert.deepEqual(chatTextParts(text), expected);
  assert.deepEqual(chatTextParts(JSON.stringify({ text })), expected);
  assert.deepEqual(chatTextParts({ text }), expected);
});

test('仅内置标记生成图片，不从消息中取图片路径', () => {
  assert.deepEqual(
    chatTextParts(JSON.stringify({ text: 'Hi [开心][爱心]\n[未知] Merci', url: '/not-an-emoji' })),
    [
      { type: 'text', text: 'Hi ' },
      { type: 'emoji', text: '[开心]', path: '/static/img/chat/emoji/kaixin.png' },
      { type: 'emoji', text: '[爱心]', path: '/static/img/chat/emoji/aixin.png' },
      { type: 'text', text: '\n[未知] Merci' },
    ],
  );
  assert.deepEqual(
    chatTextParts('[开心][开心]').map((part) => part.type),
    ['emoji', 'emoji'],
  );
});

test('空消息、缺失字段和旧记录不会强制解释为富文本', () => {
  for (const content of [undefined, null, '', 42, { text: 42 }, { text: '' }, '{"text":""}']) {
    assert.deepEqual(chatTextParts(content), []);
  }
  for (const content of ['{"text":', '{"value":"说明"}', '"早上好"']) {
    assert.deepEqual(chatTextParts(content), [{ type: 'text', text: content }]);
  }
});

test('聊天普通消息渲染只绑定原生文字和已登记的图片', () => {
  const source = readFileSync(
    new URL('../pages/chat/components/messageListItem.vue', import.meta.url),
    'utf8',
  );
  const start = source.indexOf('message.contentType === KeFuMessageContentTypeEnum.TEXT');
  const end = source.indexOf('message.contentType === KeFuMessageContentTypeEnum.IMAGE', start);
  const textMessage = source.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(textMessage, /<text v-else>{{ part\.text }}<\/text>/);
  assert.match(textMessage, /\bpart\.type === 'emoji'/);
  assert.match(textMessage, /:src="sheep\.\$url\.cdn\(part\.path\)"/);
  assert.doesNotMatch(textMessage, /v-html|mp-html|rich-text/);
});

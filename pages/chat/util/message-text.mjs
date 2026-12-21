import { emojiList } from './emoji.js';

const emojiPaths = new Map(
  emojiList.map(({ name, file }) => [name, '/static/img/chat/emoji/' + file]),
);

function messageText(content) {
  if (typeof content !== 'string') {
    return typeof content?.text === 'string' ? content.text : '';
  }
  try {
    const message = JSON.parse(content);
    if (typeof message?.text === 'string') {
      return message.text;
    }
  } catch {
    // 兼容旧版纯文本消息，不把聊天内容写到控制台。
  }
  return content;
}

/** 消息内容只作为文本展示，图片地址只取自客户端内置的表情表。 */
export function chatTextParts(content) {
  const text = messageText(content);
  const markers = /\[[^[\]\r\n]+\]/g;
  const parts = [];
  let previous = 0;
  let match;
  while ((match = markers.exec(text)) !== null) {
    const [name] = match;
    const path = emojiPaths.get(name);
    if (!path) {
      continue;
    }
    if (previous < match.index) {
      parts.push({ type: 'text', text: text.slice(previous, match.index) });
    }
    parts.push({ type: 'emoji', text: name, path });
    previous = match.index + name.length;
  }
  if (previous < text.length) {
    parts.push({ type: 'text', text: text.slice(previous) });
  }
  return parts;
}

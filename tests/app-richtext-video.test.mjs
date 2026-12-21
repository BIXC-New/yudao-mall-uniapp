import test from 'node:test';
import assert from 'node:assert/strict';
import { appVideoHtml } from '../uni_modules/mp-html/components/mp-html/app-video-html.mjs';

test('App 富文本视频保留控制项、多源播放、题名和图片参数', () => {
  const html = appVideoHtml(
    {
      id: 'product-demo',
      class: 'align-center',
      controls: 'T',
      poster: 'https://media.example.invalid/poster.jpg?size=1&lang=zh',
      title: '演示：A "M" & B',
      'data-description': '材质介绍',
    },
    [
      'https://media.example.invalid/demo.mp4?chapter=1&lang=zh',
      'https://media.example.invalid/demo.webm',
    ],
    false,
  );
  assert.equal(
    html,
    '<video style="width:100%;height:100%" id="product-demo" class="align-center" controls="T"' +
      ' poster="https://media.example.invalid/poster.jpg?size=1&amp;lang=zh"' +
      ' title="演示：A &quot;M&quot; &amp; B">' +
      '<source src="https://media.example.invalid/demo.mp4?chapter=1&amp;lang=zh">' +
      '<source src="https://media.example.invalid/demo.webm"></video>',
  );
});

test('App 关闭互斥播放时不添加事件；开启时仍通知视频组件', () => {
  const withoutPause = appVideoHtml({}, [], false);
  const withPause = appVideoHtml({}, [], true);
  assert.doesNotMatch(withoutPause, /vplay/);
  assert.match(withPause, /vplay/);
});

// App 端还需用 HTML 承载富文本视频；跟随组件的启用选项保留同组视频互斥播放。
const pauseOtherVideos =
  " onplay=\"this.dispatchEvent(new CustomEvent('vplay',{bubbles:!0}));for(var e=document.getElementsByTagName('video'),t=0;t<e.length;t++)e[t]!=this&&e[t].pause()\"";

const videoAttributes = new Set([
  'id',
  'class',
  'controls',
  'autoplay',
  'loop',
  'muted',
  'poster',
  'preload',
  'playsinline',
  'webkit-playsinline',
  'controlslist',
  'disablepictureinpicture',
  'disableremoteplayback',
  'crossorigin',
  'width',
  'height',
  'title',
  'aria-label',
]);

const htmlAttributeEntities = {
  '&': '&amp;',
  '"': '&quot;',
  "'": '&#39;',
  '<': '&lt;',
  '>': '&gt;',
};

function encodedAttribute(value) {
  return String(value).replace(/[&"'\x3c\x3e]/g, (char) => htmlAttributeEntities[char]);
}

export function appVideoHtml(attributes, sources, pauseVideo) {
  // 仅输出明确支持的属性名，并对每个属性值再次编码，避免解析后的文本影响 HTML 结构。
  const attrs = Object.entries(attributes ?? {})
    .filter(([name, value]) => videoAttributes.has(name) && value)
    .map(([name, value]) => ' ' + name + '="' + encodedAttribute(value) + '"')
    .join('');
  const children = (Array.isArray(sources) ? sources : [])
    .filter((source) => typeof source === 'string' && source)
    .map((source) => '<source src="' + encodedAttribute(source) + '">')
    .join('');
  return (
    '<video style="width:100%;height:100%"' +
    attrs +
    (pauseVideo ? pauseOtherVideos : '') +
    '>' +
    children +
    '</video>'
  );
}

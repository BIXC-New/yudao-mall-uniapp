// 部分小程序环境没有 URL 构造器，需兼容处理。
export function isHttpsDestination(value) {
  return (
    typeof value === 'string' &&
    !/[\s\\\u0000-\u001f\u007f]/u.test(value) &&
    /^https:\/\/(?:[a-z0-9-]+(?:\.[a-z0-9-]+)*|\[[0-9a-f:]+\])(?::[0-9]{1,5})?(?:[/?#]|$)/i.test(
      value,
    )
  );
}

export function webViewDestination(encoded) {
  if (typeof encoded !== 'string') {
    return '';
  }
  try {
    // 部分平台在路由传参时已经解码过一次。
    const value = isHttpsDestination(encoded) ? encoded : decodeURIComponent(encoded);
    return isHttpsDestination(value) ? value : '';
  } catch {
    return '';
  }
}

export function sameOriginReturnUrl(value, origin) {
  if (typeof value !== 'string' || /[\s\\\u0000-\u001f\u007f]/u.test(value)) {
    return '';
  }
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:') &&
      url.origin === origin &&
      !url.username &&
      !url.password
      ? url.href
      : '';
  } catch {
    return '';
  }
}

export function isRichTextLink(value) {
  if (typeof value !== 'string' || /[\s\\\u0000-\u001f\u007f]/u.test(value)) {
    return false;
  }
  return isHttpsDestination(value) || /^#[^#]*$/.test(value) || /^\/pages\//.test(value);
}

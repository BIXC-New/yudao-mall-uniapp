// Cross-platform: some mini-program runtimes do not implement URL.
export function isHttpsDestination(value) {
  return typeof value === 'string' && !/[\s\\\u0000-\u001f\u007f]/u.test(value) &&
    /^https:\/\/(?:[a-z0-9-]+(?:\.[a-z0-9-]+)*|\[[0-9a-f:]+\])(?::[0-9]{1,5})?(?:[/?#]|$)/i.test(value);
}

export function webViewDestination(encoded) {
  if (typeof encoded !== 'string') return '';
  try {
    // Some platforms have already decoded the query parameter.
    const value = isHttpsDestination(encoded) ? encoded : decodeURIComponent(encoded);
    return isHttpsDestination(value) ? value : '';
  } catch {
    return '';
  }
}

export function sameOriginReturnUrl(value, origin) {
  if (typeof value !== 'string' || /[\s\\\u0000-\u001f\u007f]/u.test(value)) return '';
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:') &&
      url.origin === origin && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}

export function isRichTextLink(value) {
  if (typeof value !== 'string' || /[\s\\\u0000-\u001f\u007f]/u.test(value)) return false;
  return isHttpsDestination(value) || /^#[^#]*$/.test(value) || /^\/pages\//.test(value);
}

// 此处不依赖 uni API，便于独立验证浏览器导航。
export const WEB_ROOTS = Object.freeze([
  '/pages/index/index',
  '/pages/index/category',
  '/pages/index/cart',
  '/pages/index/user',
]);

export function normalizeSearch(term) {
  return [...String(term ?? '').trim()].slice(0, 80).join('');
}

export function webCurrentSection(path) {
  const base = String(path || '').split(/[?#]/, 1)[0];
  if (!base || base === '/' || base === WEB_ROOTS[0]) {
    return WEB_ROOTS[0];
  }
  if (base === WEB_ROOTS[1] || base.startsWith('/pages/goods') || base === '/pages/index/search') {
    return WEB_ROOTS[1];
  }
  if (base === WEB_ROOTS[2] || base === '/pages/order/confirm') {
    return WEB_ROOTS[2];
  }
  if (base === WEB_ROOTS[3] || /^\/pages\/(user|order|pay)\//.test(base)) {
    return WEB_ROOTS[3];
  }
  return '';
}

export function webAlipayChannel(channels, desktop) {
  const mode = desktop ? 'alipay_pc' : 'alipay_wap';
  return Array.isArray(channels) && channels.includes(mode) ? mode : '';
}

export function isAlipayRedirect(value) {
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      !url.port &&
      ['openapi.alipay.com', 'openapi-sandbox.dl.alipaydev.com', 'openapi.alipaydev.com'].includes(
        url.hostname,
      )
    );
  } catch {
    return false;
  }
}

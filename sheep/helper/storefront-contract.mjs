export const BOOTSTRAP = '/promotion/mall-storefront/bootstrap';
export const APP_PAGE = '/promotion/mall-storefront/page';
export const pageKeyValid = (value) =>
  typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(value);
export function jsonObject(input) {
  if (typeof input === 'string') {
    try {
      input = JSON.parse(input);
    } catch {
      return null;
    }
  }
  return input && typeof input === 'object' && !Array.isArray(input) ? input : null;
}
export function normalizeDecoration(input) {
  const value = jsonObject(input);
  return value
    ? {
        ...value,
        property: jsonObject(value.property),
        home: jsonObject(value.home),
        user: jsonObject(value.user),
      }
    : null;
}

export const storefrontValid = (value) =>
  !!value &&
  pageKeyValid(value.appKey) &&
  /^[1-9][0-9]{0,18}$/.test(String(value.tenantId)) &&
  (value.decoration == null || !!jsonObject(value.decoration));

export function storefrontScope(tenant, appKey, environment, locale, template) {
  return JSON.stringify([String(tenant), appKey || '', environment, locale, template ?? null]);
}
export function registeredRequestAllowed(url, data) {
  if (/^\/promotion\/(?:diy-template|diy-page)\//.test(url)) {
    return false;
  }
  if (
    /^\/member\/social-user\//.test(url) ||
    /^\/member\/auth\/(?:weixin|create-weixin|wx-|social)/.test(url)
  ) {
    return false;
  }
  if (/^\/pay\/wallet-recharge\/create(?:\?|$)/.test(url)) {
    return false;
  }
  if (/^\/pay\/order\/submit(?:\?|$)/.test(url)) {
    if (data?.channelCode === 'wallet') {
      return Object.keys(data).every((key) => ['id', 'channelCode'].includes(key));
    }
    return (
      data?.channelCode === 'wx_lite' &&
      !!data.id &&
      typeof data.weixinCode === 'string' &&
      !!data.weixinCode.trim() &&
      Object.keys(data).every((key) => ['id', 'channelCode', 'weixinCode'].includes(key))
    );
  }
  return true;
}

// 仅展示前后端都已支持完整支付流程的渠道。
export function storefrontPaymentChannels(response, orderType, platform) {
  if (orderType === 'recharge' || response?.code !== 0) {
    return [];
  }
  const channels = response.data?.channelCodes;
  if (!Array.isArray(channels)) {
    return [];
  }
  const supported = platform === 'WechatMiniProgram' ? ['wx_lite', 'wallet'] : ['wallet'];
  return supported.filter((channel) => channels.includes(channel));
}

export function storefrontShareUrl(link, query, appKey) {
  if (!link || !pageKeyValid(appKey)) {
    return '';
  }
  const [withoutHash, hash] = link.split('#', 2);
  const [path, existing = ''] = withoutHash.split('?', 2);
  const kept = existing.split('&').filter((part) => part && !/^(appKey|spm|pageKey)=/.test(part));
  const parts = [...kept, 'appKey=' + encodeURIComponent(appKey), ...(query ? [query] : [])];
  return path + '?' + parts.join('&') + (hash ? '#' + hash : '');
}

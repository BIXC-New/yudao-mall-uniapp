export const BOOTSTRAP = '/promotion/mall-storefront/bootstrap';
export const APP_PAGE = '/promotion/mall-storefront/page';
export const pageKeyValid = value => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(value);
export function jsonObject(input) {
  if (typeof input === 'string') {
    try { input = JSON.parse(input); } catch { return null; }
  }
  return input && typeof input === 'object' && !Array.isArray(input) ? input : null;
}
export function normalizeDecoration(input) {
  const value = jsonObject(input);
  return value ? { ...value, property: jsonObject(value.property), home: jsonObject(value.home), user: jsonObject(value.user) } : null;
}

export const storefrontValid = value => !!value && pageKeyValid(value.appKey) &&
  /^[1-9][0-9]{0,18}$/.test(String(value.tenantId)) &&
  (value.decoration == null || !!jsonObject(value.decoration));

export function storefrontScope(tenant, appKey, environment, locale, template) {
  return JSON.stringify([String(tenant), appKey || '', environment, locale, template ?? null]);
}
export function registeredRequestAllowed(url, data) {
  if (/^\/promotion\/(?:diy-template|diy-page)\//.test(url)) return false;
  if (/^\/member\/social-user\//.test(url) || /^\/member\/auth\/(?:weixin|create-weixin|wx-|social)/.test(url)) return false;
  if (/^\/pay\/order\/submit(?:\?|$)/.test(url)) return data?.channelCode === 'wallet';
  return true;
}

// Only channels whose complete client + server flow is supported may be displayed.
export function storefrontPaymentChannels(response, orderType) {
  if (orderType === 'recharge' || response?.code !== 0) return [];
  const channels = response.data?.channelCodes;
  return Array.isArray(channels) && channels.includes('wallet') ? ['wallet'] : [];
}

export function storefrontShareUrl(link, query, appKey) {
  if (!link || !pageKeyValid(appKey)) return '';
  const [withoutHash, hash] = link.split('#', 2);
  const [path, existing = ''] = withoutHash.split('?', 2);
  const kept = existing.split('&').filter(part => part && !/^(appKey|spm|pageKey)=/.test(part));
  const parts = [...kept, 'appKey=' + encodeURIComponent(appKey), ...(query ? [query] : [])];
  return path + '?' + parts.join('&') + (hash ? '#' + hash : '');
}

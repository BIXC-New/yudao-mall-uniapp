import { browserCookieMode } from '@/sheep/helper/browser-auth.mjs';
import { getWxEnvVersion } from '@/sheep/helper/env';
import { transportPolicy, isApiPath, allowPlainPassword } from './transport.mjs';

let platform = 'other';
let origin;
let wxStage;
// #ifdef H5
platform = 'h5';
origin = window.location.origin;
// #endif
// #ifdef APP-PLUS
platform = 'app';
// #endif
// #ifdef MP-WEIXIN
platform = 'mp-weixin';
wxStage = getWxEnvVersion();
// #endif

const development =
  import.meta.env.DEV &&
  import.meta.env.MODE === 'development' &&
  process.env.NODE_ENV === 'development';
const policy = transportPolicy({
  development,
  platform,
  origin,
  wxStage,
  devUrl: development ? import.meta.env.SHOPRO_DEV_BASE_URL : undefined,
  trialUrl: import.meta.env.SHOPRO_TRIAL_BASE_URL,
  prodUrl: import.meta.env.SHOPRO_BASE_URL,
  skipVerify: development ? import.meta.env.SHOPRO_DEV_SKIP_SSL_VERIFY : undefined,
});
export const baseUrl = policy.baseUrl;
export const sslVerify = policy.sslVerify;
export const apiPath = import.meta.env.SHOPRO_API_PATH;
export const apiAllowed = policy.allowed && isApiPath(apiPath);
export const allowPlainPasswordSubmission = allowPlainPassword({
  independentWeb: platform === 'h5' && import.meta.env.SHOPRO_WEB_STOREFRONT === '1',
  development,
  origin,
  baseUrl,
  apiPath,
  flag: import.meta.env.SHOPRO_WEB_DEV_PLAINTEXT_PASSWORD,
});
let browserCookieAuth = false;
// #ifdef H5
browserCookieAuth = browserCookieMode({
  flag: import.meta.env.SHOPRO_WEB_BROWSER_AUTH,
  storefront: import.meta.env.SHOPRO_WEB_STOREFRONT,
  origin,
  baseUrl,
  apiPath,
});
// #endif
export { browserCookieAuth };
export const staticUrl = import.meta.env.SHOPRO_STATIC_URL;
export const tenantId = import.meta.env.SHOPRO_TENANT_ID;
export const websocketPath = import.meta.env.SHOPRO_WEBSOCKET_PATH;
export const h5Url = import.meta.env.SHOPRO_H5_URL;

export default {
  baseUrl,
  apiPath,
  staticUrl,
  tenantId,
  websocketPath,
  h5Url,
};

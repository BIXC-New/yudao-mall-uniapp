// 主机名须精确匹配；部分原生 uni-app 环境没有 URL 构造器。
const loopback = /^https?:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::\d{1,5})?(?:\/|$)/i;
const https = /^https:\/\/(?:[a-z0-9.-]+|\[[a-f0-9:]+\])(?::\d{1,5})?(?:\/|$)/i;

export function transportPolicy({
  development,
  platform,
  wxStage,
  origin,
  devUrl,
  trialUrl,
  prodUrl,
  skipVerify,
}) {
  const web = platform === 'h5';
  const local =
    development === true &&
    ((web && loopback.test(origin)) ||
      platform === 'app' ||
      (platform === 'mp-weixin' && wxStage === 'develop'));
  const baseUrl = local ? devUrl : wxStage === 'trial' ? trialUrl || prodUrl : prodUrl;
  const toLoopback = local && loopback.test(baseUrl);
  const pageSecure = !web || https.test(origin) || local;
  const validBase =
    typeof baseUrl === 'string' &&
    !/[\s\\?#]/.test(baseUrl) &&
    (https.test(baseUrl) || toLoopback || (web && baseUrl === ''));
  return {
    baseUrl,
    allowed: pageSecure && validBase,
    // 不采用调用者传入的覆盖值；只有本地 App 构建可显式放宽此限制。
    sslVerify: !(platform === 'app' && toLoopback && validBase && skipVerify === '1'),
  };
}

export const isApiPath = (path) =>
  typeof path === 'string' && /^\/(?![\/\\])/.test(path) && !/[\r\n\\]/.test(path);

// 兼容旧目录模块不带前导斜杠的 promotion/... 路径。
export const isApiRoute = (path) =>
  typeof path === 'string' &&
  (isApiPath(path) || (/^[a-z0-9_-]+\//i.test(path) && !/[\r\n\\]/.test(path)));

// 此开关只对本地网页开发服务生效，正式构建不生效。
export function allowPlainPassword({
  independentWeb,
  development,
  origin,
  baseUrl,
  apiPath,
  flag,
}) {
  if (!independentWeb || development !== true) {
    return true;
  } // retain existing HTTPS migration policy
  return (
    flag === 'true' &&
    loopback.test(origin) &&
    (baseUrl === '' || baseUrl === origin) &&
    apiPath === '/app-api'
  );
}

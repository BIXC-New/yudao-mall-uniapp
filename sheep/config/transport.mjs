// Keep the hostname check exact; native uni-app runtimes need not expose URL().
const loopback = /^https?:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::\d{1,5})?(?:\/|$)/i;
const https = /^https:\/\/(?:[a-z0-9.-]+|\[[a-f0-9:]+\])(?::\d{1,5})?(?:\/|$)/i;

export function transportPolicy({ development, platform, wxStage, origin, devUrl, trialUrl, prodUrl, skipVerify }) {
  const web = platform === 'h5';
  const local = development === true && (
    (web && loopback.test(origin)) || platform === 'app' ||
    (platform === 'mp-weixin' && wxStage === 'develop')
  );
  const baseUrl = local ? devUrl : wxStage === 'trial' ? trialUrl || prodUrl : prodUrl;
  const toLoopback = local && loopback.test(baseUrl);
  const pageSecure = !web || https.test(origin) || local;
  const validBase = typeof baseUrl === 'string' && !/[\s\\?#]/.test(baseUrl) &&
    (https.test(baseUrl) || toLoopback || (web && baseUrl === ''));
  return {
    baseUrl,
    allowed: pageSecure && validBase,
    // A caller-supplied override is never trusted. Only the local App build can opt out.
    sslVerify: !(platform === 'app' && toLoopback && validBase && skipVerify === '1'),
  };
}

export const isApiPath = (path) => typeof path === 'string' && /^\/(?![\/\\])/.test(path) &&
  !/[\r\n\\]/.test(path);

// Older catalog modules use 'promotion/...' while other modules use '/promotion/...'.
export const isApiRoute = (path) => typeof path === 'string' &&
  (isApiPath(path) || (/^[a-z0-9_-]+\//i.test(path) && !/[\r\n\\]/.test(path)));

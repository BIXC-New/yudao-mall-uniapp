// Only the independently installed storefront may use the server-side cookie.
export function browserCookieMode({ flag, storefront, origin, baseUrl, apiPath }) {
  if (flag !== 'true' || storefront !== '1' || apiPath !== '/app-api') return false;
  try {
    const page = new URL(origin);
    return page.protocol === 'https:' && page.origin === origin &&
      (baseUrl === '' || baseUrl === origin);
  } catch {
    return false;
  }
}

const cookieRoutes = new Set([
  '/member/auth/login', '/member/auth/register', '/member/auth/sms-login',
  '/member/auth/social-login', '/member/auth/weixin-mini-app-login',
  '/member/auth/refresh-token', '/member/auth/logout',
]);

export const isBrowserAuthRequest = (method, url) =>
  method?.toUpperCase() === 'POST' && cookieRoutes.has(url);

// Serialize rotation and logout so a late Set-Cookie cannot undo the browser logout.
export function createBrowserCookieFlow() {
  let pendingIssue;
  let pendingLogout;
  return {
    get loggingOut() { return !!pendingLogout; },
    issue(send) {
      if (pendingLogout) return Promise.resolve({ code: 401 });
      if (pendingIssue) return Promise.resolve({ code: 409 });
      const result = Promise.resolve().then(send).finally(() => { pendingIssue = undefined; });
      pendingIssue = result;
      return result;
    },
    logout(send) {
      if (pendingLogout) return pendingLogout;
      const finishIssue = pendingIssue?.catch(() => {});
      const result = Promise.resolve(finishIssue).then(send).finally(() => { pendingLogout = undefined; });
      pendingLogout = result;
      return result;
    },
  };
}

export const browserCookieFlow = createBrowserCookieFlow();

export function withBrowserAuthLock(locks, action) {
  if (typeof locks?.request !== 'function') return action();
  return locks.request('storefront-auth', action);
}

export function browserSessionChanged(authorization, current) {
  if (typeof authorization !== 'string') return false;
  const sent = authorization.replace(/^Bearer +/i, '');
  return !!sent && sent !== current;
}

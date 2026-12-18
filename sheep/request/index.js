import { privateSession } from '@/sheep/helper/private-session.mjs';
/**
 * Shopro-request
 * @description api模块管理，loading配置，请求拦截，错误处理
 */

import { gateAction, isCatalogRead } from '@/sheep/helper/age-policy.mjs';
import Request from 'luch-request';
import { getLocaleHeaders, localizeServerMessage, t, waitForMallLocale } from '@/sheep/i18n';
import {
  apiAllowed,
  apiPath,
  baseUrl,
  browserCookieAuth,
  sslVerify,
  tenantId,
} from '@/sheep/config';
import $store from '@/sheep/store';
import $platform from '@/sheep/platform';
import { showAuthModal } from '@/sheep/hooks/useModal';
import AuthUtil from '@/sheep/api/member/auth';
import { credentialFailure } from './credential-result.mjs';
import { isLoginCaptchaRoute } from '@/sheep/api/member/login-captcha-contract.mjs';
import { isApiRoute } from '@/sheep/config/transport.mjs';
import {
  browserCookieFlow,
  isBrowserAuthRequest,
  browserSessionChanged,
  withBrowserAuthLock,
} from '@/sheep/helper/browser-auth.mjs';
import {
  currentStorefrontLocator,
  ensureStorefront,
  storefront,
  storefrontFailed,
  storefrontHeaders,
} from '@/sheep/helper/storefront';
import { BOOTSTRAP, registeredRequestAllowed } from '@/sheep/helper/storefront-contract.mjs';
import { getTerminal } from '@/sheep/helper/const';

function handleGate(config, code) {
  const user = $store('user');
  const action = gateAction(config?.url, code, user.isLogin, config?.method);
  if (!action) {
    return false;
  }
  const modal = $store('modal');
  if (action === 'LOGIN' && !modal.auth) {
    modal.auth = 'smsLogin';
  }
  return true;
}

const options = {
  // 显示操作成功消息 默认不显示
  showSuccess: false,
  // 成功提醒 默认使用后端返回值
  successMsg: '',
  // 显示失败消息 默认显示
  showError: true,
  // 失败提醒 默认使用后端返回信息
  errorMsg: '',
  // 显示请求时loading模态框 默认显示
  showLoading: true,
  // loading提醒文字
  loadingMsg: '加载中',
  // 需要授权才能请求 默认放开
  auth: false,
  // 是否传递 token
  isToken: true,
};

// Loading全局实例
let LoadingInstance = {
  target: null,
  count: 0,
};

/**
 * 关闭loading
 */
function closeLoading() {
  if (LoadingInstance.count > 0) LoadingInstance.count--;
  if (LoadingInstance.count === 0) uni.hideLoading();
}

/**
 * @description 请求基础配置 可直接使用访问自定义请求
 */
const http = new Request({
  baseURL: baseUrl + apiPath,
  timeout: 8000,
  method: 'GET',
  header: {
    Accept: 'text/json',
    'Content-Type': 'application/json;charset=UTF-8',
    platform: $platform.name,
  },
  // #ifdef APP-PLUS
  sslVerify,
  // #endif
  // #ifdef H5
  // 跨域请求时是否携带凭证（cookies）仅H5支持（HBuilderX 2.6.15+）
  withCredentials: false,
  // #endif
  custom: options,
});

/**
 * @description 请求拦截器
 */
http.interceptors.request.use(
  async (config) => {
    if (!apiAllowed || config.baseURL !== baseUrl + apiPath || !isApiRoute(config.url)) {
      uni.showToast({ title: t('请使用安全连接'), icon: 'none' });
      return Promise.reject();
    }
    if (config.url !== BOOTSTRAP) {
      await prepareStorefront();
      if (
        storefrontFailed.value ||
        (storefront.value && !registeredRequestAllowed(config.url, config.data))
      ) {
        return Promise.reject({ code: 403 });
      }
    }
    // #ifdef APP-PLUS
    config.sslVerify = sslVerify;
    // #endif
    if (!config.custom.skipMallLocale) {
      await waitForMallLocale();
    }
    if (config.url !== BOOTSTRAP) {
      $store('user').detachIfChanged();
      if (
        privateSession().detached() &&
        ['/member/auth/refresh-token', '/member/auth/logout'].includes(config.url)
      ) {
        return Promise.reject({ code: 401 });
      }
      if (
        config.custom.sessionEpoch != null &&
        !privateSession().valid(config.custom.sessionEpoch)
      ) {
        return Promise.reject({ code: 401 });
      }
      config.custom.sessionEpoch = privateSession().epoch();
      if (!privateSession().valid(config.custom.sessionEpoch)) {
        return Promise.reject({ code: 401 });
      }
    }
    // 自定义处理【auth 授权】：必须登录的接口，则跳出 AuthModal 登录弹窗
    if (config.custom.auth && !$store('user').isLogin) {
      showAuthModal();
      return Promise.reject();
    }

    // 自定义处理【loading 加载中】：如果需要显示 loading，则显示 loading
    if (config.custom.showLoading) {
      LoadingInstance.count++;
      LoadingInstance.count === 1 &&
        uni.showLoading({
          title: t(config.custom.loadingMsg),
          mask: true,
          fail: () => {
            uni.hideLoading();
          },
        });
    }

    // 增加 token 令牌、terminal 终端、tenant 租户的请求头
    const token = config.custom.isToken ? getAccessToken() : undefined;
    if (token) {
      config.header['Authorization'] = token;
    }
    config.header['terminal'] = getTerminal();

    if (browserCookieAuth && isBrowserAuthRequest(config.method, config.url)) {
      config.header['X-Browser-Auth'] = '1';
      // #ifdef H5
      config.withCredentials = true;
      // #endif
    }

    config.header['Accept'] = '*/*';
    Object.assign(config.header, getLocaleHeaders());
    if (config.url !== BOOTSTRAP) {
      config.header['tenant-id'] = getTenantId();
      Object.assign(config.header, storefrontHeaders());
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

/**
 * @description 响应拦截器
 */
http.interceptors.response.use(
  (response) => {
    if (response.config.url === BOOTSTRAP) {
      return response.data;
    }
    // AJ 验证码响应使用独立的一次性数据封装。
    if (!privateSession().valid(response.config.custom.sessionEpoch)) {
      if (response.config.custom.credential) {
        delete response.config.data;
      }
      response.config.custom.showLoading && closeLoading();
      return { code: 409, sessionChanged: true };
    }
    if (isLoginCaptchaRoute(response.config.url)) {
      delete response.config.data;
      return response.data;
    }
    if (response.config.custom.credential) {
      delete response.config.data;
      // 一次性凭据即使收到 401，也不能进入刷新重试队列。
      if (response.data?.code !== 0) {
        response.config.custom.showLoading && closeLoading();
        return credentialFailure(response);
      }
    }
    // 约定：如果是 /auth/ 下的 URL 地址，并且返回了 accessToken 说明是登录相关的接口，则自动设置登陆令牌
    if (
      response.config.url !== '/member/auth/password-challenge' &&
      response.config.url.indexOf('/member/auth/') >= 0 &&
      response.data?.data?.accessToken
    ) {
      const rotation = response.config.url === '/member/auth/refresh-token';
      if (browserCookieAuth) {
        delete response.data.data.refreshToken;
        if (!browserCookieFlow.loggingOut) {
          $store('user').setToken(response.data.data.accessToken, '', rotation);
        }
      } else {
        $store('user').setToken(
          response.data.data.accessToken,
          response.data.data.refreshToken,
          rotation,
        );
      }
    }

    // 自定处理【loading 加载中】：如果需要显示 loading，则关闭 loading
    response.config.custom.showLoading && closeLoading();

    // 自定义处理【error 错误提示】：如果需要显示错误提示，则显示错误提示
    if (response.data.code !== 0) {
      if (
        response.data.code === 401 &&
        isCatalogRead(response.config.url, response.config.method)
      ) {
        return { code: 401 };
      }
      if (handleGate(response.config, response.data.code)) {
        return { code: response.data.code };
      }
      if (response.data.code === 401 && !getAccessToken()) {
        return { code: 401 };
      }
      // 特殊：如果 401 错误码，则跳转到登录页 or 刷新令牌
      if (response.data.code === 401 && !response.config.custom.skipMallLocale) {
        return refreshToken(response.config);
      }
      // 特殊：处理分销用户绑定失败的提示
      if ((response.data.code + '').includes('1011007')) {
        console.error('分销用户绑定失败');
      } else if (response.config.custom.showError) {
        // 错误提示
        uni.showToast({
          title: localizeServerMessage(response.data.msg, '操作失败，请稍后再试'),
          icon: 'none',
          mask: true,
        });
      }
    }

    // 自定义处理【showSuccess 成功提示】：如果需要显示成功提示，则显示成功提示
    if (
      response.config.custom.showSuccess &&
      response.config.custom.successMsg !== '' &&
      response.data.code === 0
    ) {
      uni.showToast({
        title: t(response.config.custom.successMsg),
        icon: 'none',
      });
    }

    // 返回结果：包括 code + data + msg
    return Promise.resolve(response.data);
  },
  (error) => {
    const userStore = $store('user');
    const isLogin = userStore.isLogin;
    let errorMessage = t('网络请求出错');
    if (error !== undefined) {
      switch (error.statusCode) {
        case 400:
          errorMessage = t('请求错误');
          break;
        case 401:
          errorMessage = isLogin ? t('您的登陆已过期') : t('请先登录');
          // 正常情况下，后端不会返回 401 错误，所以这里不处理 handleAuthorized
          break;
        case 403:
          errorMessage = t('拒绝访问');
          break;
        case 404:
          errorMessage = t('请求出错');
          break;
        case 408:
          errorMessage = t('请求超时');
          break;
        case 429:
          errorMessage = t('请求频繁, 请稍后再访问');
          break;
        case 500:
          errorMessage = t('服务器开小差啦,请稍后再试~');
          break;
        case 501:
          errorMessage = t('服务未实现');
          break;
        case 502:
          errorMessage = t('网络错误');
          break;
        case 503:
          errorMessage = t('服务不可用');
          break;
        case 504:
          errorMessage = t('网络超时');
          break;
        case 505:
          errorMessage = t('HTTP 版本不受支持');
          break;
      }
      if (error.errMsg?.includes('timeout')) {
        errorMessage = t('请求超时');
      }
      // #ifdef H5
      if (error.errMsg?.includes('Network')) {
        errorMessage = window.navigator.onLine ? t('服务器异常') : t('请检查您的网络连接');
      }
      // #endif
    }

    if (error?.config?.url === BOOTSTRAP) {
      return { code: error.statusCode || 503 };
    }
    if (error?.config && !privateSession().valid(error.config.custom.sessionEpoch)) {
      if (error.config.custom.credential) {
        delete error.config.data;
      }
      error.config.custom.showLoading && closeLoading();
      return { code: 409, sessionChanged: true };
    }
    if (error && error.config) {
      if (error.config.custom.credential) {
        delete error.config.data;
        error.config.custom.showLoading && closeLoading();
        return credentialFailure(error);
      }
      const code = error.data?.code ?? error.statusCode;
      if (code === 401 && isCatalogRead(error.config.url, error.config.method)) {
        error.config.custom.showLoading && closeLoading();
        return { code: 401 };
      }
      if (handleGate(error.config, code)) {
        error.config.custom.showLoading && closeLoading();
        return { code: error.data?.code ?? error.statusCode };
      }
      if (error.config.custom.showError) {
        uni.showToast({
          title: localizeServerMessage(error.data?.msg, errorMessage),
          icon: 'none',
          mask: true,
        });
      }
      error.config.custom.showLoading && closeLoading();
    }

    return false;
  },
);

// Axios 无感知刷新令牌，参考 https://www.dashingdog.cn/article/11 与 https://segmentfault.com/a/1190000020210980 实现
let requestList = []; // 请求队列
let isRefreshToken = false; // 是否正在刷新中
const refreshToken = async (config) => {
  // 如果当前已经是 refresh-token 的 URL 地址，并且还是 401 错误，说明是刷新令牌失败了，直接返回 Promise.reject(error)
  if (config.url.indexOf('/member/auth/refresh-token') >= 0) {
    return Promise.reject('error');
  }

  if (browserCookieAuth && browserCookieFlow.loggingOut) {
    return { code: 401 };
  }
  if (config.custom?.authRefreshAttempted) {
    return handleAuthorized();
  }

  // 只有刷新成功才能重试，且每个请求最多重试一次。
  function retryWithFreshToken() {
    return request({
      ...config,
      header: { ...config.header, Authorization: 'Bearer ' + getAccessToken() },
      custom: { ...config.custom, authRefreshAttempted: true },
    });
  }

  // 如果未认证，并且未进行刷新令牌，说明可能是访问令牌过期了
  if (!isRefreshToken) {
    // 1. 如果获取不到刷新令牌，则只能执行登出操作
    const refreshToken = getRefreshToken();
    if (!browserCookieAuth && !refreshToken) {
      return handleAuthorized();
    }
    // 只有真正发起刷新时才标记刷新中，避免无刷新令牌时状态一直卡住，后续 401 不再弹登录框
    // https://github.com/yudaocode/yudao-mall-uniapp/issues/38
    isRefreshToken = true;
    // 2. 进行刷新访问令牌
    try {
      const refresh = async () => {
        if (browserCookieAuth && browserCookieFlow.loggingOut) {
          return { code: 401 };
        }
        // 新令牌可能属于另一用户，不得重放原有请求队列。
        if (
          browserCookieAuth &&
          browserSessionChanged(config.header?.Authorization, getAccessToken())
        ) {
          return { sessionChanged: true };
        }
        return AuthUtil.refreshToken(refreshToken);
      };
      const refreshTokenResult = browserCookieAuth
        ? await withBrowserAuthLock(globalThis.navigator?.locks, refresh)
        : await refresh();
      if (
        refreshTokenResult?.sessionChanged ||
        (browserCookieAuth && browserCookieFlow.loggingOut)
      ) {
        requestList.forEach((cb) => cb(false));
        return { code: 401 };
      }
      if (refreshTokenResult?.code !== 0 || !refreshTokenResult?.data?.accessToken) {
        // 如果刷新不成功，直接抛出 e 触发 2.2 的逻辑
        // noinspection ExceptionCaughtLocallyJS
        throw new Error('刷新令牌失败');
      }
      // 2.1 刷新成功，则回放队列的请求 + 当前请求
      requestList.forEach((cb) => cb(true));
      return retryWithFreshToken();
    } catch (e) {
      // 为什么需要 catch 异常呢？刷新失败时，请求因为 Promise.reject 触发异常。
      // 刷新失败后不能用已过期的令牌重试排队请求。
      requestList.forEach((cb) => cb(false));
      // 提示是否要登出。即不回放当前请求！不然会形成递归
      return handleAuthorized();
    } finally {
      requestList = [];
      isRefreshToken = false;
    }
  } else {
    // 添加到队列，等待刷新获取到新的令牌
    return new Promise((resolve, reject) => {
      requestList.push((refreshed) => {
        if (refreshed) {
          resolve(retryWithFreshToken());
        } else {
          reject({ code: 401, msg: t('您的登陆已过期') });
        }
      });
    });
  }
};

/**
 * 处理 401 未登录的错误
 */
const handleAuthorized = () => {
  const userStore = $store('user');
  userStore.logout(true);
  showAuthModal();
  // 登录超时
  return Promise.reject({
    code: 401,
    msg: userStore.isLogin ? t('您的登陆已过期') : t('请先登录'),
  });
};

/** 获得访问令牌 */
export const getAccessToken = () => {
  return privateSession().token();
};

/** 获得刷新令牌 */
export const getRefreshToken = () => {
  return browserCookieAuth || !privateSession().token()
    ? undefined
    : uni.getStorageSync('refresh-token');
};

/** 获得租户编号 */
export const getTenantId = () => {
  return storefront.value?.tenantId ?? (privateSession().tenant() || tenantId);
};

export const prepareStorefront = () =>
  ensureStorefront(request, (binding) => {
    $store('user').detachIfChanged();
    if (String(getTenantId()) !== String(binding.tenantId)) {
      $store('user').setToken();
    }
    privateSession().activate(binding.tenantId);
  });

export const refreshStorefrontDecoration = () => {
  const { mini, miniAppId } = currentStorefrontLocator();
  return request({
    url: BOOTSTRAP,
    method: 'GET',
    params: mini ? { miniAppId } : { appKey: storefront.value.appKey },
    custom: { skipMallLocale: true, isToken: false, showLoading: false, showError: false },
  });
};

// 仅使当前会话失效，不清除新标签页的存储；刷新页面后再进入新会话。
// #ifdef H5
if (typeof window !== 'undefined') {
  const syncSession = () => $store('user').detachIfChanged();
  window.addEventListener('storage', syncSession);
  window.addEventListener('pageshow', syncSession);
}
// #endif

const request = (config) => {
  if (config.url !== BOOTSTRAP && config.method && config.method.toUpperCase() !== 'GET') {
    config = { ...config, custom: { sessionEpoch: privateSession().epoch(), ...config.custom } };
  }
  if (!browserCookieAuth || !isBrowserAuthRequest(config.method, config.url)) {
    return http.middleware(config);
  }
  if (config.url === '/member/auth/logout') {
    return browserCookieFlow.logout(() =>
      withBrowserAuthLock(globalThis.navigator?.locks, async () => {
        const result = await http.middleware(config);
        if (result?.code === 0) {
          await $store('user').logout();
        } else if (result?.code) {
          uni.showToast({ title: t('操作失败，请稍后再试'), icon: 'none' });
        }
        return result;
      }),
    );
  }
  return browserCookieFlow.issue(() => http.middleware(config));
};

export default request;

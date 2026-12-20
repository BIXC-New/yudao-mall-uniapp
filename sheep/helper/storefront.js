import { shallowRef } from 'vue';
import { isHttpsDestination } from './safe-navigation.mjs';
import { getWxEnvVersion } from './env';
import { BOOTSTRAP, pageKeyValid, storefrontValid } from './storefront-contract.mjs';

export const storefront = shallowRef(null);
export const storefrontFailed = shallowRef(false);
export const storefrontHeaders = () =>
  storefront.value ? { 'X-Mall-App': storefront.value.appKey } : {};
export const storefrontEnvironment = () => import.meta.env.MODE + ':' + getWxEnvVersion();

// App 和微信二维码也可以传入商城键；空值或冲突不得改走默认入口。
let launchKey;
export function selectStorefrontEntry(query = {}) {
  if (query.appKey != null) {
    launchKey = String(query.appKey);
  } else if (query.scene) {
    try {
      for (const part of decodeURIComponent(query.scene).split('&')) {
        const [name, value] = part.split('=');
        if (name === 'appKey') {
          launchKey = value || '';
          break;
        }
      }
    } catch {
      // 无法解析的二维码不能用来选择应用。
      launchKey = '';
    }
  }
}

let selection;
let running;
let settled;
export const canRetryStorefront = shallowRef(false);
export function failStorefront(code) {
  storefrontFailed.value = true;
  canRetryStorefront.value = !code || code === 408 || (code >= 500 && code < 600);
}

// 临时失败必须显式重试；恢复过程中不得切换到默认商城，
// 也不能接受已变更的应用绑定。
export function retryStorefront() {
  if (!running && canRetryStorefront.value) {
    canRetryStorefront.value = false;
    settled = false;
  }
}
export const currentStorefrontLocator = () => locator();
function locator() {
  if (selection) {
    return selection;
  }
  let appKey = launchKey ?? import.meta.env.SHOPRO_MALL_APP_KEY;
  let miniAppId;
  let mini = false;
  // #ifdef H5
  const url = new URLSearchParams(window.location.search);
  if (url.has('appKey')) {
    appKey = url.get('appKey');
  } else if (!appKey) {
    // 仅恢复当前历史记录；同一标签页中新开的无键地址必须走默认应用。
    appKey = window.history?.state?.mxStorefrontKey;
  }
  // #endif
  // #ifdef MP-WEIXIN
  mini = true;
  try {
    miniAppId = uni.getAccountInfoSync()?.miniProgram?.appId;
  } catch {
    /* fail closed */
  }
  // #endif
  const specified = typeof appKey === 'string' && appKey !== '';
  // 显式传入空的应用标识视为无效，不回退到旧商城入口。
  let emptySelector = launchKey === '';
  // #ifdef H5
  emptySelector ||= url.has('appKey') && !specified;
  // #endif
  selection = {
    mini,
    miniAppId,
    appKey: specified ? appKey : undefined,
    required: mini || specified || emptySelector,
    emptySelector,
    conflictingMiniKey:
      mini &&
      launchKey != null &&
      !!import.meta.env.SHOPRO_MALL_APP_KEY &&
      launchKey !== import.meta.env.SHOPRO_MALL_APP_KEY,
  };
  return selection;
}

export function ensureStorefront(send, activate) {
  const source = locator();
  if (!source.required) {
    return Promise.resolve(null);
  }
  if (settled) {
    return Promise.resolve(storefront.value);
  }
  if (running) {
    return running;
  }
  running = Promise.resolve()
    .then(async () => {
      if (
        source.emptySelector ||
        source.conflictingMiniKey ||
        (source.mini && !source.miniAppId) ||
        (source.appKey && !pageKeyValid(source.appKey))
      ) {
        storefrontFailed.value = true;
        return null;
      }
      const reply = await send({
        url: BOOTSTRAP,
        method: 'GET',
        params: source.mini ? { miniAppId: source.miniAppId } : { appKey: source.appKey },
        custom: { skipMallLocale: true, isToken: false, showLoading: false, showError: false },
      });
      if (
        reply?.code === 0 &&
        storefrontValid(reply.data) &&
        (!source.appKey || source.appKey === reply.data.appKey)
      ) {
        if (
          storefront.value &&
          (storefront.value.appKey !== reply.data.appKey ||
            String(storefront.value.tenantId) !== String(reply.data.tenantId))
        ) {
          failStorefront(403);
          return null;
        }
        activate(reply.data);
        storefrontFailed.value = false;
        storefront.value = reply.data;
        // #ifdef H5
        const rememberEntry = () => {
          const history = window.history;
          if (history && history.state?.mxStorefrontKey !== reply.data.appKey) {
            try {
              history.replaceState({ ...history.state, mxStorefrontKey: reply.data.appKey }, '');
            } catch {
              // 隐私模式或页面退出时仍保持当前会话的应用绑定。
            }
          }
        };
        rememberEntry();
        window.addEventListener?.('pagehide', rememberEntry, { once: true });
        // #endif
        return reply.data;
      }
      failStorefront(reply?.code === 0 ? 403 : reply?.code);
      return null;
    })
    .catch(() => {
      failStorefront(503);
      return null;
    })
    .finally(() => {
      settled = true;
      running = undefined;
    });
  return running;
}

export function storefrontShareBase(configured) {
  let target = isHttpsDestination(configured) ? configured : '';
  // #ifdef H5
  if (!target) {
    target = window.location.origin + '/pages/index/index';
  }
  // #endif
  return target;
}

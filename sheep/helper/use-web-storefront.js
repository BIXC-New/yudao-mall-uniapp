// 非网页端不挂载商城网页专用界面，也不注册其订阅。
import { ref, onUnmounted } from 'vue';
import { onHide, onShow } from '@dcloudio/uni-app';

export function isWebStorefront() {
  let enabled = false;
  // #ifdef H5
  enabled = import.meta.env.SHOPRO_WEB_STOREFRONT === '1';
  // #endif
  return enabled;
}

export function onWebLocaleRefresh(refresh) {
  if (!isWebStorefront()) {
    return;
  }
  let current = false;
  const call = () => {
    if (current) {
      Promise.resolve()
        .then(refresh)
        .catch(() => {});
    }
  };
  uni.$on('mxcloud:web-locale', call);
  onShow(() => {
    current = true;
  });
  onHide(() => {
    current = false;
  });
  onUnmounted(() => uni.$off('mxcloud:web-locale', call));
}

// 桌面布局共用同一个断点，原生端不加载桌面布局。
export function useWebDesktop() {
  const desktop = ref(false);
  // #ifdef H5
  if (isWebStorefront() && typeof window !== 'undefined' && window.matchMedia) {
    const media = window.matchMedia('(min-width: 920px)');
    const sync = () => {
      desktop.value = media.matches;
    };
    sync();
    media.addEventListener('change', sync);
    onUnmounted(() => media.removeEventListener('change', sync));
  }
  // #endif
  return desktop;
}

// 跨越网页支付断点时重新按设备选择支付宝产品，不改动原订单的渠道。
export function onPaymentViewportChange(refresh) {
  // #ifdef H5
  const media = typeof window === 'undefined' ? null : window.matchMedia?.('(min-width: 920px)');
  if (media?.addEventListener) {
    media.addEventListener('change', refresh);
    onUnmounted(() => media.removeEventListener('change', refresh));
  }
  // #endif
}

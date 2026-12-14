// Non-web builds never mount or subscribe to storefront-only UI.
import { onUnmounted } from 'vue';
import { onHide, onShow } from '@dcloudio/uni-app';

export function isWebStorefront() {
  let enabled = false;
  // #ifdef H5
  enabled = import.meta.env.SHOPRO_WEB_STOREFRONT === '1';
  // #endif
  return enabled;
}

export function onWebLocaleRefresh(refresh) {
  if (!isWebStorefront()) return;
  let current = false;
  const call = () => {
    if (current) Promise.resolve().then(refresh).catch(() => {});
  };
  uni.$on('mxcloud:web-locale', call);
  onShow(() => { current = true; });
  onHide(() => { current = false; });
  onUnmounted(() => uni.$off('mxcloud:web-locale', call));
}

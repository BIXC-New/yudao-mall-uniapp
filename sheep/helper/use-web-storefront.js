// Non-web builds never mount or subscribe to storefront-only UI.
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

// Desktop layouts share a single breakpoint and never load in the native builds.
export function useWebDesktop() {
  const desktop = ref(false);
  // #ifdef H5
  if (isWebStorefront() && typeof window !== 'undefined' && window.matchMedia) {
    const media = window.matchMedia('(min-width: 920px)');
    const sync = () => { desktop.value = media.matches; };
    sync();
    media.addEventListener('change', sync);
    onUnmounted(() => media.removeEventListener('change', sync));
  }
  // #endif
  return desktop;
}

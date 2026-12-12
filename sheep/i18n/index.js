import { shallowRef } from 'vue';
import dayjs from 'dayjs';
import 'dayjs/locale/zh-cn';
import 'dayjs/locale/ja';
import 'dayjs/locale/fr';
import ja from './ja.json';
import fr from './fr.json';
import englishMessages from './en.json';

export const DEFAULT_LOCALE = 'zh-CN';
export const LOCALE_STORAGE_KEY = 'mall-locale';
export const LOCALES = [
  { value: 'zh-CN', label: '简体中文' },
  { value: 'en', label: 'English', messages: englishMessages },
  { value: 'ja', label: '日本語', messages: ja },
  { value: 'fr', label: 'Français', messages: fr },
];

const locale = shallowRef(DEFAULT_LOCALE);
let mallLocale = DEFAULT_LOCALE;
let previewLocale;
let pendingMallLocale;

const isSupported = (value) => LOCALES.some((language) => language.value === value);

export function preferredLocale() {
  const saved = uni.getStorageSync(LOCALE_STORAGE_KEY);
  return isSupported(saved) ? saved : undefined;
}

function applyPreferredLocale() {
  applyLocale(previewLocale || preferredLocale() || mallLocale);
}

export function loadMallLocale(load) {
  if (!pendingMallLocale) {
    pendingMallLocale = Promise.resolve()
      .then(load)
      .then((value) => {
        if (value !== undefined) {
          mallLocale = isSupported(value) ? value : DEFAULT_LOCALE;
        }
        applyPreferredLocale();
      })
      .finally(() => {
        pendingMallLocale = undefined;
      });
  }
  return pendingMallLocale;
}

export function waitForMallLocale() {
  return pendingMallLocale;
}

export function getLocaleHeaders() {
  const headers = { 'Accept-Language': getLocale() };
  const override = previewLocale || preferredLocale();
  if (override) {
    headers['X-Mall-Language'] = override;
  }
  return headers;
}

export function getLocale() {
  return locale.value;
}

function applyLocale(value) {
  locale.value = value;
  const nativeLocale = value === 'zh-CN' ? 'zh-Hans' : value;
  uni.setLocale?.(nativeLocale);
  // #ifdef H5
  document.documentElement.lang = value;
  // #endif
  dayjs.locale(value === 'zh-CN' ? 'zh-cn' : value);
}

export function initializeLocale(query = {}) {
  const pagePreview = query.diyPagePreviewId && String(query.id) === String(query.diyPagePreviewId);
  previewLocale = (query.templateId || pagePreview) && isSupported(query.locale)
    ? query.locale
    : undefined;
  applyPreferredLocale();
}

export function setLocale(value) {
  if (value !== null && !isSupported(value)) {
    return false;
  }
  const previousLocale = getLocale();
  const previousPreference = preferredLocale();
  previewLocale = undefined;
  if (value === null) {
    uni.removeStorageSync(LOCALE_STORAGE_KEY);
  } else {
    uni.setStorageSync(LOCALE_STORAGE_KEY, value);
  }
  applyPreferredLocale();
  return previousLocale !== getLocale() || previousPreference !== preferredLocale();
}

export function t(source, params = {}) {
  const messages = LOCALES.find(({ value }) => value === getLocale())?.messages;
  const text = messages && Object.prototype.hasOwnProperty.call(messages, source)
    ? messages[source]
    : source;
  return typeof text === 'string'
    ? text.replace(/\{(\w+)\}/g, (marker, key) => String(params[key] ?? marker))
    : text;
}

export function localizeServerMessage(message, fallback) {
  if (!message) {
    return t(fallback);
  }
  const translated = t(message);
  return getLocale() === 'en' && /[\u3400-\u9fff]/.test(translated) ? t(fallback) : translated;
}

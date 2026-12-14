<template>
  <!-- This component is only mounted by the independently built H5 storefront. -->
  <header class="web-header">
    <div class="web-header__inner">
      <a class="web-brand" :href="links[0].href" @click="follow($event, links[0].href)">
        <span class="web-brand__mark" aria-hidden="true"><span /></span>
        <span>{{ brand }}</span>
      </a>
      <nav class="web-catalog" :aria-label="t('商城导航')">
        <a v-for="entry in links.slice(0, 2)" :key="entry.href" :href="entry.href"
          :aria-current="current === entry.href ? 'page' : undefined"
          @click="follow($event, entry.href)"
        >{{ t(entry.label) }}</a>
      </nav>
      <div class="web-search" role="search">
        <label class="web-visually-hidden" :for="fieldId">{{ t('搜索商品') }}</label>
        <input
          :id="fieldId" v-model="query" class="web-search__field" maxlength="80" type="search"
          :placeholder="t('搜索商品')" confirm-type="search"
          @confirm="search" @keydown.enter.prevent="search"
        />
        <button type="button" class="web-search__submit" :aria-label="t('搜索')" @click="search">
          <span class="web-search__glyph" aria-hidden="true" />
        </button>
      </div>
      <div class="web-account">
        <label class="web-language" :for="languageId">
          <span class="web-visually-hidden">{{ t('语言') }}</span>
          <select :id="languageId" class="web-language__select" :value="preference ?? ''"
            :disabled="changing" @change="changeLanguage"
          >
            <option value="">{{ t('跟随商城默认语言') }}</option>
            <option v-for="item in LOCALES" :key="item.value" :value="item.value" :lang="item.value">
              {{ item.label }}
            </option>
          </select>
        </label>
        <a class="web-cart-link" :href="links[2].href" :aria-current="current === links[2].href ? 'page' : undefined"
          @click="follow($event, links[2].href)"
        >{{ t(links[2].label) }}</a>
        <a v-if="signedIn" class="web-account-link" :href="links[3].href"
          :aria-current="current === links[3].href ? 'page' : undefined"
          @click="follow($event, links[3].href)"
        >{{ t(links[3].label) }}</a>
        <button v-else class="web-login" type="button" @click="showAuthModal('accountLogin')">{{ t('登录') }}</button>
      </div>
    </div>
  </header>
</template>

<script setup>
  import { computed, ref, watch } from 'vue';
  import sheep from '@/sheep';
  import { showAuthModal } from '@/sheep/hooks/useModal';
  import { getLocale, LOCALES, preferredLocale, setLocale, t } from '@/sheep/i18n';
  import { normalizeSearch, WEB_ROOTS, webCurrentSection } from '@/sheep/helper/web-storefront.mjs';

  const props = defineProps({
    active: String,
    initialQuery: { type: String, default: '' },
  });
  const labels = ['首页', '分类', '购物车', '我的'];
  const links = WEB_ROOTS.map((href, i) => ({ href, label: labels[i] }));
  const current = computed(() => webCurrentSection(props.active));
  const appStore = sheep.$store('app');
  const signedIn = computed(() => sheep.$store('user').isLogin);
  // Merchant decoration can provide a name; do not promote a hard-coded upstream demo brand.
  const brand = computed(() => appStore.localizedTemplate.home?.page?.name || t('商城'));
  const preference = ref(preferredLocale());
  const changing = ref(false);
  const query = ref(props.initialQuery || '');
  const uid = sheep.$helper.guid();
  const fieldId = 'web-search-' + uid;
  const languageId = 'web-language-' + uid;
  watch(() => props.initialQuery, (value) => { query.value = value || ''; });

  function follow(event, href) {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    if ((props.active || '').split(/[?#]/, 1)[0] !== href) sheep.$router.go(href);
  }
  function search() {
    const value = normalizeSearch(query.value);
    if (!value) return;
    const options = { keyword: encodeURIComponent(value) };
    // Add a history entry for results reached from another page; replace a current results route
    // so repeated searches don't leave a stack of otherwise identical lists.
    if (props.active === '/pages/goods/list') sheep.$router.redirect('/pages/goods/list', options);
    else sheep.$router.go('/pages/goods/list', options);
  }
  async function changeLanguage(event) {
    if (changing.value) return;
    const value = (event.target?.value ?? event.detail?.value ?? '') || null;
    if (value === preference.value || (value !== null && !LOCALES.some((item) => item.value === value))) return;
    changing.value = true;
    try {
      if (!setLocale(value)) return;
      preference.value = value;
      await appStore.refreshTemplate();
      sheep.$store('sys').setTheme();
      // Retain account, cart checkboxes and an open SKU selection. Pages can refresh translated read models.
      uni.$emit('mxcloud:web-locale', getLocale());
    } catch {
      sheep.$helper.toast(t('暂时无法刷新商城内容'));
    } finally {
      changing.value = false;
    }
  }
</script>

<style lang="scss" scoped>
  .web-header {
    width: 100%; position: relative; z-index: 15; border-bottom: 1px solid var(--ui-Line);
    background: var(--nav-surface); color: var(--ui-TC);
  }
  .web-header__inner {
    display: grid; grid-template-columns: auto minmax(80px, 310px) auto;
    gap: 9px 15px; align-items: center; max-width: 1320px; margin: 0 auto;
    padding: 9px clamp(14px, 3.2vw, 40px); box-sizing: border-box;
  }
  .web-brand, .web-catalog a, .web-account a {
    color: var(--ui-TC); display: inline-flex; align-items: center; min-height: 44px;
    text-decoration: none; line-height: 1.25; box-sizing: border-box;
  }
  .web-brand { font-weight: 750; font-size: 21px; gap: 9px; letter-spacing: .02em; }
  .web-brand__mark {
    color: var(--shop-accent-text); width: 25px; height: 25px; flex-shrink: 0;
    border: 1px solid currentColor; border-radius: 10px; display: grid; place-items: center;
  }
  .web-brand__mark span { width: 8px; height: 8px; border: 1px solid currentColor; border-radius: 50%; }
  .web-catalog { display: none; }
  .web-catalog a, .web-account a { white-space: nowrap; font-size: 14px; font-weight: 600; }
  .web-header a[aria-current='page'] { color: var(--shop-accent-text); text-decoration: underline; text-underline-offset: 5px; }
  .web-search {
    display: flex; min-width: 0; min-height: 44px; border: 1px solid var(--ui-Line); align-items: center;
    border-radius: 12px; background: var(--ui-BG-2); color: var(--ui-TC); box-sizing: border-box;
  }
  .web-search__field {
    flex: 1; min-width: 0; padding: 0 10px; font-size: 14px; background: transparent;
    color: inherit; height: 42px; line-height: 42px;
  }
  .web-search__submit {
    flex: 0 0 44px; width: 44px; min-height: 42px; margin: 0; padding: 0; border: 0;
    background: transparent; color: var(--shop-accent-text); display: grid; place-items: center; cursor: pointer;
  }
  .web-search__submit::after { border: 0; }
  .web-search__glyph { width: 12px; height: 12px; border: 1.5px solid currentColor; border-radius: 50%; position: relative; display: block; }
  .web-search__glyph::after { content: ''; position: absolute; width: 6px; height: 1.5px; background: currentColor; right: -4px; bottom: -2px; transform: rotate(45deg); }
  .web-account { display: flex; gap: 12px; align-items: center; justify-content: flex-end; min-width: 0; }
  .web-login {
    cursor: pointer; padding: 0 10px; min-height: 44px; color: var(--shop-accent-text);
    background: var(--ui-BG-2); border: 1px solid var(--ui-Line); border-radius: 10px; font-size: 14px;
  }
  .web-language__select {
    box-sizing: border-box; display: block; max-width: 148px; width: 100%;
    min-height: 44px; color: var(--ui-TC); font-size: 13px; border-radius: 10px;
    background: var(--ui-BG); border: 1px solid var(--ui-Line); padding: 0 9px; cursor: pointer;
  }
  .web-language__select option { color: var(--ui-TC); background: var(--ui-BG); }
  .web-header :is(a, button, select, input):focus-visible { outline: 2px solid var(--shop-accent-text); outline-offset: 2px; }
  .web-visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  @media (min-width: 920px) {
    .web-header__inner { grid-template-columns: auto auto minmax(220px, 1fr) auto; gap: 26px; padding-top: 12px; padding-bottom: 12px; }
    .web-catalog { display: flex; gap: 18px; }
    .web-search { max-width: 510px; width: 100%; justify-self: center; }
    .web-account { gap: 18px; }
    .web-brand { font-size: 23px; }
  }
  @media (max-width: 620px) {
    .web-header__inner { grid-template-columns: 1fr auto; }
    .web-search { grid-row: 2; grid-column: 1 / -1; }
    .web-account-link { display: none !important; }
    .web-brand { font-size: 18px; }
    .web-language__select { max-width: 125px; }
  }
  @media (max-width: 410px) { .web-cart-link { display: none !important; } }
</style>

<template>
  <!-- 仅独立构建的 H5 商城挂载此组件。 -->
  <header class="web-header" :class="{ 'web-header--reading': readingPage }">
    <div class="web-header__inner" :class="{ 'web-header__inner--no-search': !showSearch }">
      <a class="web-brand" :href="links[0].href" @click="follow($event, links[0].href)">
        <span class="web-brand__mark" aria-hidden="true"><span /></span>
        <span class="web-brand__name" :title="brand">{{ brand }}</span>
      </a>
      <div v-if="showSearch" class="web-search" role="search">
        <label class="web-visually-hidden" :for="fieldId">{{ t('搜索商品') }}</label>
        <input
          :id="fieldId"
          v-model="query"
          class="web-search__field"
          maxlength="80"
          type="search"
          :placeholder="t('搜索商品')"
          confirm-type="search"
          @confirm="search"
          @keydown.enter.prevent="search"
        />
        <button type="button" class="web-search__submit" :aria-label="t('搜索')" @click="search">
          <span class="web-search__glyph" aria-hidden="true" />
        </button>
      </div>
      <div class="web-account">
        <label class="web-language" :for="languageId">
          <span class="web-visually-hidden">{{ t('语言') }}</span>
          <select
            :id="languageId"
            class="web-language__select"
            :value="preference ?? ''"
            :disabled="changing"
            @change="changeLanguage"
          >
            <option value="">{{ t('跟随商城默认语言') }}</option>
            <option
              v-for="item in LOCALES"
              :key="item.value"
              :value="item.value"
              :lang="item.value"
            >
              {{ item.label }}
            </option>
          </select>
        </label>
        <a
          class="web-cart-link"
          :href="links[2].href"
          :aria-current="current === links[2].href ? 'page' : undefined"
          @click="follow($event, links[2].href)"
        >
          <span class="web-bag" aria-hidden="true"></span>
          <span class="web-cart-text">{{ t(links[2].label) }}</span>
          <span v-if="cartUnits" class="web-count">{{ cartUnits > 99 ? '99+' : cartUnits }}</span>
        </a>
        <a
          v-if="signedIn"
          class="web-account-link"
          :href="links[3].href"
          :aria-current="current === links[3].href ? 'page' : undefined"
          @click="follow($event, links[3].href)"
          >{{ t(links[3].label) }}</a
        >
        <button v-else class="web-login" type="button" @click="showAuthModal('accountLogin')">{{
          t('登录')
        }}</button>
      </div>
    </div>
    <nav class="web-catalog" :aria-label="t('商城导航')">
      <div class="web-catalog__inner">
        <a
          v-for="entry in desktopNavigation"
          :key="entry.href"
          :href="entry.href"
          :aria-current="entry.active ? 'page' : undefined"
          @click="follow($event, entry.href)"
          >{{ t(entry.label) }}</a
        >
      </div>
    </nav>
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
    showSearch: { type: Boolean, default: true },
    initialQuery: { type: String, default: '' },
  });
  const labels = ['首页', '分类', '购物车', '我的'];
  const links = WEB_ROOTS.map((href, i) => ({ href, label: labels[i] }));
  const current = computed(() => webCurrentSection(props.active));
  const desktopNavigation = computed(() => [
    { ...links[0], active: current.value === links[0].href },
    { ...links[1], active: props.active === links[1].href },
    {
      href: '/pages/goods/list',
      label: '浏览商品',
      active: current.value === links[1].href && props.active !== links[1].href,
    },
  ]);
  const appStore = sheep.$store('app');
  const readingPage = computed(() =>
    /^\/pages\/(commission|coupon|public|pay|app)\//.test(props.active || ''),
  );

  const signedIn = computed(() => sheep.$store('user').isLogin);
  const cartUnits = computed(() =>
    signedIn.value
      ? sheep.$store('cart').newList.reduce((sum, item) => sum + (Number(item.count) || 0), 0)
      : 0,
  );
  // 名称优先使用商户装修配置，不回退到上游演示品牌。
  const brand = computed(
    () =>
      appStore.localizedTemplate.home?.page?.name ||
      (getLocale() === 'zh-CN' ? '暮雪商城' : 'Muxue Store'),
  );
  const preference = ref(preferredLocale());
  const changing = ref(false);
  const query = ref(props.initialQuery || '');
  const uid = sheep.$helper.guid();
  const fieldId = 'web-search-' + uid;
  const languageId = 'web-language-' + uid;
  watch(
    () => props.initialQuery,
    (value) => {
      query.value = value || '';
    },
  );

  function follow(event, href) {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) {
      return;
    }
    event.preventDefault();
    if ((props.active || '').split(/[?#]/, 1)[0] !== href) {
      sheep.$router.go(href);
    } else if (
      href === '/pages/goods/list' &&
      (query.value ||
        (typeof window !== 'undefined' && /(?:keyword|categoryId)=/.test(window.location.search)))
    ) {
      query.value = '';
      sheep.$router.redirect(href);
    }
  }
  function search() {
    const value = normalizeSearch(query.value);
    if (!value) {
      return;
    }
    const options = { keyword: encodeURIComponent(value) };
    // 从其他页面发起搜索时新增历史记录；在搜索结果页继续搜索时替换当前记录，
    // 避免返回时重复经过多个结果列表。
    if (props.active === '/pages/goods/list') {
      sheep.$router.redirect('/pages/goods/list', options);
    } else {
      sheep.$router.go('/pages/goods/list', options);
    }
  }
  async function changeLanguage(event) {
    if (changing.value) {
      return;
    }
    const value = (event.target?.value ?? event.detail?.value ?? '') || null;
    if (
      value === preference.value ||
      (value !== null && !LOCALES.some((item) => item.value === value))
    ) {
      return;
    }
    changing.value = true;
    try {
      if (!setLocale(value)) {
        return;
      }
      preference.value = value;
      await appStore.refreshTemplate();
      sheep.$store('sys').setTheme();
      // 切换语言时保留账号会话、购物车勾选和当前规格选择，由页面刷新译文。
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
    position: relative;
    z-index: 15;
    width: 100%;
    color: var(--ui-TC);
    background: var(--nav-surface);
    border-bottom: 1px solid var(--ui-Line);
  }
  .web-header__inner {
    display: grid;
    grid-template-columns: minmax(0, auto) minmax(128px, 1fr) auto;
    align-items: center;
    gap: 8px 16px;
    max-width: var(--web-max, 1328px);
    margin-inline: auto;
    padding: 8px var(--web-edge);
    box-sizing: border-box;
  }
  .web-brand,
  .web-catalog a,
  .web-account a,
  .web-login {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    min-width: 0;
    gap: 8px;
    color: inherit;
    text-decoration: none;
    line-height: 1.3;
    box-sizing: border-box;
  }
  .web-brand {
    font-size: 20px;
    font-weight: 700;
    max-width: 240px;
  }
  .web-brand__name {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .web-brand__mark {
    flex: none;
    width: 32px;
    height: 32px;
    display: grid;
    place-items: center;
    color: var(--shop-action-text);
    background: var(--ui-BG-Main);
    border-radius: 12px;
  }
  .web-brand__mark span {
    width: 16px;
    height: 16px;
    border-radius: 50%;
    box-shadow: -5px 3px 0 0 currentColor;
    transform: translate(2px, -2px) rotate(-25deg);
  }
  .web-catalog {
    display: none;
  }
  .web-catalog a,
  .web-account a,
  .web-login {
    white-space: nowrap;
    font-size: 14px;
    font-weight: 600;
  }
  .web-header a[aria-current='page'] {
    color: var(--shop-accent-text);
    text-decoration: underline;
    text-underline-offset: 8px;
    text-decoration-thickness: 2px;
  }
  .web-search {
    display: flex;
    align-items: center;
    min-width: 0;
    width: 100%;
    max-width: 560px;
    min-height: 44px;
    justify-self: center;
    border: 1px solid var(--ui-Line);
    border-radius: 24px;
    background: var(--ui-BG-2);
    box-sizing: border-box;
  }
  .web-search:focus-within {
    border-color: var(--shop-accent-text);
  }
  .web-search__field {
    flex: 1;
    min-width: 0;
    padding: 0 8px 0 16px;
    background: transparent;
    color: inherit;
    font-size: 15px;
    line-height: 42px;
    height: 42px;
  }
  .web-search__submit {
    flex: 0 0 44px;
    width: 44px;
    height: 42px;
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--shop-accent-text);
    display: grid;
    place-items: center;
    cursor: pointer;
  }
  .web-search__submit::after,
  .web-login::after {
    border: 0;
  }
  .web-search__glyph {
    width: 14px;
    height: 14px;
    border: 2px solid currentColor;
    border-radius: 50%;
    position: relative;
    display: block;
  }
  .web-search__glyph::after {
    content: '';
    position: absolute;
    width: 7px;
    height: 2px;
    background: currentColor;
    right: -5px;
    bottom: -3px;
    transform: rotate(45deg);
  }
  .web-account {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 16px;
    min-width: 0;
  }
  .web-bag {
    position: relative;
    width: 15px;
    height: 14px;
    margin-top: 4px;
    border-radius: 3px;
    border: 1.5px solid currentColor;
  }
  .web-bag::before {
    content: '';
    position: absolute;
    width: 7px;
    height: 5px;
    border: 1.5px solid currentColor;
    border-bottom: 0;
    border-radius: 6px 6px 0 0;
    left: 50%;
    top: -6px;
    transform: translateX(-50%);
  }
  .web-count {
    min-width: 20px;
    padding: 0 4px;
    border-radius: 16px;
    font-size: 12px;
    text-align: center;
    line-height: 20px;
    box-sizing: border-box;
    color: var(--shop-action-text);
    background: var(--ui-BG-Main);
  }
  .web-login {
    cursor: pointer;
    padding-inline: 16px;
    margin: 0;
    color: var(--shop-action-text);
    background: var(--ui-BG-Main);
    border-radius: 24px;
  }
  .web-language {
    min-width: 0;
  }
  .web-language__select {
    display: block;
    box-sizing: border-box;
    width: 100%;
    max-width: 168px;
    min-height: 44px;
    font-size: 14px;
    color: var(--ui-TC);
    background: var(--nav-surface);
    border: 0;
    cursor: pointer;
  }
  .web-language__select option {
    color: var(--ui-TC);
    background: var(--ui-BG);
  }
  .web-header :is(a, button, uni-button, select, input):focus-visible {
    outline: 2px solid var(--shop-accent-text);
    outline-offset: 2px;
  }
  .web-visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  @media (hover: hover) {
    .web-header a:hover {
      color: var(--shop-accent-text);
    }
    .web-search:hover {
      border-color: var(--shop-accent-text);
    }
  }
  @media (min-width: 920px) {
    .web-header__inner {
      grid-template-columns: minmax(144px, auto) minmax(200px, 1fr) auto;
      gap: 24px;
      min-height: 80px;
      padding-block: 14px;
    }
    .web-brand {
      font-size: 23px;
      letter-spacing: -0.02em;
    }
    .web-brand__mark {
      width: 38px;
      height: 38px;
      border-radius: 10px;
    }
    .web-search {
      max-width: 640px;
      border-radius: 10px;
    }
    .web-account {
      gap: 16px;
    }
    .web-login {
      border-radius: 9px;
    }
    .web-language__select {
      max-width: 148px;
    }
    .web-catalog {
      display: block;
      border-top: 1px solid var(--ui-Line);
    }
    .web-catalog__inner {
      display: flex;
      align-items: stretch;
      gap: 32px;
      max-width: var(--web-max, 1328px);
      margin-inline: auto;
      padding-inline: var(--web-edge);
      box-sizing: border-box;
    }
    .web-catalog a {
      min-height: 47px;
      border-bottom: 2px solid transparent;
      text-decoration: none;
    }
    .web-catalog a[aria-current='page'] {
      border-color: var(--shop-accent-text);
    }
  }
  @media (max-width: 919px) {
    .web-account {
      gap: 8px;
    }
    .web-language__select {
      max-width: 128px;
      font-size: 13px;
    }
    .web-account a {
      padding-inline: 8px;
    }
  }
  @media (max-width: 740px) {
    .web-header__inner {
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 8px;
    }
    .web-search {
      grid-row: 2;
      grid-column: 1 / -1;
      max-width: none;
    }
    .web-account .web-account-link {
      display: none;
    }
    .web-brand {
      font-size: 18px;
    }
    .web-brand__mark {
      width: 28px;
      height: 28px;
      border-radius: 10px;
    }
    .web-login {
      padding-inline: 12px;
    }
  }
  @media (max-width: 520px) {
    .web-cart-text {
      position: absolute;
      clip-path: inset(50%);
      width: 1px;
      height: 1px;
      overflow: hidden;
    }
    .web-account .web-cart-link {
      min-width: 44px;
      justify-content: center;
      position: relative;
    }
    .web-count {
      position: absolute;
      right: -3px;
      top: 0;
      font-size: 11px;
    }
    .web-language__select {
      width: clamp(70px, 24vw, 112px);
    }
    .web-search__field {
      font-size: 16px;
    }
  }
  .web-header__inner--no-search {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  @import './storefront.scss';
</style>

<!-- 首页保留装修组件和排序；无装修时使用主题化的商品发现页。 -->
<template>
  <s-layout
    :title="t('首页')"
    :navbar="template.navigationBar ? 'custom' : 'tab'"
    tabbar="/pages/index/index"
    :bgStyle="template.page"
    :navbarStyle="template.navigationBar"
    tools="title"
    onShareAppMessage
  >
    <view v-if="!templateReady" class="discover">
      <s-shop-state loading :title="t('正在加载商品')" />
    </view>
    <view v-else-if="!blocks.length" class="discover">
      <view class="discover__hero">
        <view class="discover__orbit" aria-hidden="true"><view /><view /><view /></view>
        <view class="discover__edition"><view />{{ t('探索商城') }}</view>
        <text class="discover__title">{{ t('慢慢逛，认真选') }}</text>
        <text class="discover__subtitle">{{ t('从分类开始，或直接搜你想找的商品。') }}</text>
        <view class="discover__actions">
          <button class="ss-reset-button discover__primary" hover-class="discover__press" @tap="goCategory">
            {{ t('按分类逛') }} <text class="cicon-forward discover__arrow" aria-hidden="true" />
          </button>
          <button class="ss-reset-button discover__secondary" hover-class="discover__press" @tap="goSearch">
            <text class="cicon-search" aria-hidden="true" /> {{ t('搜索商品') }}
          </button>
        </view>
      </view>

      <view class="discover__section">
        <view class="discover__heading">
          <view class="discover__heading-text">
            <text class="discover__marker" aria-hidden="true">01</text>
            <text class="discover__heading-title">{{ t('逛逛商品') }}</text>
          </view>
          <button class="ss-reset-button discover__link" hover-class="discover__press" @tap="goGoods">
            {{ t('查看全部') }} <text class="cicon-forward" aria-hidden="true" />
          </button>
        </view>
        <view v-if="fallbackStatus === 'ready'" class="discover__grid">
          <button
            v-for="product in fallbackProducts" :key="product.id"
            class="ss-reset-button discover__product"
            hover-class="discover__press" @tap="goDetail(product.id)"
          >
            <view class="discover__product-media">
              <image
                v-if="product.picUrl && badPictures[product.id] !== product.picUrl"
                class="discover__product-photo" :src="sheep.$url.cdn(product.picUrl)"
                mode="aspectFill" lazy-load @error="badPictures[product.id] = product.picUrl"
              />
              <text v-else class="discover__product-placeholder" aria-hidden="true">·</text>
            </view>
            <view class="discover__product-content">
              <text class="discover__product-name">{{ product.name }}</text>
              <view class="discover__product-bottom">
                <text v-if="product.price != null" class="discover__product-price">￥{{ fen2yuan(product.price) }}</text>
                <text class="cicon-forward" aria-hidden="true" />
              </view>
            </view>
          </button>
        </view>
        <s-shop-state
          v-else
          :loading="fallbackStatus === 'loading'"
          :error="fallbackStatus === 'error'"
          :title="t(fallbackStatus === 'loading' ? '正在加载商品' : fallbackStatus === 'error' ? '商品暂时加载不出来' : '暂时没有可展示的商品')"
          :action="fallbackStatus === 'error' ? t('重试') : ''"
          @action="loadFallbackProducts(fallbackLocale)"
        />
      </view>
    </view>
    <view v-else class="discover__decorated">
      <template v-for="(item, index) in blocks" :key="index">
        <view v-if="showQuickLinks && index === quickLinkPosition" class="discover__quick">
          <button
            v-if="!hasSearch"
            class="ss-reset-button discover__quick-link"
            hover-class="discover__press"
            @tap="goSearch"
          ><text class="cicon-search" aria-hidden="true" />{{ t('搜索商品') }}</button>
          <button
            v-if="!hasCategory"
            class="ss-reset-button discover__quick-link"
            hover-class="discover__press"
            @tap="goCategory"
          >{{ t('按分类逛') }}<text class="cicon-forward" aria-hidden="true" /></button>
        </view>
        <view v-if="themedLead === index" class="discover__lead">
          <view class="discover__orbit" aria-hidden="true"><view /><view /><view /></view>
          <s-block :styles="leadBlockStyle(item)">
            <s-block-item :type="item.id" :data="leadBlockData(item)" :styles="leadBlockStyle(item)" />
          </s-block>
        </view>
        <s-block v-else :styles="item.property.style">
          <s-block-item :type="item.id" :data="item.property" :styles="item.property.style" />
        </s-block>
      </template>
    </view>
  </s-layout>
</template>

<script setup>
  import { computed, ref, watch } from 'vue';
  import { getLocale, t } from '@/sheep/i18n';
  import SpuApi from '@/sheep/api/product/spu';
  import { fen2yuan } from '@/sheep/hooks/useGoods';
  import { onLoad, onShow, onPageScroll, onPullDownRefresh } from '@dcloudio/uni-app';
  import sheep from '@/sheep';
  import { themePage } from '@/sheep/theme';
  import $share from '@/sheep/platform/share';
  // 隐藏原生tabBar
  uni.hideTabBar({
    fail: () => {},
  });

  const appStore = sheep.$store('app');
  const followTheme = computed(() =>
    appStore.localizedTemplate.basic?.tabbar?.themeConfig?.followTheme !== false,
  );
  const templateReady = computed(() => appStore.templateLocale === getLocale());
  const template = computed(() => themePage(appStore.localizedTemplate.home || {}, followTheme.value));
  const blocks = computed(() => template.value.components || []);
  const hasSearch = computed(() => blocks.value.some(({ id }) => id === 'SearchBar')
    || (Array.isArray(template.value.navigationBar?.list)
      && template.value.navigationBar.list.some(({ type }) => type === 'search')));
  const hasCategory = computed(() => blocks.value.some(({ id }) =>
    ['MenuGrid', 'MenuList', 'MenuSwiper'].includes(id)));
  const showQuickLinks = computed(() => !hasSearch.value || !hasCategory.value);
  const quickLinkPosition = computed(() =>
    blocks.value.length > 1 && ['ImageBar', 'Carousel', 'TitleBar'].includes(blocks.value[0]?.id) ? 1 : 0,
  );
  // Only frame a leading text block when the merchant opted into following theme colors.
  // Links, configured images and ordering always come from the existing decoration.
  const themedLead = computed(() => {
    const first = blocks.value[0];
    return followTheme.value && first?.id === 'TitleBar' && first.property?.title
      && first.property?.style?.bgType !== 'img' && !first.property?.bgImgUrl
      && !first.property?.more?.show ? 0 : -1;
  });
  const leadBlockStyle = ({ property }) => ({
    ...property.style, bgColor: 'transparent', marginLeft: 0, marginRight: 0,
    marginTop: 0, marginBottom: 0, paddingLeft: 0, paddingRight: 0,
  });
  const leadBlockData = ({ property }) => ({
    ...property, height: Math.max(74, Number(property.height) || 0),
    titleSize: Math.max(24, Number(property.titleSize) || 0), marginLeft: 0,
  });

  const fallbackProducts = ref([]);
  const badPictures = ref({});
  const fallbackStatus = ref('loading');
  const fallbackLocale = computed(() => {
    const locale = getLocale();
    return appStore.templateLocale === locale && !blocks.value.length ? locale : '';
  });
  let requestId = 0;

  async function loadFallbackProducts(locale) {
    if (!locale) return;
    const id = ++requestId;
    fallbackStatus.value = 'loading';
    try {
      const result = await SpuApi.getSpuPage({ pageNo: 1, pageSize: 8 });
      if (id !== requestId || fallbackLocale.value !== locale) return;
      if (result?.code !== 0) throw new Error('catalog');
      fallbackProducts.value = result?.data?.list || [];
      fallbackStatus.value = fallbackProducts.value.length ? 'ready' : 'empty';
    } catch {
      if (id === requestId && fallbackLocale.value === locale) fallbackStatus.value = 'error';
    }
  }

  watch(fallbackLocale, (locale) => {
    requestId++;
    fallbackProducts.value = [];
    badPictures.value = {};
    fallbackStatus.value = 'loading';
    if (locale) void loadFallbackProducts(locale);
  }, { immediate: true });

  const goCategory = () => sheep.$router.go('/pages/index/category');
  const goSearch = () => sheep.$router.go('/pages/index/search');
  const goGoods = () => sheep.$router.go('/pages/goods/list');
  const goDetail = (id) => sheep.$router.go('/pages/goods/index', { id });

  onLoad((options) => {
    // #ifdef MP
    // 小程序识别二维码
    if (options.scene) {
      const sceneParams = decodeURIComponent(options.scene).split('=');
      console.log('sceneParams=>', sceneParams);
      options[sceneParams[0]] = sceneParams[1];
    }
    // #endif

    // #ifndef H5
    // 小程序二维码的 scene 参数需要在页面加载时解析。
    if (options.templateId) {
      sheep.$store('app').init(options.templateId);
    }
    // #endif

    // 解析分享信息
    if (options.spm) {
      $share.decryptSpm(options.spm);
    }

    // 进入指定页面(完整页面路径)
    if (options.page) {
      sheep.$router.go(decodeURIComponent(options.page));
    }
  });

  onShow(async () => {
    // #ifdef APP-PLUS
    // ios首次授权网络，需要重新加载一次应用初始化
    // 可能需要考虑上uni.onNetworkStatusChange，uni.offNetworkStatusChange组合拳以及主动主动唤起权限申请
    // 一开始放app.vue，感觉负载太重，搬到这里来了。
    // 如果你的首页不是这个页面，需要把代码搬过去。
    if (sheep.$platform.os === 'ios') {
      if (await sheep.$platform.checkNetwork()) {
        await sheep.$store('app').init();
      }
    }
    // #endif
  });

  // 下拉刷新
  onPullDownRefresh(async () => {
    try {
      await appStore.init();
      if (fallbackLocale.value) await loadFallbackProducts(fallbackLocale.value);
    } finally {
      uni.stopPullDownRefresh();
    }
  });

  onPageScroll(() => {});
</script>

<style lang="scss" scoped>
  .discover { word-break: normal; overflow-wrap: anywhere; padding: 18rpx var(--page-gutter, 32rpx) 24rpx; }
  .discover__hero {
    position: relative; isolation: isolate; overflow: hidden;
    padding: 38rpx 32rpx 34rpx; min-height: 244rpx; box-sizing: border-box;
    border: 1px solid var(--ui-Line); border-radius: 32rpx;
    background: var(--ui-BG); color: var(--ui-TC);
  }
  .discover__hero::after {
    content: ''; position: absolute; z-index: -1; inset: 0;
    background: linear-gradient(115deg, transparent 44%, var(--ui-BG-Main-light));
    pointer-events: none;
  }
  .discover__orbit { position: absolute; top: -50rpx; right: -84rpx; z-index: -1; opacity: .54; }
  .discover__orbit view {
    position: absolute; top: 0; right: 0; width: 300rpx; height: 300rpx;
    border: 1px solid var(--shop-accent-text); border-radius: 50%;
  }
  .discover__orbit view:nth-child(2) { top: 18rpx; right: 18rpx; width: 264rpx; height: 264rpx; opacity: .58; }
  .discover__orbit view:nth-child(3) { top: 35rpx; right: 35rpx; width: 228rpx; height: 228rpx; opacity: .36; }
  .discover__edition {
    display: flex; align-items: center; gap: 12rpx;
    color: var(--shop-accent-text); font-size: 23rpx; font-weight: 650; letter-spacing: .07em;
  }
  .discover__edition view { width: 11rpx; height: 11rpx; border-radius: 50%; background: currentColor; }
  .discover__title {
    display: block; position: relative; margin: 23rpx 0 14rpx; max-width: 100%;
    font-size: 52rpx; font-weight: 700; line-height: 1.15; overflow-wrap: break-word;
  }
  .discover__subtitle {
    display: block; max-width: 95%; color: var(--ui-TC-1); font-size: 27rpx; line-height: 1.5;
  }
  .discover__actions { display: flex; align-items: stretch; flex-wrap: wrap; gap: 14rpx; margin-top: 28rpx; }
  .discover__primary, .discover__secondary, .discover__quick-link, .discover__link {
    display: flex; gap: 11rpx; align-items: center; justify-content: center;
    min-height: 44px; box-sizing: border-box; border-radius: 22rpx;
    font-size: 26rpx; font-weight: 600; white-space: normal; line-height: 1.26;
  }
  .discover__primary, .discover__secondary { flex: 1 1 210rpx; min-width: 0; }
  .discover__primary { padding: 0 19rpx; background: var(--ui-BG-Main); color: var(--shop-action-text); }
  .discover__secondary { padding: 0 17rpx; background: var(--ui-BG); border: 1px solid var(--ui-Line); color: var(--ui-TC); }
  .discover__arrow { font-size: 29rpx; }
  .discover__press { opacity: .74; }
  .discover__section { margin-top: 28rpx; }
  .discover__heading { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16rpx; margin-bottom: 12rpx; }
  .discover__heading-text { display: flex; align-items: center; gap: 12rpx; min-width: 0; }
  .discover__marker { font-size: 23rpx; color: var(--shop-accent-text); font-variant-numeric: tabular-nums; }
  .discover__heading-title { color: var(--ui-TC); font-size: 34rpx; font-weight: 700; }
  .discover__link { padding: 0 8rpx; margin-left: auto; color: var(--shop-accent-text); min-width: 72px; }
  .discover__grid { display: flex; flex-wrap: wrap; align-items: stretch; column-gap: 20rpx; row-gap: 20rpx; }
  .discover__product {
    display: flex; flex-direction: column; align-items: stretch; text-align: left;
    width: calc((100% - 20rpx) / 2); min-width: 0; box-sizing: border-box;
    overflow: hidden; border-radius: 24rpx; background: var(--ui-BG);
    border: 1px solid var(--ui-Line); color: var(--ui-TC);
  }
  .discover__product-media {
    position: relative; height: 0; padding-top: 100%; width: 100%; background: var(--ui-BG-2);
  }
  .discover__product-photo, .discover__product-placeholder {
    position: absolute; top: 0; left: 0; width: 100%; height: 100%;
  }
  .discover__product-placeholder {
    display: flex; align-items: center; justify-content: center;
    color: var(--shop-accent-text); font-size: 55rpx;
  }
  .discover__product-content {
    width: 100%; flex: 1; box-sizing: border-box; display: flex; flex-direction: column;
    gap: 11rpx; justify-content: space-between; padding: 15rpx 17rpx 19rpx;
  }
  .discover__product-name {
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
    overflow: hidden; font-size: 27rpx; font-weight: 650; line-height: 1.32;
    overflow-wrap: anywhere; word-break: break-word;
  }
  .discover__product-bottom {
    display: flex; gap: 8rpx; justify-content: space-between; min-height: 34rpx;
    align-items: center; color: var(--shop-price);
  }
  .discover__product-price { font-size: 30rpx; font-weight: 700; font-variant-numeric: tabular-nums; line-height: 1.25; overflow-wrap: anywhere; }
  .discover__quick { display: flex; gap: 14rpx; padding: 12rpx var(--page-gutter, 32rpx) 14rpx; }
  .discover__quick-link { flex: 1; padding: 0 12rpx; border: 1px solid var(--ui-Line); background: var(--ui-BG); color: var(--ui-TC); }
  .discover__quick-link text { color: var(--shop-accent-text); }
  .discover__lead {
    position: relative; isolation: isolate; overflow: hidden;
    margin: 16rpx var(--page-gutter, 32rpx) 22rpx; padding: 12rpx 25rpx;
    border: 1px solid var(--ui-Line); border-radius: 27rpx;
    background: linear-gradient(115deg, var(--ui-BG) 44%, var(--ui-BG-Main-light));
  }


</style>

<style lang="scss">
  /* #ifdef H5 */

  @media (min-width: 920px) {
    .web-storefront .discover { padding: 0; }
    .web-storefront .discover__hero { min-height: 265px; padding: 40px 48px; border-radius: 24px; }
    .web-storefront .discover__title { font-size: clamp(46px, 5.5vw, 78px); }
    .web-storefront .discover__subtitle { font-size: 17px; max-width: 600px; }
    .web-storefront .discover__edition { font-size: 14px; }
    .web-storefront .discover__orbit { top: -38px; right: -70px; transform: scale(1.62); }
    .web-storefront .discover__actions { display: none; }
    .web-storefront .discover__section { margin-top: 31px; }
    .web-storefront .discover__grid { gap: 19px; }
    .web-storefront .discover__product { width: calc((100% - 57px) / 4); border-radius: 15px; }
    .web-storefront .discover__product-content { gap: 15px; padding: 17px 15px; }
    .web-storefront .discover__product-name { font-size: 16px; }
    .web-storefront .discover__product-price { font-size: 16px; }
    .web-storefront .discover__heading-title { font-size: 26px; }
    .web-storefront .discover__lead { margin: 0 0 24px; padding: 27px 35px; border-radius: 22px; }
  }
  /* #endif */
</style>

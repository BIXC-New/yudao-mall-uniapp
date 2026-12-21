<!-- 首页保留装修组件和排序；未发布时不展示替代装修。 -->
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
    <view v-if="storefrontFailed || appStore.decorationStatus === 'unavailable'" class="discover">
      <s-shop-state
        error
        :title="t('暂时无法刷新商城内容')"
        :action="!storefrontFailed || canRetryStorefront ? t('重试') : ''"
        @action="refreshHome"
      />
    </view>
    <view v-else-if="!templateReady" class="discover">
      <s-shop-state loading :title="t('正在加载商品')" />
    </view>
    <view v-else-if="!blocks.length" class="discover">
      <view class="discover__hero">
        <view v-if="desktop" class="pc-landscape" aria-hidden="true"><view /><view /><view /></view>
        <view v-else class="discover__orbit" aria-hidden="true"><view /><view /><view /></view>
        <text class="discover__title">{{ t('慢慢逛，认真选') }}</text>
        <view class="discover__actions">
          <button
            class="ss-reset-button discover__primary"
            hover-class="discover__press"
            @tap="goCategory"
          >
            {{ t('按分类逛') }} <text class="cicon-forward discover__arrow" aria-hidden="true" />
          </button>
          <button
            class="ss-reset-button discover__secondary"
            hover-class="discover__press"
            @tap="goSearch"
          >
            <text class="cicon-search" aria-hidden="true" /> {{ t('搜索商品') }}
          </button>
        </view>
      </view>
    </view>
    <view v-else class="discover__decorated">
      <template v-for="(item, index) in blocks" :key="catalogRevision + ':' + index">
        <view
          v-if="!desktop && showQuickLinks && index === quickLinkPosition"
          class="discover__quick"
        >
          <button
            v-if="!hasSearch"
            class="ss-reset-button discover__quick-link"
            hover-class="discover__press"
            @tap="goSearch"
            ><text class="cicon-search" aria-hidden="true" />{{ t('搜索商品') }}</button
          >
          <button
            v-if="!hasCategory"
            class="ss-reset-button discover__quick-link"
            hover-class="discover__press"
            @tap="goCategory"
            >{{ t('按分类逛') }}<text class="cicon-forward" aria-hidden="true"
          /></button>
        </view>
        <view v-if="themedLead === index" class="discover__lead">
          <view v-if="desktop" class="pc-landscape" aria-hidden="true"
            ><view /><view /><view
          /></view>
          <view v-else class="discover__orbit" aria-hidden="true"><view /><view /><view /></view>
          <s-block :styles="leadBlockStyle(item)">
            <s-block-item
              :type="item.id"
              :data="leadBlockData(item)"
              :styles="leadBlockStyle(item)"
            />
          </s-block>
          <button v-if="desktop" class="ss-reset-button discover__primary" @tap="goGoods">
            {{ t('逛逛商品') }} <text class="cicon-forward" aria-hidden="true" />
          </button>
        </view>
        <template
          v-else-if="
            item.id === 'SearchBar' &&
            (desktop || (webStorefront && item.property?.useWebHeader === true))
          "
        >
          <view v-if="item.property?.hotKeywords?.length" class="pc-keywords">
            <button
              v-for="(keyword, k) in item.property.hotKeywords"
              :key="k"
              class="ss-reset-button"
              @tap="sheep.$router.go('/pages/goods/list', { keyword })"
              >{{ keyword }}</button
            >
          </view>
        </template>
        <s-block
          v-else
          :styles="campaignBlockStyle(item)"
          :show="fallbackHeading?.index !== index && !supersededCatalogBlock(index)"
        >
          <s-block-item
            :type="item.id"
            :data="item.property || {}"
            :styles="item.property?.style || {}"
            :refresh-key="activityRevision"
            catalog-fallback
            @catalog-status="setCatalogStatus(index, $event)"
          />
        </s-block>
      </template>
    </view>
    <view
      v-if="fallbackLocale"
      class="discover discover__section"
      :class="{ 'discover__section--compact': !!fallbackHeading }"
    >
      <view class="discover__heading">
        <view class="discover__heading-text">
          <text class="discover__heading-title" :style="fallbackHeading?.style">
            {{ fallbackHeading?.title || t('逛逛商品') }}
          </text>
        </view>
        <button class="ss-reset-button discover__link" hover-class="discover__press" @tap="goGoods">
          {{ t('查看全部') }} <text class="cicon-forward" aria-hidden="true" />
        </button>
      </view>
      <view v-if="fallbackStatus === 'ready'" class="discover__grid">
        <button
          v-for="product in fallbackProducts"
          :key="product.id"
          class="ss-reset-button discover__product"
          hover-class="discover__press"
          @tap="goDetail(product.id)"
        >
          <view class="discover__product-media">
            <image
              v-if="product.picUrl && badPictures[product.id] !== product.picUrl"
              class="discover__product-photo"
              :src="sheep.$url.cdn(product.picUrl)"
              mode="aspectFill"
              lazy-load
              @error="badPictures[product.id] = product.picUrl"
            />
            <text v-else class="discover__product-placeholder" aria-hidden="true">·</text>
          </view>
          <view class="discover__product-content">
            <text class="discover__product-name">{{ product.name }}</text>
            <view class="discover__product-bottom">
              <text v-if="product.price != null" class="discover__product-price"
                >￥{{ fen2yuan(product.price) }}</text
              >
              <text class="cicon-forward" aria-hidden="true" />
            </view>
          </view>
        </button>
      </view>
      <s-shop-state
        v-else
        :loading="fallbackStatus === 'loading'"
        :error="fallbackStatus === 'error'"
        :title="
          t(
            fallbackStatus === 'loading'
              ? '正在加载商品'
              : fallbackStatus === 'error'
              ? '商品暂时加载不出来'
              : '暂时没有可展示的商品',
          )
        "
        :action="fallbackStatus === 'error' ? t('重试') : ''"
        @action="loadFallbackProducts(fallbackLocale)"
      />
    </view>
  </s-layout>
</template>

<script setup>
  import { prepareStorefront } from '@/sheep/request';
  import {
    storefrontFailed,
    canRetryStorefront,
    retryStorefront,
    failStorefront,
  } from '@/sheep/helper/storefront';
  import { isWebStorefront, useWebDesktop } from '@/sheep/helper/use-web-storefront';
  import { computed, ref, watch } from 'vue';
  import { getLocale, t } from '@/sheep/i18n';
  import { campaignBlockStyle } from '@/sheep/helper/newcomer-activity.mjs';
  import SpuApi from '@/sheep/api/product/spu';
  import { fen2yuan } from '@/sheep/hooks/useGoods';
  import { onLoad, onShow, onPageScroll, onPullDownRefresh } from '@dcloudio/uni-app';
  import sheep from '@/sheep';
  const desktop = useWebDesktop();
  const webStorefront = isWebStorefront();
  import { themePage } from '@/sheep/theme';
  import $share from '@/sheep/platform/share';
  // 隐藏原生tabBar
  uni.hideTabBar({
    fail: () => {},
  });

  const appStore = sheep.$store('app');
  const followTheme = computed(
    () => appStore.localizedTemplate.basic?.tabbar?.themeConfig?.followTheme !== false,
  );
  const templateReady = computed(() => appStore.templateLocale === getLocale());
  const template = computed(() =>
    themePage(appStore.localizedTemplate.home || {}, followTheme.value),
  );
  const blocks = computed(() => {
    const components = template.value.components;
    return Array.isArray(components) ? components.filter((item) => item?.id) : [];
  });
  const activityRevision = ref(0);
  const catalogRevision = ref(0);
  const catalogStatus = ref({});
  const productBlocks = computed(() =>
    blocks.value.flatMap(({ id }, index) =>
      id === 'ProductCard' || id === 'ProductList' ? [index] : [],
    ),
  );
  watch(
    blocks,
    () => {
      catalogRevision.value++;
      catalogStatus.value = {};
    },
    { flush: 'sync' },
  );
  function setCatalogStatus(index, status) {
    if (productBlocks.value.includes(index)) {
      catalogStatus.value[index] = status;
    }
  }
  const needsCatalog = computed(() =>
    productBlocks.value.every((index) => ['empty', 'error'].includes(catalogStatus.value[index])),
  );
  const hasSearch = computed(
    () =>
      blocks.value.some(({ id }) => id === 'SearchBar') ||
      (Array.isArray(template.value.navigationBar?.list) &&
        template.value.navigationBar.list.some(({ type }) => type === 'search')),
  );
  const hasCategory = computed(() =>
    blocks.value.some(({ id }) => ['MenuGrid', 'MenuList', 'MenuSwiper'].includes(id)),
  );
  const showQuickLinks = computed(() => !hasSearch.value || !hasCategory.value);
  const quickLinkPosition = computed(() =>
    blocks.value.length > 1 && ['ImageBar', 'Carousel', 'TitleBar'].includes(blocks.value[0]?.id)
      ? 1
      : 0,
  );
  // 仅在商户选择跟随主题色时，为首个文字区块添加容器。
  // 链接、图片及顺序均以现有装修配置为准。
  const themedLead = computed(() => {
    const first = blocks.value[0];
    return followTheme.value &&
      first?.id === 'TitleBar' &&
      first.property?.title &&
      first.property?.style?.bgType !== 'img' &&
      !first.property?.bgImgUrl &&
      !first.property?.more?.show
      ? 0
      : -1;
  });
  const leadBlockStyle = ({ property }) => ({
    ...property.style,
    bgColor: 'transparent',
    marginLeft: 0,
    marginRight: 0,
    marginTop: 0,
    marginBottom: 0,
    paddingLeft: 0,
    paddingRight: 0,
  });
  const leadBlockData = ({ property }) => ({
    ...property,
    height: Math.max(74, Number(property.height) || 0),
    titleSize: desktop.value ? 44 : Math.max(24, Number(property.titleSize) || 0),
    marginLeft: 0,
  });

  const fallbackProducts = ref([]);
  const badPictures = ref({});
  const fallbackStatus = ref('loading');
  const fallbackLocale = computed(() => {
    const locale = getLocale();
    return !storefrontFailed.value &&
      appStore.decorationStatus === 'ready' &&
      appStore.templateLocale === locale &&
      needsCatalog.value
      ? locale
      : '';
  });
  // 后备商品已经接手时，空商品装修块不再占位。继续挂载以便商品恢复后回到装修配置。
  function supersededCatalogBlock(index) {
    return (
      !!fallbackLocale.value &&
      productBlocks.value.includes(index) &&
      ['empty', 'error'].includes(catalogStatus.value[index])
    );
  }

  // 新人入口后只有普通标题和未选商品卡时，将配置标题并入动态商品区。
  // 带子标题、跳转、背景图的标题仍按原装修渲染，避免隐藏运营内容。
  const fallbackHeading = computed(() => {
    const cardIndex = blocks.value.length - 1;
    if (!supersededCatalogBlock(cardIndex)) {
      return null;
    }
    const [entry, heading, card] = blocks.value.slice(-3);
    const data = heading?.property;
    if (
      entry?.id !== 'PromotionDiscountActivity' ||
      entry.property?.mode !== 'strip' ||
      heading?.id !== 'TitleBar' ||
      !data?.title ||
      data.description ||
      data.more?.show ||
      data.bgImgUrl ||
      data.style?.bgType === 'img' ||
      (data.textAlign && data.textAlign !== 'left') ||
      Number(data.marginLeft) > 0 ||
      card?.id !== 'ProductCard' ||
      card.property?.spuIds?.length
    ) {
      return null;
    }
    return {
      index: cardIndex - 1,
      title: data.title,
      style: {
        color: data.titleColor,
        fontSize: data.titleSize ? data.titleSize + 'px' : undefined,
        fontWeight: data.titleWeight,
      },
    };
  });

  let requestId = 0;

  async function loadFallbackProducts(locale) {
    if (!locale) {
      return;
    }
    const id = ++requestId;
    fallbackStatus.value = 'loading';
    try {
      const result = await SpuApi.getSpuPage({ pageNo: 1, pageSize: 8 });
      if (id !== requestId || fallbackLocale.value !== locale) {
        return;
      }
      if (result?.code !== 0 || !Array.isArray(result.data?.list)) {
        throw new Error('catalog');
      }
      fallbackProducts.value = result.data.list;
      fallbackStatus.value = fallbackProducts.value.length ? 'ready' : 'empty';
    } catch {
      if (id === requestId && fallbackLocale.value === locale) {
        fallbackStatus.value = 'error';
      }
    }
  }

  watch(
    fallbackLocale,
    (locale) => {
      requestId++;
      fallbackProducts.value = [];
      badPictures.value = {};
      fallbackStatus.value = 'loading';
      if (locale) {
        void loadFallbackProducts(locale);
      }
    },
    { immediate: true },
  );

  const goCategory = () => sheep.$router.go('/pages/index/category');
  const goSearch = () => sheep.$router.go('/pages/index/search');
  const goGoods = () => sheep.$router.go('/pages/goods/list');
  const goDetail = (id) => sheep.$router.go('/pages/goods/index', { id });

  onLoad(async (options) => {
    // #ifdef MP
    // 小程序识别二维码
    if (options.scene) {
      const sceneParams = decodeURIComponent(options.scene).split('=');
      console.log('sceneParams=>', sceneParams);
      options[sceneParams[0]] = sceneParams[1];
    }
    // #endif

    const binding = await prepareStorefront();
    if (storefrontFailed.value) {
      return;
    }
    if (options.appKey != null && options.appKey !== binding?.appKey) {
      failStorefront(403);
      return;
    }

    // 解析分享信息
    if (options.spm) {
      $share.decryptSpm(options.spm);
    }

    // 进入指定页面(完整页面路径)
    if (options.page) {
      try {
        const target = decodeURIComponent(options.page);
        if (!binding || /^\/pages\/[a-z0-9/_-]+(?:\?|$)/i.test(target)) {
          sheep.$router.go(target);
        }
      } catch {
        /* invalid share options */
      }
    }
  });

  onShow(async () => {
    activityRevision.value++;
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

  async function refreshHome() {
    activityRevision.value++;
    if (storefrontFailed.value && !canRetryStorefront.value) {
      return;
    }
    const previous = fallbackLocale.value;
    retryStorefront();
    await appStore.init();
    if (previous && previous === fallbackLocale.value) {
      await loadFallbackProducts(fallbackLocale.value);
    }
  }

  // 下拉刷新
  onPullDownRefresh(async () => {
    try {
      await refreshHome();
    } finally {
      uni.stopPullDownRefresh();
    }
  });

  onPageScroll(() => {});
</script>

<style lang="scss" scoped>
  .discover {
    word-break: normal;
    overflow-wrap: anywhere;
    padding: 18rpx var(--page-gutter, 32rpx) 24rpx;
  }
  .discover__hero {
    position: relative;
    isolation: isolate;
    overflow: hidden;
    padding: 38rpx 32rpx 34rpx;
    min-height: 244rpx;
    box-sizing: border-box;
    border: 1px solid var(--ui-Line);
    border-radius: 32rpx;
    background: var(--ui-BG);
    color: var(--ui-TC);
  }
  .discover__hero::after {
    content: '';
    position: absolute;
    z-index: -1;
    inset: 0;
    background: linear-gradient(115deg, transparent 44%, var(--ui-BG-Main-light));
    pointer-events: none;
  }
  .discover__orbit {
    position: absolute;
    top: -50rpx;
    right: -84rpx;
    z-index: -1;
    opacity: 0.54;
  }
  .discover__orbit view {
    position: absolute;
    top: 0;
    right: 0;
    width: 300rpx;
    height: 300rpx;
    border: 1px solid var(--shop-accent-text);
    border-radius: 50%;
  }
  .discover__orbit view:nth-child(2) {
    top: 18rpx;
    right: 18rpx;
    width: 264rpx;
    height: 264rpx;
    opacity: 0.58;
  }
  .discover__orbit view:nth-child(3) {
    top: 35rpx;
    right: 35rpx;
    width: 228rpx;
    height: 228rpx;
    opacity: 0.36;
  }
  .discover__title {
    display: block;
    position: relative;
    margin: 23rpx 0 14rpx;
    max-width: 100%;
    font-size: 52rpx;
    font-weight: 700;
    line-height: 1.15;
    overflow-wrap: break-word;
  }
  .discover__actions {
    display: flex;
    align-items: stretch;
    flex-wrap: wrap;
    gap: 14rpx;
    margin-top: 28rpx;
  }
  .discover__primary,
  .discover__secondary,
  .discover__quick-link,
  .discover__link {
    display: flex;
    gap: 11rpx;
    align-items: center;
    justify-content: center;
    min-height: 44px;
    box-sizing: border-box;
    border-radius: 22rpx;
    font-size: 26rpx;
    font-weight: 600;
    white-space: normal;
    line-height: 1.26;
  }
  .discover__primary,
  .discover__secondary {
    flex: 1 1 210rpx;
    min-width: 0;
  }
  .discover__primary {
    padding: 0 19rpx;
    background: var(--ui-BG-Main);
    color: var(--shop-action-text);
  }
  .discover__secondary {
    padding: 0 17rpx;
    background: var(--ui-BG);
    border: 1px solid var(--ui-Line);
    color: var(--ui-TC);
  }
  .discover__arrow {
    font-size: 29rpx;
  }
  .discover__press {
    opacity: 0.74;
  }
  .discover__section {
    margin-top: 28rpx;
  }
  .discover__section.discover__section--compact {
    margin-top: 0;
    padding-top: 0;
  }
  .discover__heading {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 16rpx;
    margin-bottom: 12rpx;
  }
  .discover__heading-text {
    display: flex;
    align-items: center;
    gap: 12rpx;
    min-width: 0;
  }
  .discover__heading-title {
    color: var(--ui-TC);
    font-size: 34rpx;
    font-weight: 700;
  }
  .discover__link {
    padding: 0 8rpx;
    margin-left: auto;
    color: var(--shop-accent-text);
    min-width: 72px;
  }
  .discover__grid {
    display: flex;
    flex-wrap: wrap;
    align-items: stretch;
    column-gap: 20rpx;
    row-gap: 20rpx;
  }
  .discover__product {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    text-align: left;
    width: calc((100% - 20rpx) / 2);
    min-width: 0;
    box-sizing: border-box;
    overflow: hidden;
    border-radius: 24rpx;
    background: var(--ui-BG);
    border: 1px solid var(--ui-Line);
    color: var(--ui-TC);
  }
  .discover__product-media {
    position: relative;
    height: 0;
    padding-top: 100%;
    width: 100%;
    background: var(--ui-BG-2);
  }
  .discover__product-photo,
  .discover__product-placeholder {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
  }
  .discover__product-placeholder {
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--shop-accent-text);
    font-size: 55rpx;
  }
  .discover__product-content {
    width: 100%;
    flex: 1;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 11rpx;
    justify-content: space-between;
    padding: 15rpx 17rpx 19rpx;
  }
  .discover__product-name {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    font-size: 27rpx;
    font-weight: 650;
    line-height: 1.32;
    overflow-wrap: anywhere;
    word-break: break-word;
  }
  .discover__product-bottom {
    display: flex;
    gap: 8rpx;
    justify-content: space-between;
    min-height: 34rpx;
    align-items: center;
    color: var(--shop-price);
  }
  .discover__product-price {
    font-size: 30rpx;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    line-height: 1.25;
    overflow-wrap: anywhere;
  }
  .discover__quick {
    display: flex;
    gap: 14rpx;
    padding: 12rpx var(--page-gutter, 32rpx) 14rpx;
  }
  .discover__quick-link {
    flex: 1;
    padding: 0 12rpx;
    border: 1px solid var(--ui-Line);
    background: var(--ui-BG);
    color: var(--ui-TC);
  }
  .discover__quick-link text {
    color: var(--shop-accent-text);
  }
  .discover__lead {
    position: relative;
    isolation: isolate;
    overflow: hidden;
    margin: 16rpx var(--page-gutter, 32rpx) 22rpx;
    padding: 12rpx 25rpx;
    border: 1px solid var(--ui-Line);
    border-radius: 27rpx;
    background: linear-gradient(115deg, var(--ui-BG) 44%, var(--ui-BG-Main-light));
  }
</style>

<style lang="scss">
  /* #ifdef H5 */
  @media (min-width: 920px) {
    .web-storefront {
      .discover {
        padding: 0;
      }
      .discover__hero,
      .discover__lead {
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: flex-start;
        min-height: clamp(280px, 24vw, 336px);
        padding: 40px 44% 40px 5%;
        margin: 0 0 24px;
        border-radius: 16px;
        box-sizing: border-box;
        background: linear-gradient(112deg, var(--ui-BG) 8%, var(--ui-BG-Main-light));
      }
      .discover__lead .ss-title-wrap {
        min-height: auto !important;
      }
      .discover__title,
      .discover__lead .title-text {
        font-size: clamp(36px, 3.6vw, 54px) !important;
        line-height: 1.2;
        letter-spacing: -0.03em;
        margin: 0;
        overflow-wrap: anywhere;
        text-wrap: balance;
      }
      .discover__lead .sub-title-text {
        line-height: 1.5;
        margin-top: 12px;
        font-size: 17px !important;
      }
      .discover__actions {
        margin-top: 0;
      }
      .discover__primary {
        margin: 26px 0 0;
        flex: none;
        width: fit-content;
        max-width: 100%;
        padding: 12px 22px;
        font-size: 16px;
        border-radius: 7px;
        cursor: pointer;
      }
      .discover__secondary {
        display: none;
      }
      .pc-landscape {
        position: absolute;
        inset: 0 0 0 36%;
        overflow: hidden;
        pointer-events: none;
        color: var(--shop-accent-text);
        z-index: -1;
        mask-image: linear-gradient(90deg, transparent, black 38%);
        view {
          position: absolute;
          background: currentColor;
        }
        view:first-child {
          width: 24%;
          aspect-ratio: 1;
          top: 12%;
          right: 21%;
          border-radius: 50%;
          background: linear-gradient(currentColor, transparent);
          opacity: 0.62;
        }
        view:nth-child(2) {
          inset: 19% 0 0;
          opacity: 0.25;
          clip-path: polygon(
            0 89%,
            16% 68%,
            22% 70%,
            42% 20%,
            47% 29%,
            50% 25%,
            67% 59%,
            78% 44%,
            87% 51%,
            100% 11%,
            100% 100%,
            0 100%
          );
        }
        view:last-child {
          inset: 28% 0 0;
          opacity: 0.7;
          background: linear-gradient(155deg, currentColor 14%, transparent 56%, currentColor);
          clip-path: polygon(
            0 100%,
            20% 83%,
            42% 10%,
            38% 43%,
            45% 31%,
            56% 67%,
            71% 52%,
            79% 34%,
            87% 43%,
            100% 8%,
            100% 100%
          );
        }
      }
      .pc-keywords {
        display: flex;
        flex-wrap: wrap;
        gap: 16px;
        button {
          padding: 8px 0;
          color: var(--shop-accent-text);
          font-size: 16px;
        }
      }
      .discover__section {
        margin-top: 32px;
      }
      .discover__grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 24px 16px;
      }
      .discover__product {
        width: 100%;
        border-radius: 12px;
        cursor: pointer;
        &:hover {
          border-color: var(--shop-accent-text);
        }
      }
      .discover__product-content {
        gap: 12px;
        padding: 16px;
      }
      .discover__product-name {
        font-size: 16px;
        line-height: 1.45;
      }
      .discover__product-price {
        font-size: 20px;
      }
      .discover__heading-title {
        font-size: 26px;
      }
      .discover__link {
        font-size: 15px;
      }
    }
  }
  @media (min-width: 920px) and (max-width: 1199px) {
    .web-storefront .discover__grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
  /* #endif */
</style>

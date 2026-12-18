<!-- 两栏分类：左侧保留当前位置，右侧聚焦分类与下一步。 -->
<template>
  <s-layout navbar="tab" tabbar="/pages/index/category" :title="t('分类')">
    <view class="catalog">
      <view v-if="!desktop" class="catalog__top">
        <button
          class="ss-reset-button catalog__search"
          hover-class="catalog__press"
          @tap="sheep.$router.go('/pages/index/search')"
        >
          <text class="cicon-search" aria-hidden="true" />
          <text>{{ t('搜索商品') }}</text>
          <text class="cicon-forward catalog__search-end" aria-hidden="true" />
        </button>
      </view>
      <view v-if="desktop && currentCategory" class="pc-catalog">
        <view class="pc-rail">
          <button
            v-for="item in state.categoryList"
            :key="item.id"
            class="ss-reset-button pc-choice"
            :class="{ chosen: item.id === state.activeId }"
            :aria-pressed="item.id === state.activeId"
            @tap="chooseCategory(item.id)"
            >{{ item.name }}<text class="cicon-forward" aria-hidden="true"
          /></button>
        </view>
        <view class="pc-main">
          <view class="pc-head">
            <text class="pc-heading">{{ currentCategory.name }}</text>
            <button class="ss-reset-button pc-choice" @tap="openCategory(currentCategory.id)">
              {{ t('查看全部') }} <text class="cicon-forward" aria-hidden="true" />
            </button>
          </view>
          <view v-if="currentCategory.children?.length" class="pc-sub">
            <button
              v-for="item in currentCategory.children"
              :key="item.id"
              class="ss-reset-button pc-choice"
              @tap="openCategory(item.id)"
            >
              <image v-if="item.picUrl" mode="aspectFill" :src="sheep.$url.cdn(item.picUrl)" />
              {{ item.name }}
            </button>
          </view>
          <s-desktop-products v-if="state.pagination.list.length" :items="state.pagination.list" />
          <s-shop-state
            v-if="state.loadStatus === 'error' || !state.pagination.list.length"
            :loading="state.loadStatus === 'loading'"
            :error="state.loadStatus === 'error'"
            :title="
              t(
                state.loadStatus === 'loading'
                  ? '正在加载商品'
                  : state.loadStatus === 'error'
                  ? '商品暂时加载不出来'
                  : '暂时没有可展示的商品',
              )
            "
            :action="state.loadStatus === 'error' ? t('重试') : ''"
            @action="loadGoods()"
          />
          <button
            v-else-if="state.loadStatus !== 'noMore'"
            class="ss-reset-button pc-choice pc-more"
            :disabled="state.loadStatus === 'loading'"
            @tap="loadMore"
          >
            {{ t(state.loadStatus === 'loading' ? '正在加载商品' : '点击查看更多') }}
          </button>
        </view>
      </view>
      <view v-else-if="currentCategory" class="catalog__body" :style="scrollStyle">
        <scroll-view
          scroll-y
          class="catalog__rail"
          :scroll-into-view="activeRail"
          :style="scrollStyle"
        >
          <button
            v-for="item in state.categoryList"
            :id="'catalog-' + item.id"
            :key="item.id"
            class="ss-reset-button catalog__menu"
            :class="{ 'catalog__menu--selected': item.id === state.activeId }"
            :aria-pressed="item.id === state.activeId"
            hover-class="catalog__press"
            @tap="chooseCategory(item.id)"
            ><text class="catalog__menu-text">{{ item.name }}</text></button
          >
        </scroll-view>

        <!-- 以分类为 key，新分类从顶部开始，不继承上一栏的滚动位置。 -->
        <scroll-view
          :key="currentCategory.id"
          scroll-y
          class="catalog__panel"
          :style="scrollStyle"
          @scrolltolower="loadMore"
        >
          <view class="catalog__content">
            <view class="catalog__hero">
              <view class="catalog__hero-content">
                <text class="catalog__title">{{ currentCategory.name }}</text>
                <button
                  class="ss-reset-button catalog__all"
                  hover-class="catalog__press"
                  @tap="openCategory(currentCategory.id)"
                  >{{ t('浏览本分类商品') }} <text class="cicon-forward" aria-hidden="true"
                /></button>
              </view>
              <image
                v-if="currentCategory.picUrl && !bannerError"
                class="catalog__image"
                :src="sheep.$url.cdn(currentCategory.picUrl)"
                mode="aspectFill"
                lazy-load
                @error="bannerError = true"
              />
              <view v-else class="catalog__motif" aria-hidden="true"><view /><view /></view>
            </view>

            <second-one
              v-if="!listMode && currentCategory.children?.length"
              :items="currentCategory.children"
            />
            <s-shop-state
              v-else-if="!listMode"
              :title="t('该分类没有子分类')"
              :action="t('浏览本分类商品')"
              @action="openCategory(currentCategory.id)"
            />
            <template v-if="listMode">
              <first-one v-if="state.style === 'first_one'" :pagination="state.pagination" />
              <first-two v-else :pagination="state.pagination" />
              <s-shop-state
                v-if="state.loadStatus === 'error' || !state.pagination.list.length"
                :loading="state.loadStatus === 'loading'"
                :error="state.loadStatus === 'error'"
                :title="
                  t(
                    state.loadStatus === 'loading'
                      ? '正在加载商品'
                      : state.loadStatus === 'error'
                      ? '商品暂时加载不出来'
                      : '暂时没有可展示的商品',
                  )
                "
                :action="state.loadStatus === 'error' ? t('重试') : ''"
                @action="loadGoods()"
              />
              <uni-load-more
                v-else
                :status="state.loadStatus"
                :content-text="{ contentdown: t('点击查看更多') }"
                @tap="loadMore"
              />
            </template>
          </view>
        </scroll-view>
      </view>
      <s-shop-state
        v-else
        :loading="state.status === 'loading'"
        :error="state.status === 'error'"
        :title="
          t(
            state.status === 'loading'
              ? '正在加载分类'
              : state.status === 'error'
              ? '分类暂时加载不出来'
              : '暂时没有商品分类',
          )
        "
        :action="
          state.status === 'error' ? t('重试') : state.status === 'empty' ? t('浏览商品') : ''
        "
        @action="
          state.status === 'error' ? loadCategories() : sheep.$router.go('/pages/goods/list')
        "
      />
    </view>
  </s-layout>
</template>

<script setup>
  import { useWebDesktop } from '@/sheep/helper/use-web-storefront';
  import { computed, reactive, ref, watch } from 'vue';
  import { onShow } from '@dcloudio/uni-app';
  import { getLocale, t } from '@/sheep/i18n';
  import { onWebLocaleRefresh } from '@/sheep/helper/use-web-storefront';
  import CategoryApi from '@/sheep/api/product/category';
  import SpuApi from '@/sheep/api/product/spu';
  import { handleTree } from '@/sheep/helper/utils';
  import sheep from '@/sheep';
  const desktop = useWebDesktop();
  import firstOne from './components/first-one.vue';
  import firstTwo from './components/first-two.vue';
  import secondOne from './components/second-one.vue';

  const state = reactive({
    style: 'second_one',
    categoryList: [],
    activeId: null,
    status: 'loading',
    pagination: { list: [], total: 0, pageNo: 0, pageSize: desktop.value ? 12 : 6 },
    loadStatus: 'noMore',
  });
  const listMode = computed(
    () => desktop.value || ['first_one', 'first_two'].includes(state.style),
  );
  const currentCategory = computed(() =>
    state.categoryList.find((item) => item.id === state.activeId),
  );
  const activeRail = computed(() =>
    state.activeId == null ? undefined : 'catalog-' + state.activeId,
  );
  const bannerError = ref(false);
  const { navbar, device } = sheep.$platform;
  const reservedHeight = navbar + 56 + (device.safeAreaInsets?.bottom || 0) + 68;
  const scrollStyle = { height: `calc(100vh - ${reservedHeight}px)` };
  let categoryRequest = 0;
  let goodsRequest = 0;
  let loadedLocale = '';
  let pendingCategoryId;

  function openCategory(id) {
    sheep.$router.go('/pages/goods/list', { categoryId: id });
  }

  function selectIncomingCategory(nodes, requested) {
    const contains = (node) =>
      String(node.id) === String(requested) || node.children?.some(contains);
    return nodes.find(contains)?.id;
  }

  function chooseCategory(id, reset = false) {
    if (id === state.activeId && !reset) {
      return;
    }
    goodsRequest++;
    state.activeId = id;
    bannerError.value = false;
    state.pagination.pageNo = 0;
    state.pagination.list = [];
    state.pagination.total = 0;
    state.loadStatus = 'noMore';
    if (listMode.value && currentCategory.value) {
      void loadGoods();
    }
  }

  async function loadCategories() {
    const request = ++categoryRequest;
    const locale = getLocale();
    const keep = state.activeId;
    state.status = 'loading';
    try {
      const result = await CategoryApi.getCategoryList();
      if (request !== categoryRequest || getLocale() !== locale) {
        return;
      }
      if (result?.code !== 0 || !Array.isArray(result.data)) {
        throw new Error('categories');
      }
      state.categoryList = handleTree(result.data);
      loadedLocale = locale;
      state.status = state.categoryList.length ? 'ready' : 'empty';
      chooseCategory(
        selectIncomingCategory(state.categoryList, pendingCategoryId) ??
          selectIncomingCategory(state.categoryList, keep) ??
          state.categoryList[0]?.id ??
          null,
        true,
      );
      pendingCategoryId = undefined;
    } catch {
      if (request === categoryRequest && getLocale() === locale) {
        state.categoryList = [];
        chooseCategory(null, true);
        state.status = 'error';
      }
    }
  }

  async function loadGoods() {
    if (!currentCategory.value || state.loadStatus === 'loading') {
      return;
    }
    const request = ++goodsRequest;
    const categoryId = currentCategory.value.id;
    const pageNo = state.pagination.pageNo + 1;
    const locale = getLocale();
    state.loadStatus = 'loading';
    try {
      const result = await SpuApi.getSpuPage({
        categoryId,
        pageNo,
        pageSize: state.pagination.pageSize,
      });
      if (request !== goodsRequest || locale !== getLocale() || categoryId !== state.activeId) {
        return;
      }
      if (result?.code !== 0 || !Array.isArray(result?.data?.list)) {
        throw new Error('goods');
      }
      const incoming = result.data.list;
      const seen = new Set(state.pagination.list.map(({ id }) => id));
      for (const item of incoming)
        if (!seen.has(item.id)) {
          seen.add(item.id);
          state.pagination.list.push(item);
        }
      state.pagination.pageNo = pageNo;
      state.pagination.total = Number(result.data.total);
      state.loadStatus =
        incoming.length && state.pagination.list.length < state.pagination.total
          ? 'more'
          : 'noMore';
    } catch {
      if (request === goodsRequest && locale === getLocale() && categoryId === state.activeId) {
        state.loadStatus = 'error';
      }
    }
  }

  function loadMore() {
    if (listMode.value && state.loadStatus === 'more') {
      void loadGoods();
    }
  }

  watch(desktop, (wide) => {
    state.pagination.pageSize = wide ? 12 : 6;
    if (currentCategory.value && state.status === 'ready') {
      chooseCategory(state.activeId, true);
    }
  });
  onWebLocaleRefresh(loadCategories);

  onShow(() => {
    uni.hideTabBar({ fail: () => {} });
    const appStore = sheep.$store('app');
    const id = appStore.paramsForTabbar?.id;
    appStore.clearParamsForTabbar();
    if (id != null) {
      pendingCategoryId = id;
    }
    if (loadedLocale !== getLocale() || state.status === 'error') {
      void loadCategories();
    } else if (pendingCategoryId != null) {
      const target = selectIncomingCategory(state.categoryList, pendingCategoryId);
      pendingCategoryId = undefined;
      if (target != null) {
        chooseCategory(target);
      }
    }
  });
</script>

<style lang="scss" scoped>
  .catalog {
    min-width: 0;
    word-break: normal;
    overflow-wrap: anywhere;
    background: var(--ui-BG-1);
  }
  .catalog__top {
    padding: 9px 28rpx 11px;
    height: 68px;
    box-sizing: border-box;
  }
  .catalog__search {
    display: flex;
    width: 100%;
    min-height: 44px;
    box-sizing: border-box;
    padding: 0 24rpx;
    gap: 15rpx;
    align-items: center;
    border-radius: 22rpx;
    border: 1px solid var(--ui-Line);
    background: var(--ui-BG);
    color: var(--ui-TC-2);
    font-size: 27rpx;
    line-height: 1.3;
  }
  .catalog__search .cicon-search,
  .catalog__search-end {
    color: var(--shop-accent-text);
  }
  .catalog__search-end {
    margin-left: auto;
  }
  .catalog__body {
    display: flex;
  }
  .catalog__rail {
    flex: 0 0 174rpx;
    width: 174rpx;
  }
  .catalog__menu {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: flex-start;
    width: calc(100% - 14rpx);
    padding: 10rpx 12rpx 10rpx 18rpx;
    margin: 0 0 8rpx 8rpx;
    text-align: left;
    min-height: 48px;
    border-radius: 16rpx;
    box-sizing: border-box;
    color: var(--ui-TC-2);
    font-size: 27rpx;
    line-height: 1.4;
  }
  .catalog__menu-text {
    min-width: 0;
    white-space: normal;
    overflow-wrap: anywhere;
    word-break: break-word;
  }
  .catalog__menu--selected {
    background: var(--ui-BG-Main-light, var(--ui-BG));
    color: var(--shop-accent-text);
    font-weight: 700;
  }
  .catalog__menu--selected::before {
    position: absolute;
    content: '';
    width: 5rpx;
    height: 30rpx;
    left: 2rpx;
    top: calc(50% - 15rpx);
    border-radius: 5rpx;
    background: var(--shop-accent-text);
  }
  .catalog__panel {
    flex: 1;
    width: 0;
    min-width: 0;
  }
  .catalog__content {
    padding: 0 22rpx 28rpx 12rpx;
  }
  .catalog__hero {
    position: relative;
    isolation: isolate;
    min-height: 174rpx;
    overflow: hidden;
    padding: 21rpx 23rpx 12rpx;
    box-sizing: border-box;
    border: 1px solid var(--ui-Line);
    border-radius: 26rpx;
    margin-bottom: 18rpx;
    background: linear-gradient(110deg, var(--ui-BG) 25%, var(--ui-BG-Main-light));
  }
  .catalog__hero-content {
    min-width: 0;
    position: relative;
    z-index: 1;
  }
  .catalog__title {
    display: block;
    margin-top: 9rpx;
    max-width: 66%;
    font-size: 38rpx;
    font-weight: 700;
    color: var(--ui-TC);
    line-height: 1.17;
    overflow-wrap: anywhere;
    word-break: break-word;
  }
  .catalog__all {
    display: inline-flex;
    align-items: center;
    gap: 7rpx;
    min-height: 44px;
    max-width: 100%;
    color: var(--shop-accent-text);
    font-size: 24rpx;
    text-align: left;
    white-space: normal;
    line-height: 1.3;
  }
  .catalog__image {
    position: absolute;
    right: 17rpx;
    top: 17rpx;
    width: 26%;
    height: 106rpx;
    border-radius: 16rpx;
    z-index: 0;
    background: var(--ui-BG-2);
  }
  .catalog__motif {
    position: absolute;
    right: -37rpx;
    top: -38rpx;
    width: 173rpx;
    height: 173rpx;
    z-index: -1;
  }
  .catalog__motif view {
    position: absolute;
    inset: 0;
    border: 1px solid var(--shop-accent-text);
    border-radius: 50%;
    opacity: 0.36;
  }
  .catalog__motif view + view {
    inset: 21rpx;
  }
  .catalog__press {
    opacity: 0.75;
  }
</style>

<style lang="scss" scoped>
  /* #ifdef H5 */
  @media (min-width: 920px) {
    .catalog:has(.pc-catalog) {
      background: transparent;
    }
    .pc-catalog {
      display: grid;
      grid-template-columns: clamp(180px, 17vw, 228px) minmax(0, 1fr);
      gap: 24px;
    }
    .pc-rail {
      align-self: start;
      background: var(--ui-BG);
      border-radius: 12px;
      padding: 16px;
    }
    .pc-heading {
      display: block;
      font-size: 28px;
      font-weight: 650;
      line-height: 1.35;
      color: var(--ui-TC);
    }
    .pc-choice {
      min-height: 42px;
      padding: 8px 12px;
      display: flex;
      gap: 10px;
      align-items: center;
      font-size: 15px;
      line-height: 1.4;
      color: var(--ui-TC);
      border-radius: 7px;
      white-space: normal;
      text-align: left;
      cursor: pointer;
      max-width: 100%;
      &:hover,
      &.chosen {
        color: var(--shop-accent-text);
        background: var(--ui-BG-Main-light);
      }
      &:focus-visible {
        outline: 2px solid var(--shop-accent-text);
      }
    }
    .pc-rail .pc-choice {
      width: 100%;
      justify-content: space-between;
      margin-top: 4px;
    }
    .pc-rail .chosen {
      font-weight: 650;
    }
    .pc-head,
    .pc-sub {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: 20px;
    }
    .pc-head {
      justify-content: space-between;
    }
    .pc-sub .pc-choice,
    .pc-more {
      background: var(--ui-BG);
      border: 1px solid var(--ui-Line);
    }
    .pc-sub image {
      width: 32px;
      height: 32px;
      flex-shrink: 0;
      border-radius: 4px;
    }
    .pc-more {
      margin: 24px auto;
      width: fit-content;
    }
  }
  /* #endif */
</style>

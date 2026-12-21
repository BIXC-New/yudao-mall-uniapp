<template>
  <s-layout
    :title="storefront ? t('商品列表') : ''"
    navbar="normal"
    :leftWidth="0"
    :rightWidth="0"
    tools="search"
    :defaultSearch="state.keyword"
    @search="onSearch"
  >
    <!-- 筛选 -->
    <view v-if="desktop" class="pc-toolbar">
      <text v-if="state.keyword" class="pc-keyword">{{ state.keyword }}</text>
      <view class="pc-sort">
        <button
          v-for="(option, i) in state.tabList[0].list"
          :key="i"
          class="ss-reset-button pc-sort-option"
          :class="{ chosen: !state.currentTab && state.curFilter === i }"
          :aria-pressed="!state.currentTab && state.curFilter === i"
          @tap="selectSort(i)"
          >{{ option.label }}</button
        >
        <button
          v-for="(option, i) in state.tabList.slice(1)"
          :key="option.sort"
          class="ss-reset-button pc-sort-option"
          :class="{ chosen: state.currentTab === i + 1 }"
          :aria-pressed="state.currentTab === i + 1"
          @tap="onTabsChange({ ...option, index: i + 1 })"
          >{{ option.name }}</button
        >
      </view>
    </view>
    <su-sticky v-else bgColor="var(--ui-BG, #fff)">
      <view class="ss-flex">
        <view class="ss-flex-1">
          <su-tabs
            :list="state.tabList"
            :scrollable="false"
            @change="onTabsChange"
            :current="state.currentTab"
          />
        </view>
        <button
          v-if="!storefront"
          class="ss-reset-button list-icon"
          type="default"
          :aria-label="state.iconStatus ? t('切换为双列') : t('切换为单列')"
          @tap="state.iconStatus = !state.iconStatus"
        >
          <text v-if="state.iconStatus" class="sicon-goods-list" aria-hidden="true" />
          <text v-else class="sicon-goods-card" aria-hidden="true" />
        </button>
      </view>
    </su-sticky>

    <!-- 弹窗 -->
    <su-popup
      :show="!desktop && state.showFilter"
      type="top"
      round="10"
      :space="sys_navBar + 38"
      backgroundColor="var(--ui-BG, #fff)"
      :zIndex="10"
      @close="state.showFilter = false"
    >
      <view class="filter-list-box">
        <view
          class="filter-item"
          v-for="(item, index) in state.tabList[state.currentTab].list"
          :key="item.value"
          :class="[{ 'filter-item-active': index === state.curFilter }]"
          @tap="onFilterItem(index)"
        >
          {{ item.label }}
        </view>
      </view>
    </su-popup>

    <!-- #ifdef H5 -->
    <s-desktop-products
      v-if="desktop && state.pagination.list.length"
      :items="state.pagination.list"
    />
    <view v-else-if="storefront && state.pagination.list.length" class="web-result-grid">
      <view v-for="item in state.pagination.list" :key="item.id" class="web-result-tile">
        <s-goods-column
          size="md"
          :data="item"
          :topRadius="14"
          :bottomRadius="14"
          @click="sheep.$router.go('/pages/goods/index', { id: item.id })"
        />
      </view>
    </view>
    <!-- #endif -->
    <!-- 情况一：单列布局 -->
    <view
      v-if="!storefront && state.iconStatus && state.pagination.total > 0"
      class="goods-list ss-m-t-20"
    >
      <view
        class="ss-p-l-20 ss-p-r-20 ss-m-b-20"
        v-for="item in state.pagination.list"
        :key="item.id"
      >
        <s-goods-column
          class=""
          size="lg"
          :data="item"
          :topRadius="10"
          :bottomRadius="10"
          @click="sheep.$router.go('/pages/goods/index', { id: item.id })"
        />
      </view>
    </view>
    <!-- 情况二：双列布局 -->
    <view
      v-if="!storefront && !state.iconStatus && state.pagination.total > 0"
      class="ss-flex ss-flex-wrap ss-p-x-20 ss-m-t-20 ss-col-top"
    >
      <view class="goods-list-box">
        <view class="left-list" v-for="item in state.leftGoodsList" :key="item.id">
          <s-goods-column
            class="goods-md-box"
            size="md"
            :data="item"
            :topRadius="10"
            :bottomRadius="10"
            @click="sheep.$router.go('/pages/goods/index', { id: item.id })"
            @getHeight="mountMasonry($event, 'left')"
          >
            <template v-slot:cart>
              <button class="ss-reset-button cart-btn" />
            </template>
          </s-goods-column>
        </view>
      </view>
      <view class="goods-list-box">
        <view class="right-list" v-for="item in state.rightGoodsList" :key="item.id">
          <s-goods-column
            class="goods-md-box"
            size="md"
            :topRadius="10"
            :bottomRadius="10"
            :data="item"
            @click="sheep.$router.go('/pages/goods/index', { id: item.id })"
            @getHeight="mountMasonry($event, 'right')"
          >
            <template v-slot:cart>
              <button class="ss-reset-button cart-btn" />
            </template>
          </s-goods-column>
        </view>
      </view>
    </view>
    <button
      v-if="desktop && state.loadStatus === 'more'"
      class="ss-reset-button pc-sort-option pc-more"
      @tap="loadMore"
      >{{ t('点击查看更多') }}</button
    >
    <s-shop-state
      v-if="desktop && state.loadStatus === 'loading'"
      loading
      :title="t('正在加载商品')"
    />
    <uni-load-more
      v-if="!desktop && state.pagination.total > 0"
      :status="state.loadStatus"
      :content-text="{
        contentdown: t('上拉加载更多'),
      }"
      @tap="loadMore"
    />
    <s-shop-state
      v-if="state.loadStatus === 'error'"
      error
      :title="t('商品暂时加载不出来')"
      :action="t('重试')"
      @action="getList"
    />
    <s-empty
      v-else-if="state.loadStatus === 'noMore' && state.pagination.total === 0"
      icon="/static/soldout-empty.png"
      :text="t('暂无商品')"
    />
  </s-layout>
</template>

<script setup>
  import { useWebDesktop } from '@/sheep/helper/use-web-storefront';
  import { t } from '@/sheep/i18n';
  import { reactive, ref, watch } from 'vue';
  import { onLoad, onReachBottom } from '@dcloudio/uni-app';
  import sheep from '@/sheep';
  const desktop = useWebDesktop();
  import { isWebStorefront, onWebLocaleRefresh } from '@/sheep/helper/use-web-storefront';
  import { concat } from '@/sheep/helper/lodash';
  import { resetPagination } from '@/sheep/helper/utils';
  import SpuApi from '@/sheep/api/product/spu';
  import OrderApi from '@/sheep/api/trade/order';
  import { appendSettlementProduct } from '@/sheep/hooks/useGoods';
  import { usePromotionAudience } from '@/sheep/hooks/usePromotionAudience';
  const { scope: promotionScope, current: isCurrentAudience } = usePromotionAudience();

  const storefront = isWebStorefront();
  const sys_navBar = sheep.$platform.navbar;
  const emits = defineEmits(['close', 'change']);

  const state = reactive({
    pagination: {
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: desktop.value ? 12 : 6,
    },
    currentSort: undefined,
    currentOrder: undefined,
    currentTab: 0, // 当前选中的 tab
    curFilter: 0, // 当前选中的 list 筛选项
    showFilter: false,
    iconStatus: false, // true - 单列布局；false - 双列布局
    keyword: '',
    categoryId: 0,
    tabList: [
      {
        get name() {
          return state.tabList[0].list[state.curFilter]?.label || t('综合推荐');
        },
        list: [
          {
            get label() {
              return t('综合推荐');
            },
          },
          {
            get label() {
              return t('价格升序');
            },
            sort: 'price',
            order: true,
          },
          {
            get label() {
              return t('价格降序');
            },
            sort: 'price',
            order: false,
          },
        ],
      },
      {
        get name() {
          return t('销量');
        },
        sort: 'salesCount',
        order: false,
      },
      {
        get name() {
          return t('新品优先');
        },
        sort: 'createTime',
        order: false,
      },
    ],
    loadStatus: '',
    leftGoodsList: [], // 双列布局 - 左侧商品
    rightGoodsList: [], // 双列布局 - 右侧商品
  });

  // 加载瀑布流
  let count = 0;
  let leftHeight = 0;
  let rightHeight = 0;

  // 处理双列布局 leftGoodsList + rightGoodsList
  function mountMasonry(height = 0, where = 'left') {
    if (where === 'left') {
      leftHeight += height;
    } else {
      rightHeight += height;
    }
    if (!state.pagination.list[count]) {
      return;
    }

    if (leftHeight <= rightHeight) {
      state.leftGoodsList.push(state.pagination.list[count]);
    } else {
      state.rightGoodsList.push(state.pagination.list[count]);
    }
    count++;
  }

  // 清空列表
  let requestEpoch = 0;
  let initialized = false;
  function emptyList() {
    requestEpoch++;
    state.loadStatus = '';
    resetPagination(state.pagination);
    state.leftGoodsList = [];
    state.rightGoodsList = [];
    count = 0;
    leftHeight = 0;
    rightHeight = 0;
  }

  // 搜索
  function onSearch(e) {
    state.keyword = e;
    emptyList();
    getList(state.currentSort, state.currentOrder);
  }

  // 点击
  function onTabsChange(e) {
    // 如果点击的是【综合推荐】，则直接展开或者收起筛选项
    if (state.tabList[e.index].list) {
      state.currentTab = e.index;
      state.showFilter = !state.showFilter;
      return;
    }
    state.showFilter = false;

    // 如果点击的是【销量】或者【新品优先】，则直接切换 tab
    if (e.index === state.currentTab) {
      return;
    }

    state.currentTab = e.index;
    state.currentSort = e.sort;
    state.currentOrder = e.order;
    emptyList();
    getList(e.sort, e.order);
  }

  function selectSort(index) {
    state.currentTab = 0;
    onFilterItem(index);
  }

  // 点击 tab 的 list 筛选项
  const onFilterItem = (val) => {
    // 如果点击的是当前的筛选项，则直接收起筛选项，不要加载数据
    // 这里选择 tabList[0] 的原因，是目前只有它有 list
    if (
      state.currentSort === state.tabList[0].list[val].sort &&
      state.currentOrder === state.tabList[0].list[val].order
    ) {
      state.showFilter = false;
      return;
    }
    state.showFilter = false;

    // 设置筛选条件
    state.curFilter = val;
    state.currentSort = state.tabList[0].list[val].sort;
    state.currentOrder = state.tabList[0].list[val].order;
    // 清空 + 加载数据
    emptyList();
    getList();
  };

  async function getList() {
    const epoch = requestEpoch;
    const scope = promotionScope.value;
    const pageNo = state.pagination.pageNo;
    state.loadStatus = 'loading';
    try {
      const result = await SpuApi.getSpuPage({
        pageNo,
        pageSize: state.pagination.pageSize,
        sortField: state.currentSort,
        sortAsc: state.currentOrder,
        categoryId: state.categoryId,
        keyword: state.keyword,
      });
      if (epoch !== requestEpoch || !isCurrentAudience(scope)) {
        return;
      }
      if (result?.code !== 0 || !Array.isArray(result.data?.list)) {
        throw new Error('catalog');
      }
      const data = result.data;
      if (data.list.length) {
        const offers = await OrderApi.getSettlementProduct(
          data.list.map((item) => item.id).join(','),
          scope.sessionEpoch,
        ).catch(() => null);
        if (isCurrentAudience(scope) && offers?.code === 0) {
          appendSettlementProduct(data.list, offers.data || []);
        }
      }
      if (epoch !== requestEpoch || !isCurrentAudience(scope)) {
        return;
      }
      state.pagination.list = concat(state.pagination.list, data.list);
      state.pagination.total = Number(data.total) || 0;
      state.loadStatus =
        data.list.length && state.pagination.list.length < state.pagination.total
          ? 'more'
          : 'noMore';
      if (!storefront) {
        mountMasonry();
      }
    } catch {
      if (epoch !== requestEpoch) {
        return;
      }
      // 失败时保留当前页码，重试不会跳过这一页。
      state.loadStatus = 'error';
    }
  }

  function loadMore() {
    if (state.loadStatus !== 'more') {
      return;
    }
    state.pagination.pageNo++;
    void getList();
  }

  onWebLocaleRefresh(() => {
    emptyList();
    return getList();
  });

  watch(
    promotionScope,
    () => {
      if (initialized) {
        emptyList();
        void getList();
      }
    },
    { flush: 'sync' },
  );

  onLoad((options) => {
    initialized = true;
    state.categoryId = options.categoryId;
    state.keyword = options.keyword;
    getList(state.currentSort, state.currentOrder);
  });

  // 上拉加载更多
  onReachBottom(() => {
    loadMore();
  });
</script>

<style lang="scss" scoped>
  .goods-list-box {
    width: 50%;
    box-sizing: border-box;

    .left-list {
      margin-right: 10rpx;
      margin-bottom: 20rpx;
    }

    .right-list {
      margin-left: 10rpx;
      margin-bottom: 20rpx;
    }
  }

  .goods-box {
    &:nth-last-of-type(1) {
      margin-bottom: 0 !important;
    }

    &:nth-child(2n) {
      margin-right: 0;
    }
  }

  .list-icon {
    flex: 0 0 auto;
    min-width: 44px;
    padding-inline: 8rpx;
    min-height: 44px;
    align-self: stretch;
    border-inline-start: 1px solid var(--ui-Line);
    border-radius: 0;
    color: var(--shop-accent-text, var(--ui-TC));
    background: var(--ui-BG, #fff);

    &.button-hover {
      color: var(--shop-accent-text, var(--ui-TC));
      background: var(--ui-BG-Main-light, var(--ui-BG));
      transform: none;
    }

    .sicon-goods-card,
    .sicon-goods-list {
      font-size: 40rpx;
    }
  }

  .goods-card {
    margin-left: 20rpx;
  }

  .list-filter-tabs {
    background-color: var(--ui-BG, #fff);
  }

  .filter-list-box {
    padding: 28rpx 52rpx;

    .filter-item {
      font-size: 28rpx;
      font-weight: 500;
      color: var(--ui-TC, #303030);
      line-height: normal;
      margin-bottom: 24rpx;

      &:nth-last-child(1) {
        margin-bottom: 0;
      }
    }

    .filter-item-active {
      color: var(--shop-accent-text, var(--ui-TC));
    }
  }

  .tab-item {
    height: 50px;
    position: relative;
    z-index: 11;

    .tab-title {
      font-size: 30rpx;
    }

    .cur-tab-title {
      font-weight: $font-weight-bold;
    }

    .tab-line {
      width: 60rpx;
      height: 6rpx;
      border-radius: 6rpx;
      position: absolute;
      left: 50%;
      transform: translateX(-50%);
      bottom: 10rpx;
      background-color: var(--ui-BG-Main);
      z-index: 12;
    }
  }
  /* #ifdef H5 */
  .pc-toolbar,
  .pc-sort {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }
  .pc-toolbar {
    justify-content: space-between;
    margin-bottom: 24px;
    gap: 16px;
  }
  .pc-keyword {
    color: var(--ui-TC);
    font-size: 28px;
    font-weight: 650;
    overflow-wrap: anywhere;
  }
  .pc-sort-option {
    color: var(--ui-TC);
    font-size: 15px;
    line-height: 1.4;
    min-height: 42px;
    padding: 8px 14px;
    border-radius: 7px;
    cursor: pointer;
    max-width: 100%;
    white-space: normal;
    overflow-wrap: anywhere;
    &:hover,
    &.chosen {
      background: var(--ui-BG-Main-light);
      color: var(--shop-accent-text);
    }
    &.chosen {
      font-weight: 650;
    }
    &:focus-visible {
      outline: 2px solid var(--shop-accent-text);
    }
  }
  .pc-more {
    width: fit-content;
    margin: 24px auto;
    border: 1px solid var(--ui-Line);
  }
  .web-result-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
    margin: 16px 0;
  }
  .web-result-tile {
    min-width: 0;
    border: 1px solid var(--ui-Line);
    overflow: hidden;
    border-radius: 14px;
  }
  @media (min-width: 920px) {
    .web-result-grid {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
  }
  /* #endif */
</style>

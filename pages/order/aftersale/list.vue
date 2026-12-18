<!-- 售后列表 -->
<template>
  <s-layout :title="t('售后列表')">
    <!-- tab -->
    <su-sticky bgColor="var(--ui-BG)">
      <su-tabs
        :list="tabMaps"
        :scrollable="longTabs"
        @change="onTabsChange"
        :current="state.currentTab"
      />
    </su-sticky>
    <s-empty
      v-if="state.pagination.total === 0"
      icon="/static/data-empty.png"
      :text="t('暂无数据')"
    />
    <!-- 列表 -->
    <view v-if="state.pagination.total > 0">
      <view
        class="list-box ss-m-y-20"
        v-for="order in state.pagination.list"
        :key="order.id"
        @tap="sheep.$router.go('/pages/order/aftersale/detail', { id: order.id })"
      >
        <view class="order-head ss-flex ss-col-center ss-row-between">
          <text class="no">{{ t('服务单号：') }}{{ order.no }}</text>
          <text class="state">{{ formatAfterSaleStatus(order) }}</text>
        </view>
        <s-goods-item
          :img="order.picUrl"
          :title="order.spuName"
          :skuText="order.properties.map((property) => property.valueName).join(' ')"
          :price="order.refundPrice"
        />
        <view class="apply-box ss-flex ss-col-center ss-row-between border-bottom ss-p-x-20">
          <view class="ss-flex ss-col-center">
            <view class="title ss-m-r-20">{{
              order.way === 10 ? t('仅退款') : t('退款退货')
            }}</view>
            <view class="value">{{ formatAfterSaleStatusDescription(order) }}</view>
          </view>
          <text class="_icon-forward"></text>
        </view>
        <view
          v-if="order?.buttons.includes('cancel')"
          class="tool-btn-box ss-flex ss-col-center ss-row-right ss-p-r-20"
        >
          <view>
            <button
              class="ss-reset-button tool-btn"
              @tap.stop="onApply(order.id)"
            >
              {{ t('取消申请') }}
            </button>
          </view>
        </view>
      </view>
    </view>
    <uni-load-more
      v-if="state.pagination.total > 0"
      :status="state.loadStatus"
      :content-text="{
        contentdown: t('上拉加载更多'),
      }"
      @tap="loadMore"
    />
  </s-layout>
</template>

<script setup>
  import { showThemedModal } from '@/sheep/helper/themed-modal.mjs';
  import { computed } from 'vue';
  import { t } from '@/sheep/i18n';
  import sheep from '@/sheep';
  import { onLoad, onReachBottom } from '@dcloudio/uni-app';
  import { reactive } from 'vue';
  import { concat } from '@/sheep/helper/lodash';
  import {
    formatAfterSaleStatus,
    formatAfterSaleStatusDescription,
    handleAfterSaleButtons,
  } from '@/sheep/hooks/useGoods';
  import AfterSaleApi from '@/sheep/api/trade/afterSale';
  import { resetPagination } from '@/sheep/helper/utils';

  const state = reactive({
    currentTab: 0,
    showApply: false,
    pagination: {
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
    },
    loadStatus: '',
  });

  const longTabs = computed(() => tabMaps.some((tab) => tab.name.length > 5));
  const tabMaps = [
    {
      get name() {
        return t('全部');
      },
      value: [],
    },
    {
      get name() {
        return t('申请中');
      },
      value: [10],
    },
    {
      get name() {
        return t('处理中');
      },
      value: [20, 30, 40],
    },
    {
      get name() {
        return t('已完成');
      },
      value: [50],
    },
    {
      get name() {
        return t('已拒绝');
      },
      value: [61, 62, 63],
    },
  ];

  // 切换选项卡
  function onTabsChange(e) {
    resetPagination(state.pagination);
    state.currentTab = e.index;
    getOrderList();
  }

  // 获取售后列表
  async function getOrderList() {
    state.loadStatus = 'loading';
    let { data, code } = await AfterSaleApi.getAfterSalePage({
      pageNo: state.pagination.pageNo,
      pageSize: state.pagination.pageSize,
      statuses: tabMaps[state.currentTab].value.join(','),
    });
    if (code !== 0) {
      return;
    }
    data.list.forEach((order) => handleAfterSaleButtons(order));
    state.pagination.list = concat(state.pagination.list, data.list);
    state.pagination.total = data.total;
    state.loadStatus = state.pagination.list.length < state.pagination.total ? 'more' : 'noMore';
  }

  function onApply(orderId) {
    showThemedModal({
      title: t('提示'),
      content: t('确定要取消此申请吗？'),
      success: async function (res) {
        if (!res.confirm) {
          return;
        }
        const { code } = await AfterSaleApi.cancelAfterSale(orderId);
        if (code === 0) {
          resetPagination(state.pagination);
          await getOrderList();
        }
      },
    });
  }

  onLoad(async (options) => {
    if (options.type) {
      state.currentTab = options.type;
    }
    await getOrderList();
  });

  // 加载更多
  function loadMore() {
    if (state.loadStatus === 'noMore') {
      return;
    }
    state.pagination.pageNo++;
    getOrderList();
  }

  // 上拉加载更多
  onReachBottom(() => {
    loadMore();
  });
</script>

<style lang="scss" scoped>
  .list-box {
    background-color: var(--ui-BG, #fff);

    margin-inline: 20rpx;
    border-radius: var(--lux-radius, 20rpx);
    border: 1px solid var(--ui-Line);
    word-break: normal;
    overflow-wrap: anywhere;
    .order-head {
      padding: 16rpx 20rpx;
      min-height: 84rpx;
      box-sizing: border-box;
      gap: 12rpx;
      flex-wrap: wrap;
      .no {
        color: var(--ui-TC-2);
        font-size: 26rpx;
      }
      .state {
        color: var(--shop-accent-text);
        font-size: 26rpx;
        font-weight: 600;
      }
    }

    .apply-box {
      min-height: 88rpx;
      padding-block: 12rpx;
      > .ss-flex {
        flex-wrap: wrap;
        gap: 8rpx;
      }

      .title {
        font-size: 24rpx;
      }

      .value {
        font-size: 25rpx;
        color: var(--ui-TC-1, #525252);
      }
    }

    .tool-btn-box {
      min-height: 100rpx;

      .tool-btn {
        min-height: 38px;
        padding: 12rpx 24rpx;
        line-height: 1.35;
        white-space: normal;
        background: var(--ui-BG-1, #f6f6f6);
        border-radius: 30rpx;
        font-size: 26rpx;
        font-weight: 400;
      }
    }
  }
</style>

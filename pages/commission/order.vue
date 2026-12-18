<!-- 分销 - 订单明细 -->
<template>
  <s-layout :title="t('分销订单')">
    <view class="commission-page">
      <view class="commission-summary">
        <text class="summary-label">{{ t('累计推广订单（单）') }}</text>
        <text class="summary-value">{{ state.totals }}</text>
      </view>

      <view class="commission-toolbar order-tabs">
        <button
          v-for="(tab, index) in tabMaps"
          :key="tab.value"
          class="commission-control"
          :class="{ 'control-active': state.currentTab === index }"
          :aria-pressed="state.currentTab === index"
          @click="onTabsChange(index)"
          >{{ tab.name }}</button
        >
      </view>

      <view class="commission-results">
        <view
          class="commission-row"
          v-for="item in state.pagination.list"
          :key="item.id || item.bizId"
        >
          <view class="row-main">
            <text class="row-title">{{ item.title }}</text>
            <text class="row-meta">{{ t('订单编号：') }}{{ item.bizId }}</text>
            <text class="row-meta">{{
              sheep.$helper.timeFormat(item.createTime, 'yyyy-mm-dd hh:MM:ss')
            }}</text>
          </view>
          <view class="row-actions">
            <text class="row-status">
              {{ item.status === 0 ? t('待结算') : item.status === 1 ? t('已结算') : t('已取消') }}
            </text>
            <text class="row-amount"
              >{{ t('( 佣金') }} {{ fen2yuan(item.price) }} {{ t('元 )') }}</text
            >
          </view>
        </view>
        <s-empty
          v-if="state.pagination.total === 0"
          icon="/static/order-empty.png"
          :text="t('暂无订单')"
        />
        <uni-load-more
          v-if="state.pagination.total > 0"
          :status="state.loadStatus"
          :content-text="{ contentdown: t('上拉加载更多') }"
          @tap="loadMore"
        />
      </view>
    </view>
  </s-layout>
</template>

<script setup>
  import { t } from '@/sheep/i18n';
  import sheep from '@/sheep';
  import { onLoad, onReachBottom } from '@dcloudio/uni-app';
  import { reactive } from 'vue';
  import { concat } from '@/sheep/helper/lodash';
  import { resetPagination } from '@/sheep/helper/utils';
  import BrokerageApi from '@/sheep/api/trade/brokerage';
  import { fen2yuan } from '../../sheep/hooks/useGoods';

  const state = reactive({
    totals: 0, // 累计推广订单（单）

    currentTab: 0,
    loadStatus: '',
    pagination: {
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 8,
    },
  });

  const tabMaps = [
    {
      get name() {
        return t('全部');
      },
      value: -1,
    },
    {
      get name() {
        return t('待结算');
      },
      value: 0, // 待结算
    },
    {
      get name() {
        return t('已结算');
      },
      value: 1, // 已结算
    },
  ];

  // 切换选项卡
  function onTabsChange(index) {
    if (state.currentTab === index) {
      return;
    }
    resetPagination(state.pagination);
    state.currentTab = index;
    getOrderList();
  }

  // 获取订单列表
  async function getOrderList() {
    state.loadStatus = 'loading';
    const tab = tabMaps[state.currentTab];
    const queryParams = {
      pageSize: state.pagination.pageSize,
      pageNo: state.pagination.pageNo,
      bizType: 1, // 获得推广佣金
      status: tab.value,
    };
    if (tab.value < 0) {
      delete queryParams.status;
    }
    const { code, data } = await BrokerageApi.getBrokerageRecordPage(queryParams);
    if (code !== 0) {
      return;
    }
    state.pagination.list = concat(state.pagination.list, data.list);
    state.pagination.total = data.total;
    state.loadStatus = state.pagination.list.length < state.pagination.total ? 'more' : 'noMore';
    if (state.currentTab === 0) {
      state.totals = data.total;
    }
  }

  onLoad(() => {
    getOrderList();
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
  @import './commission-page.scss';
  .order-tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 12rpx;
    padding: 16rpx;
    > button {
      flex: 1 1 128rpx;
    }
  }
</style>

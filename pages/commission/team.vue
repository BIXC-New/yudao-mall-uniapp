<!-- 分销 - 我的团队 -->
<template>
  <s-layout :title="t('我的团队')">
    <view class="commission-page">
      <view class="commission-summary">
        <text class="summary-label">{{ t('推广人数') }}</text>
        <text class="summary-value">
          {{
            (state.summary.firstBrokerageUserCount || 0) +
            (state.summary.secondBrokerageUserCount || 0)
          }}
        </text>
      </view>

      <view class="commission-toolbar team-filters">
        <view class="team-levels">
          <button
            v-for="level in [1, 2]"
            :key="level"
            class="commission-control"
            :class="{ 'control-active': state.level === level }"
            :aria-pressed="state.level === level"
            @click="setType(level)"
            >{{ level === 1 ? t('一级(') : t('二级(')
            }}{{
              (level === 1
                ? state.summary.firstBrokerageUserCount
                : state.summary.secondBrokerageUserCount) || 0
            }})</button
          >
        </view>
        <view class="team-search">
          <input
            v-model="state.nickname"
            :placeholder="t('点击搜索会员名称')"
            confirm-type="search"
            name="search"
            @confirm="submitForm"
          />
          <button class="commission-control control-primary" @click="submitForm">{{
            t('搜索')
          }}</button>
        </view>
        <view class="team-sorts">
          <button
            v-for="option in sortOptions"
            :key="option.key"
            class="commission-control"
            :class="{ 'control-active': state.sortKey === option.key }"
            :aria-pressed="state.sortKey === option.key"
            @click="setSort(option.key)"
          >
            {{ t(option.label) }}
            <text v-if="state.sortKey === option.key" class="sort-arrow">{{
              state.isAsc === 'asc' ? '↑' : '↓'
            }}</text>
          </button>
        </view>
      </view>

      <view class="commission-results">
        <view
          class="commission-row"
          v-for="(item, index) in state.pagination.list"
          :key="item.id || index"
        >
          <view class="team-person">
            <image v-if="item.avatar" class="team-avatar" :src="item.avatar" mode="aspectFill" />
            <view v-else class="team-avatar avatar-fallback" aria-hidden="true">{{
              (item.nickname || '·').slice(0, 1)
            }}</view>
            <view class="row-main">
              <text class="row-title">{{ item.nickname }}</text>
              <text class="row-meta">
                {{ t('加入时间:') }}
                {{ sheep.$helper.timeFormat(item.brokerageTime, 'yyyy-mm-dd hh:MM:ss') }}
              </text>
            </view>
          </view>
          <view class="team-numbers">
            <text>{{ item.brokerageUserCount || 0 }} {{ t('人') }}</text>
            <text>{{ item.brokerageOrderCount || 0 }} {{ t('单') }}</text>
            <text class="row-amount">{{ fen2yuan(item.brokeragePrice) || 0 }} {{ t('元') }}</text>
          </view>
        </view>
        <s-empty
          v-if="state.pagination.total === 0"
          icon="/static/data-empty.png"
          :text="t('暂无推广人数')"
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
  import BrokerageApi from '@/sheep/api/trade/brokerage';
  import { fen2yuan } from '../../sheep/hooks/useGoods';

  const sortOptions = [
    { key: 'userCount', label: '团队排序' },
    { key: 'price', label: '金额排序' },
    { key: 'orderCount', label: '订单排序' },
  ];
  const state = reactive({
    summary: {},
    pagination: {
      pageNo: 1,
      pageSize: 8,
      list: [],
      total: 0,
    },
    loadStatus: '',
    // ↓ 新 ui 逻辑
    level: 1,
    nickname: '',
    sortKey: '',
    isAsc: '',
  });

  function submitForm() {
    state.pagination.list = [];
    state.pagination.pageNo = 1;
    getTeamList();
  }

  async function getTeamList() {
    state.loadStatus = 'loading';
    let { code, data } = await BrokerageApi.getBrokerageUserChildSummaryPage({
      pageNo: state.pagination.pageNo,
      pageSize: state.pagination.pageSize,
      level: state.level,
      'sortingField.order': state.isAsc,
      'sortingField.field': state.sortKey,
      nickname: state.nickname,
    });
    if (code !== 0) {
      return;
    }
    state.pagination.list = concat(state.pagination.list, data.list);
    state.pagination.total = data.total;
    state.loadStatus = state.pagination.list.length < state.pagination.total ? 'more' : 'noMore';
  }

  function setType(level) {
    state.level = level;
    submitForm();
  }

  function setSort(sortKey) {
    state.isAsc = state.sortKey === sortKey && state.isAsc === 'desc' ? 'asc' : 'desc';
    state.sortKey = sortKey;
    submitForm();
  }

  onLoad(async () => {
    await getTeamList();
    // 概要数据
    let { data } = await BrokerageApi.getBrokerageUserSummary();
    if (data) {
      state.summary = data;
    }
  });

  // 加载更多
  function loadMore() {
    if (state.loadStatus === 'noMore') {
      return;
    }
    state.pagination.pageNo++;
    getTeamList();
  }

  // 上拉加载更多
  onReachBottom(() => {
    loadMore();
  });
</script>

<style lang="scss" scoped>
  @import './commission-page.scss';
  .team-filters {
    padding: 20rpx;
    display: flex;
    flex-direction: column;
    gap: 16rpx;
  }
  .team-levels,
  .team-sorts {
    display: flex;
    flex-wrap: wrap;
    gap: 12rpx;
    > button {
      flex: 1 1 128rpx;
    }
  }
  .team-search {
    display: flex;
    align-items: stretch;
    flex-wrap: wrap;
    gap: 12rpx;
    input {
      box-sizing: border-box;
      flex: 1 1 200rpx;
      min-width: 0;
      min-height: 46px;
      padding: 8rpx 16rpx;
      border-radius: 16rpx;
      border: 1rpx solid var(--ui-Input-Border, var(--ui-Line));
      background: var(--ui-Input-BG, var(--ui-BG-2));
      color: var(--ui-TC);
      font-size: 26rpx;
    }
    button {
      min-width: 92rpx;
    }
  }
  .team-person {
    display: flex;
    align-items: center;
    flex: 2 1 280rpx;
    min-width: 0;
    gap: 16rpx;
  }
  .team-avatar {
    width: 76rpx;
    height: 76rpx;
    border-radius: 50%;
    flex-shrink: 0;
    background: var(--ui-BG-2);
  }
  .avatar-fallback {
    display: flex;
    justify-content: center;
    align-items: center;
    color: var(--shop-promo-text, var(--ui-TC));
    background: var(--shop-promo-bg, var(--ui-BG-2));
    font-weight: 650;
  }
  .team-numbers {
    display: flex;
    gap: 6rpx 18rpx;
    justify-content: flex-end;
    flex-wrap: wrap;
    flex: 1 1 160rpx;
    color: var(--ui-TC-2);
    min-width: 0;
  }
  .sort-arrow {
    margin-inline-start: 4rpx;
    font-weight: 700;
  }
</style>

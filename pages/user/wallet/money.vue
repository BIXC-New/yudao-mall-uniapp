<!-- 我的钱包 -->
<template>
  <s-layout class="wallet-wrap" :title="t('钱包')">
    <!-- 钱包卡片 -->
    <view class="header-box ss-flex ss-row-center ss-col-center">
      <view class="card-box">
        <view class="card-head ss-flex ss-col-center">
          <view class="card-title ss-m-r-10">{{ t('钱包余额（元）') }}</view>
          <view
            @tap="state.showMoney = !state.showMoney"
            class="ss-eye-icon"
            :class="state.showMoney ? 'cicon-eye' : 'cicon-eye-off'"
          />
        </view>
        <view class="ss-flex ss-row-between ss-col-center ss-m-t-20">
          <view class="money-num">{{
            state.showMoney ? fen2yuan(userWallet.balance) : '*****'
          }}</view>
          <button v-if="state.ready && !storefront && !storefrontFailed" class="ss-reset-button topup-btn" @tap="sheep.$router.go('/pages/pay/recharge')">
            {{ t('充值') }}
          </button>
        </view>
      </view>
    </view>

    <su-sticky bgColor="var(--ui-BG)">
      <!-- 统计 -->
      <view class="filter-box ss-p-x-30 ss-flex ss-col-center ss-row-between">
        <uni-datetime-picker
          v-model="state.data"
          type="daterange"
          @change="onChangeTime"
          :end="state.today"
        >
          <button class="ss-reset-button date-btn">
            <text>{{ dateFilterText }}</text>
            <text class="cicon-drop-down ss-seldate-icon"></text>
          </button>
        </uni-datetime-picker>
        <view class="total-box">
          <view class="ss-m-b-10">{{ t('总收入￥') }}{{ fen2yuan(state.summary.totalIncome) }}</view>
          <view>{{ t('总支出￥') }}{{ fen2yuan(state.summary.totalExpense) }}</view>
        </view>
      </view>
      <su-tabs
        :list="tabMaps"
        @change="onChange"
        :scrollable="false"
        :current="state.currentTab"
      ></su-tabs>
    </su-sticky>
    <s-empty v-if="state.pagination.total === 0" :text="t('暂无数据')" icon="/static/data-empty.png" />

    <!-- 钱包记录 -->
    <view v-if="state.pagination.total > 0">
      <view
        class="wallet-list ss-flex border-bottom"
        v-for="item in state.pagination.list"
        :key="item.id"
      >
        <view class="list-content">
          <view class="title-box ss-flex ss-row-between ss-m-b-20">
            <text class="title ss-line-1">
              {{ item.title }}
            </text>
            <view class="money">
              <text v-if="item.price >= 0" class="add">+{{ fen2yuan(item.price) }}</text>
              <text v-else class="minus">{{ fen2yuan(item.price) }}</text>
            </view>
          </view>
          <text class="time">
            {{ sheep.$helper.timeFormat(state.createTime, 'yyyy-mm-dd hh:MM:ss') }}
          </text>
        </view>
      </view>
    </view>
    <uni-load-more
      v-if="state.pagination.total > 0"
      :status="state.loadStatus"
      :content-text="{
        contentdown: t('上拉加载更多'),
      }"
    />
  </s-layout>
</template>

<script setup>
  import { prepareStorefront } from '@/sheep/request';
  import { storefront, storefrontFailed } from '@/sheep/helper/storefront';
  import { t } from '@/sheep/i18n';
  import { computed, reactive } from 'vue';
  import { onLoad, onReachBottom } from '@dcloudio/uni-app';
  import sheep from '@/sheep';
  import dayjs from 'dayjs';
  import { concat } from '@/sheep/helper/lodash';
  import PayWalletApi from '@/sheep/api/pay/wallet';
  import { fen2yuan } from '@/sheep/hooks/useGoods';
  import { resetPagination } from '@/sheep/helper/utils';


  // 数据
  const state = reactive({
    ready: false,
    showMoney: false,
    date: [], // 筛选的时间段
    currentTab: 0,
    pagination: {
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 8,
    },
    summary: {
      totalIncome: 0,
      totalExpense: 0,
    },
    loadStatus: '',
    today: '',
  });

  const tabMaps = [
    {
      get name() { return t('全部'); },
      value: '',
    },
    {
      get name() { return t('收入'); },
      value: '1',
    },
    {
      get name() { return t('支出'); },
      value: '2',
    },
  ];

  const userWallet = computed(() => sheep.$store('user').userWallet);

  // 格式化时间段
  const dateFilterText = computed(() => {
    if (state.date[0] === state.date[1]) {
      return state.date[0];
    } else {
      return state.date.join('~');
    }
  });

  // 获得钱包记录分页
  async function getLogList() {
    state.loadStatus = 'loading';
    const { data, code } = await PayWalletApi.getWalletTransactionPage({
      pageNo: state.pagination.pageNo,
      pageSize: state.pagination.pageSize,
      type: tabMaps[state.currentTab].value,
      'createTime[0]': state.date[0] + ' 00:00:00',
      'createTime[1]': state.date[1] + ' 23:59:59',
    });
    if (code !== 0) {
      return;
    }
    state.pagination.list = concat(state.pagination.list, data.list);
    state.pagination.total = data.total;
    state.loadStatus = state.pagination.list.length < state.pagination.total ? 'more' : 'noMore';
  }

  // 获得钱包统计
  async function getSummary() {
    const { data, code } = await PayWalletApi.getWalletTransactionSummary({
      createTime: [state.date[0] + ' 00:00:00', state.date[1] + ' 23:59:59'],
    });
    if (code !== 0) {
      return;
    }
    state.summary = data;
  }

  onLoad(async () => {
    await prepareStorefront();
    if (storefrontFailed.value) return;
    state.ready = true;
    state.today = dayjs().format('YYYY-MM-DD');
    state.date = [state.today, state.today];
    getLogList();
    getSummary();
    // 刷新钱包的缓存
    sheep.$store('user').getWallet();
  });

  // 处理 tab 切换
  function onChange(e) {
    state.currentTab = e.index;
    // 重新加载列表
    resetPagination(state.pagination);
    getLogList();
    getSummary();
  }

  // 处理时间筛选
  function onChangeTime(e) {
    state.date[0] = e[0];
    state.date[1] = e[e.length - 1];
    // 重新加载列表
    resetPagination(state.pagination);
    getLogList();
    getSummary();
  }

  onReachBottom(() => {
    if (state.loadStatus === 'noMore') {
      return;
    }
    state.pagination.pageNo++;
    getLogList();
  });
</script>

<style lang="scss" scoped>
  // 钱包
  .header-box {
    padding: 20rpx 30rpx;

    .card-box {
      width: 100%;
      padding: 24rpx 30rpx;
      background: var(--ui-BG);
      border: 1px solid var(--ui-Border);
      border-radius: 20rpx;
      box-sizing: border-box;
      color: var(--ui-TC);

      .ss-flex { flex-wrap: wrap; row-gap: 12rpx; }
      .card-head { color: var(--ui-TC-1); font-size: 28rpx; }
      .ss-eye-icon { font-size: 40rpx; color: var(--shop-accent-text); }
      .money-num {
        font-size: 44rpx;
        font-variant-numeric: tabular-nums;
        font-weight: 600;
      }

      .topup-btn {
        min-height: 44px;
        padding: 8rpx 24rpx;
        line-height: 1.35;
        white-space: normal;
        border-radius: 30rpx;
        font-size: 26rpx;
        font-weight: 500;
        color: var(--shop-accent-text);
        border: 1px solid var(--ui-Border);
      }
    }
  }

  // 筛选

  .filter-box {
    box-sizing: border-box;
    min-height: 114rpx;
    padding: 18rpx 30rpx;
    flex-wrap: wrap;
    gap: 12rpx 20rpx;
    background: var(--ui-BG);
    border-bottom: 1px solid var(--ui-Border);

    .total-box {
      margin-inline-start: auto;
      font-size: 26rpx;
      font-weight: 500;
      line-height: 1.4;
      text-align: end;
      color: var(--ui-TC);
      overflow-wrap: anywhere;
      font-variant-numeric: tabular-nums;
    }

    .date-btn {
      display: flex;
      align-items: center;
      gap: 8rpx;
      min-height: 44px;
      max-width: 100%;
      padding: 8rpx 16rpx;
      background: var(--ui-BG-1);
      border: 1px solid var(--ui-Border);
      border-radius: 16rpx;
      font-size: 26rpx;
      line-height: 1.4;
      white-space: normal;
      overflow-wrap: anywhere;
      color: var(--ui-TC);

      .ss-seldate-icon { flex: none; font-size: 30rpx; color: var(--ui-TC-1); }
    }
  }

  .tabs-box {
    background: var(--ui-BG, #fff);
    border-bottom: 2rpx solid var(--ui-Border, #eeeeee);
  }

  // tab
  .wallet-tab-card {
    .tab-item {
      height: 80rpx;
      position: relative;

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
        bottom: 2rpx;
        background-color: var(--ui-BG-Main);
      }
    }
  }

  // 钱包记录
  .wallet-list {
    padding: 30rpx;
    background-color: var(--ui-BG, #fff);

    .head-img {
      width: 70rpx;
      height: 70rpx;
      border-radius: 50%;
      background: $gray-c;
    }

    .list-content {
      justify-content: space-between;
      align-items: flex-start;
      flex: 1;

      .title {
        font-size: 28rpx;
        color: var(--ui-TC, #303030);
        width: 400rpx;
      }

      .time {
        color: var(--ui-TC-2, $gray-c);
        font-size: 22rpx;
      }
    }

    .money {
      font-size: 28rpx;
      font-weight: bold;
      font-family: OPPOSANS;
      .add {
        color: var(--ui-BG-Main);
      }

      .minus {
        color: var(--ui-TC, #303030);
      }
    }
  }
</style>

<!-- 分销 - 佣金明细 -->
<template>
  <s-layout class="wallet-wrap" :title="t('佣金')">
    <!-- 钱包卡片 -->
    <view class="header-box ss-flex ss-row-center ss-col-center">
      <view class="card-box">
        <view class="card-head ss-flex ss-col-center">
          <view class="card-title ss-m-r-10">{{ t('当前佣金（元）') }}</view>
          <view
            @tap="state.showMoney = !state.showMoney"
            class="ss-eye-icon"
            :class="state.showMoney ? 'cicon-eye' : 'cicon-eye-off'"
          />
        </view>
        <view class="ss-flex ss-row-between ss-col-center ss-m-t-20">
          <view class="money-num">{{
            state.showMoney ? fen2yuan(state.summary.withdrawPrice || 0) : '*****'
          }}</view>
          <view class="ss-flex">
            <view class="ss-m-r-20">
              <button
                class="ss-reset-button withdraw-btn"
                @tap="sheep.$router.go('/pages/commission/withdraw')"
              >
                {{ t('提现') }}
              </button>
            </view>
            <button class="ss-reset-button balance-btn ss-m-l-20" @tap="state.showModal = true">
              {{ t('转余额') }}
            </button>
          </view>
        </view>

        <view class="ss-flex">
          <view class="loading-money">
            <view class="loading-money-title">{{ t('冻结佣金') }}</view>
            <view class="loading-money-num">
              {{ state.showMoney ? fen2yuan(state.summary.frozenPrice || 0) : '*****' }}
            </view>
          </view>
          <view class="loading-money ss-m-l-100">
            <view class="loading-money-title">{{ t('可提现佣金') }}</view>
            <view class="loading-money-num">
              {{ state.showMoney ? fen2yuan(state.summary.brokeragePrice || 0) : '*****' }}
            </view>
          </view>
        </view>
      </view>
    </view>

    <su-sticky bgColor="var(--ui-BG)">
      <!-- 统计 -->
      <view class="filter-box ss-p-x-30 ss-flex ss-col-center ss-row-between">
        <uni-datetime-picker
          v-model="state.date"
          type="daterange"
          @change="onChangeTime"
          :end="state.today"
        >
          <button class="ss-reset-button date-btn">
            <text>{{ dateFilterText }}</text>
            <text class="cicon-drop-down ss-seldate-icon" />
          </button>
        </uni-datetime-picker>

        <view class="total-box">
          <!-- TODO 芋艿：【钱包-可优化】这里暂时不考虑做 -->
          <!-- <view class="ss-m-b-10">总收入￥{{ state.pagination.income.toFixed(2) }}</view> -->
          <!-- <view>总支出￥{{ (-state.pagination.expense).toFixed(2) }}</view> -->
        </view>
      </view>
      <su-tabs
        :list="tabMaps"
        @change="onChangeTab"
        :scrollable="false"
        :current="state.currentTab"
      />
    </su-sticky>
    <s-empty
      v-if="state.pagination.total === 0"
      icon="/static/data-empty.png"
      :text="t('暂无数据')"
    ></s-empty>

    <!-- 转余额弹框 -->
    <su-popup
      :show="state.showModal"
      type="bottom"
      round="20"
      @close="state.showModal = false"
      showClose
    >
      <view class="ss-p-x-20 ss-p-y-30">
        <view class="model-title ss-m-b-30 ss-m-l-20">{{ t('转余额') }}</view>
        <view class="model-subtitle ss-m-b-100 ss-m-l-20">{{ t('将您的佣金转到余额中继续消费') }}</view>
        <view class="input-box ss-flex ss-col-center border-bottom ss-m-b-70 ss-m-x-20">
          <view class="unit">￥</view>
          <uni-easyinput
            :inputBorder="false"
            class="ss-flex-1 ss-p-l-10"
            v-model="state.price"
            type="number"
            :placeholder="t('请输入金额')"
          />
        </view>
        <button
          class="ss-reset-button model-btn ui-BG-Main-Gradient ui-Shadow-Main"
          @tap="onConfirm"
        >
          {{ t('确定') }}
        </button>
      </view>
    </su-popup>

    <!-- 钱包记录 -->
    <view v-if="state.pagination.total > 0">
      <!-- 分佣列表 -->
      <view v-if="state.currentTab === 0">
        <view
          class="wallet-list ss-flex border-bottom"
          v-for="item in state.pagination.list"
          :key="item.id"
        >
          <view class="list-content">
            <view class="title-box ss-flex ss-row-between ss-m-b-20">
              <text class="title ss-line-1">{{ item.title }}</text>
              <view class="money">
                <text v-if="item.price >= 0" class="add">+{{ fen2yuan(item.price) }}</text>
                <text v-else class="minus">{{ fen2yuan(item.price) }}</text>
              </view>
            </view>
            <view class="ss-flex ss-row-between ss-col-center">
              <text class="time">
                {{ sheep.$helper.timeFormat(item.createTime, 'yyyy-mm-dd hh:MM:ss') }}
              </text>
              <view class="ss-flex ss-col-center">
                <text class="status" :class="'status-' + item.status">{{ item.statusName }}</text>
              </view>
            </view>
          </view>
        </view>
      </view>
      <!-- 提现列表 -->
      <view v-else>
        <view
          class="wallet-list ss-flex border-bottom"
          v-for="item in state.pagination.list"
          :key="item.id"
        >
          <view class="list-content">
            <view class="title-box ss-flex ss-row-between ss-m-b-20">
              <text class="title ss-line-1">{{ item.typeName }}</text>
              <view class="money">
                <text class="minus">{{ fen2yuan(item.price) }}</text>
              </view>
            </view>
            <view class="ss-flex ss-row-between ss-col-center">
              <text class="time">
                {{ sheep.$helper.timeFormat(item.createTime, 'yyyy-mm-dd hh:MM:ss') }}
              </text>
              <button
                v-if="item.status === 10 && item.type === 5 && item.payTransferId > 0"
                class="ss-reset-button confirm-btn ss-m-l-20"
                @tap="onRequestMerchantTransfer(item)"
              >
                {{ t('确认收款') }}
              </button>
              <text v-else class="status" :class="'status-' + item.status">{{
                item.statusName
              }}</text>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- <u-gap></u-gap> -->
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
  import { showThemedModal } from '@/sheep/helper/themed-modal.mjs';
  import { t } from '@/sheep/i18n';
  import { computed, reactive } from 'vue';
  import { onLoad, onReachBottom } from '@dcloudio/uni-app';
  import sheep from '@/sheep';
  import dayjs from 'dayjs';
  import { concat } from '@/sheep/helper/lodash';
  import BrokerageApi from '@/sheep/api/trade/brokerage';
  import { fen2yuan } from '@/sheep/hooks/useGoods';
  import { resetPagination } from '@/sheep/helper/utils';
  import PayTransferApi from '@/sheep/api/pay/transfer';


  const state = reactive({
    showMoney: false,
    summary: {}, // 分销信息

    today: '',
    date: [],
    currentTab: 0,
    pagination: {
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 8,
    },
    loadStatus: '',

    price: undefined,
    showModal: false,
  });

  const tabMaps = [
    {
      get name() { return t('分佣'); },
      value: '1',
    },
    {
      get name() { return t('提现'); },
      value: '2',
    },
  ];

  const dateFilterText = computed(() => {
    if (state.date[0] === state.date[1]) {
      return state.date[0];
    } else {
      return state.date.join('~');
    }
  });

  async function getLogList() {
    state.loadStatus = 'loading';
    let { code, data } = await (state.currentTab === 0
      ? BrokerageApi.getBrokerageRecordPage({
          pageSize: state.pagination.pageSize,
          pageNo: state.pagination.pageNo,
          'createTime[0]': state.date[0] + ' 00:00:00',
          'createTime[1]': state.date[1] + ' 23:59:59',
        })
      : BrokerageApi.getBrokerageWithdrawPage({
          pageSize: state.pagination.pageSize,
          pageNo: state.pagination.pageNo,
          'createTime[0]': state.date[0] + ' 00:00:00',
          'createTime[1]': state.date[1] + ' 23:59:59',
        }));
    if (code !== 0) {
      return;
    }
    state.pagination.list = concat(state.pagination.list, data.list);
    state.pagination.total = data.total;
    state.loadStatus = state.pagination.list.length < state.pagination.total ? 'more' : 'noMore';
  }

  function onChangeTab(e) {
    resetPagination(state.pagination);
    state.currentTab = e.index;
    getLogList();
  }

  function onChangeTime(e) {
    state.date[0] = e[0];
    state.date[1] = e[e.length - 1];
    resetPagination(state.pagination);
    getLogList();
  }

  // 确认操作（转账到余额）
  async function onConfirm() {
    if (state.price <= 0) {
      sheep.$helper.toast(t('请输入正确的金额'));
      return;
    }
    showThemedModal({
      title: t('提示'),
      content: t('确认把您的佣金转入到余额钱包中？'),
      success: async function (res) {
        if (!res.confirm) {
          return;
        }
        const { code } = await BrokerageApi.createBrokerageWithdraw({
          type: 1, // 钱包
          price: state.price * 100,
        });
        if (code === 0) {
          state.showModal = false;
          await getAgentInfo();
          onChangeTab({
            index: 1,
          });
        }
      },
    });
  }

  async function getAgentInfo() {
    const { code, data } = await BrokerageApi.getBrokerageUserSummary();
    if (code !== 0) {
      return;
    }
    state.summary = data;
  }

  // 微信场景下：用户确认收款
  // 可见 https://pay.weixin.qq.com/doc/v3/merchant/4012716430 文档
  async function onRequestMerchantTransfer(item) {
    const requestMerchantTransfer = sheep.$platform.useProvider()
      ? sheep.$platform.useProvider().requestMerchantTransfer
      : undefined;
    if (!requestMerchantTransfer) {
      sheep.$helper.toast(t('仅微信平台支持该功能'));
      return;
    }
    // 获取提现详情
    const { code, data } = await BrokerageApi.getBrokerageWithdraw(item.id);
    if (code !== 0) {
      return;
    }
    if (data.status === 11) {
      sheep.$helper.toast(t('该提现单已确认收款'));
      item.status = 11;
      return;
    }
    if (!data.transferChannelMchId || !data.transferChannelPackageInfo) {
      sheep.$helper.toast(t('提现信息异常，请稍后再试'));
      return;
    }
    // 调用微信确认收款
    const payTransferId = data.payTransferId;
    await requestMerchantTransfer(
      data.transferChannelMchId,
      data.transferChannelPackageInfo,
      async (res) => {
        if (res.result !== 'success') {
          sheep.$helper.toast(res.errMsg);
          return;
        }
        // 同步转账单状态
        try {
          const syncTransferResult = await PayTransferApi.syncTransfer(payTransferId);
          console.log('syncTransferResult 结果', syncTransferResult);
        } catch (e) {
          console.error('syncTransferResult 异常', e);
        }
        // 查询提现单最新状态
        const { data } = await BrokerageApi.getBrokerageWithdraw(item.id);
        if (data && data.status !== 11) {
          sheep.$helper.toast(t('确认收款成功，但数据存在延迟，请以实际【微信支付】到账为准'));
          return;
        }
        sheep.$helper.toast(t('确认收款成功'));
        // 更新到列表中
        item.status = 11;
      },
    );
  }

  onLoad(async (options) => {
    state.today = dayjs().format('YYYY-MM-DD');
    state.date = [state.today, state.today];
    if (options.type === '2') {
      // 切换到"提现" tab 下
      state.currentTab = 1;
    }
    getLogList();
    getAgentInfo();
  });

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

      .withdraw-btn, .balance-btn {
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

  .loading-money {
    margin-top: 24rpx;
    .loading-money-title {
      font-size: 26rpx;
      color: var(--ui-TC-1);
      margin-bottom: 8rpx;
    }
    .loading-money-num {
      font-size: 30rpx;
      font-weight: 500;
      color: var(--ui-TC);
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
    background-color: #ffff;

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
        color: var(--ui-TC, $dark-3);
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
        color: var(--ui-TC, $dark-3);
      }
    }

    .confirm-btn {
      font-size: 22rpx;
      color: var(--ui-BG-Main);
      background: rgba(var(--ui-BG-Main-rgb), 0.1);
      padding: 4rpx 16rpx;
      margin: 0;
      line-height: 1.4;
      border-radius: 20rpx;
      border: 1px solid var(--ui-BG-Main);
    }
  }

  .model-title {
    font-size: 36rpx;
    font-weight: bold;
    color: var(--ui-TC, #333333);
  }

  .model-subtitle {
    font-size: 26rpx;
    color: #c2c7cf;
  }

  .model-btn {
    width: 100%;
    height: 80rpx;
    border-radius: 40rpx;
    font-size: 28rpx;
    font-weight: 500;
    color: #ffffff;
    line-height: normal;
  }

  .input-box {
    height: 100rpx;

    .unit {
      font-size: 48rpx;
      color: var(--ui-TC, #333);
      font-weight: 500;
      line-height: normal;
    }

    .uni-easyinput__placeholder-class {
      font-size: 30rpx;
      height: 40rpx;
      line-height: normal;
    }
  }

  .status {
    font-size: 22rpx;
    &.status-0 {
      color: #ff9900;
    }
    &.status-1 {
      color: #19be6b;
    }
    &.status-2 {
      color: #fa3534;
    }
  }
</style>

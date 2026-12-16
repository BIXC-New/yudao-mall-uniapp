<!-- 支付结果页面 -->
<template>
  <s-layout :bgStyle="{ color: '#FFF' }" :title="t('支付结果')">
    <view class="pay-result-box ss-flex-col ss-row-center ss-col-center">
      <view class="pay-waiting ss-m-b-30" v-if="checking && result === 'waiting'" />
      <image
        class="pay-img ss-m-b-30"
        v-if="result === 'success'"
        :src="sheep.$url.static('/static/img/shop/order/order_pay_success.gif')"
      />
      <image
        class="pay-img ss-m-b-30"
        v-if="result === 'closed'"
        :src="sheep.$url.static('/static/img/shop/order/order_paty_fail.gif')"
      />
      <view class="tip-text ss-m-b-30">{{ resultText }}</view>
      <view v-if="result === 'waiting' && state.hint" class="ss-m-b-30">{{ t(state.hint) }}</view>
      <view v-if="tradeUpdating" class="ss-m-b-30">{{ t('订单状态更新中，请勿重复支付') }}</view>
      <view class="pay-total-num ss-flex" v-if="result === 'success'">
        <view>￥{{ fen2yuan(state.orderInfo.price) }}</view>
      </view>

      <view class="btn-box ss-flex ss-row-center ss-m-t-50">
        <button class="back-btn ss-reset-button" @tap="sheep.$router.go('/pages/index/index')">
          {{ t('返回首页') }}
        </button>
        <button
          v-if="state.id && (!confirmed || tradeUpdating)"
          class="check-btn ss-reset-button"
          :disabled="checking"
          @tap="beginQuery(true)"
        >
          {{ t('刷新结果') }}
        </button>
        <button class="check-btn ss-reset-button" @tap="onOrder">
          {{ state.orderType === 'recharge' ? t('充值记录') : t('查看订单') }}
        </button>
        <button
          class="check-btn ss-reset-button"
          v-if="result === 'success' && !tradeUpdating && state.tradeOrder?.type === 3"
          @tap="sheep.$router.redirect('/pages/activity/groupon/order')"
        >
          {{ t('我的拼团') }}
        </button>
      </view>

      <!-- #ifdef MP -->
      <view
        class="subscribe-box ss-flex ss-m-t-44"
        v-if="result === 'success' && showSubscribeBtn && state.orderType === 'goods'"
      >
        <image class="subscribe-img" :src="sheep.$url.static('/static/img/shop/order/cargo.png')" />
        <view class="subscribe-title ss-m-r-48 ss-m-l-16">{{ t('获取实时发货信息与订单状态') }}</view>
        <view class="subscribe-start" @tap="subscribeMessage">{{ t('立即订阅') }}</view>
      </view>
      <!-- #endif -->
    </view>
  </s-layout>
</template>

<script setup>
  import { storefront } from '@/sheep/helper/storefront';
  import { t } from '@/sheep/i18n';
  import { onHide, onLoad, onShow, onUnload } from '@dcloudio/uni-app';
  import { computed, reactive, ref } from 'vue';
  import sheep from '@/sheep';
  import PayOrderApi from '@/sheep/api/pay/order';
  import { fen2yuan } from '@/sheep/hooks/useGoods';
  import { getPaymentResult } from '@/sheep/helper/paymentResult.mjs';
  import OrderApi from '@/sheep/api/trade/order';
  import { WxaSubscribeTemplate } from '@/sheep/helper/const';

  const POLL_INTERVAL = 2000;
  const MAX_ATTEMPTS = 5;
  const CHANNEL_SYNC_INTERVAL = 4000;
  const state = reactive({
    id: '',
    orderType: 'goods',
    hint: '',
    orderInfo: null,
    tradeOrder: null,
  });
  const result = ref('waiting');
  const checking = ref(false);
  const confirmed = computed(() =>
    ['success', 'closed', 'partialRefund', 'refunded', 'refund'].includes(result.value),
  );
  const tradeUpdating = computed(
    () =>
      result.value === 'success' &&
      state.orderType === 'goods' &&
      state.tradeOrder?.payStatus !== true,
  );
  const resultText = computed(
    () =>
      ({
        waiting: t('支付结果确认中'),
        success: t('支付成功'),
        closed: t('支付已关闭'),
        partialRefund: t('已部分退款'),
        refunded: t('已退款'),
        refund: t('退款金额待确认，请查看订单或退款记录'),
        unavailable: t('暂无法确认支付结果，请刷新或查看订单'),
        missing: t('暂无法查看支付单'),
      }[result.value]),
  );

  let visible = false;
  let round = 0;
  let attempts = 0;
  let timer;
  let lastChannelSync = -Infinity;
  let syncRequested = false;

  function beginQuery(sync) {
    clearTimeout(timer);
    round++;
    attempts = 0;
    syncRequested = sync;
    if (!checking.value) queryResult(round);
  }

  async function queryResult(currentRound) {
    if (!visible || !state.id) return;
    checking.value = true;
    attempts++;
    const sync =
      syncRequested && !confirmed.value && Date.now() - lastChannelSync >= CHANNEL_SYNC_INTERVAL;
    syncRequested = false;
    if (sync) lastChannelSync = Date.now();
    try {
      const response = await PayOrderApi.getOrder(state.id, sync, undefined, true);
      if (!visible || currentRound !== round) return;
      const nextResult = getPaymentResult(response);
      if (!confirmed.value || !['missing', 'unavailable', 'waiting'].includes(nextResult)) {
        result.value = nextResult;
        if (response?.code === 0 && response.data) state.orderInfo = response.data;
      }
      if (
        result.value === 'success' &&
        state.orderType === 'goods' &&
        state.orderInfo?.merchantOrderId
      ) {
        if (state.tradeOrder?.payStatus !== true) {
          const trade = await OrderApi.getOrderDetail(
            state.orderInfo.merchantOrderId,
            'local',
            true,
          );
          if (!visible || currentRound !== round) return;
          if (trade?.code === 0 && trade.data) state.tradeOrder = trade.data;
        }
        // #ifdef MP
        offerSubscription();
        // #endif
      }
    } catch {
      if (visible && currentRound === round && !confirmed.value) result.value = 'unavailable';
    } finally {
      checking.value = false;
      if (visible && currentRound !== round) {
        queryResult(round);
      } else if (
        visible &&
        attempts < MAX_ATTEMPTS &&
        ['waiting', 'unavailable'].includes(result.value)
      ) {
        timer = setTimeout(() => queryResult(currentRound), POLL_INTERVAL);
      }
    }
  }

  function onOrder() {
    if (state.orderType === 'recharge') {
      sheep.$router.redirect('/pages/pay/recharge-log');
    } else if (state.orderInfo?.merchantOrderId) {
      sheep.$router.redirect('/pages/order/detail', {
        id: state.orderInfo.merchantOrderId,
        ...(!confirmed.value && { checkPayment: '1' }),
      });
    } else {
      sheep.$router.redirect('/pages/order/list');
    }
  }

  // #ifdef MP
  const showSubscribeBtn = ref(false);
  const SUBSCRIBE_BTN_STATUS_STORAGE_KEY = 'subscribe_btn_status';
  let subscriptionOffered = false;
  function subscribeMessage() {
    if (!visible || state.orderType !== 'goods' || result.value !== 'success') return;
    const event = [WxaSubscribeTemplate.TRADE_ORDER_DELIVERY];
    if (state.tradeOrder?.type === 3) {
      event.push(WxaSubscribeTemplate.PROMOTION_COMBINATION_SUCCESS);
    }
    sheep.$platform.useProvider('wechat').subscribeMessage(event, () => {
      uni.setStorageSync(SUBSCRIBE_BTN_STATUS_STORAGE_KEY, '已订阅');
      showSubscribeBtn.value = false;
    });
  }

  function offerSubscription() {
    // Legacy subscription templates are not bound to a registered mini-program.
    if (storefront.value || subscriptionOffered || !state.tradeOrder?.payStatus) return;
    subscriptionOffered = true;
    if (!uni.getStorageSync(SUBSCRIBE_BTN_STATUS_STORAGE_KEY)) {
      showSubscribeBtn.value = true;
      return;
    }
    uni.showModal({
      title: t('支付结果'),
      showCancel: false,
      content: t('支付成功'),
      success: ({ confirm }) => {
        if (confirm) subscribeMessage();
      },
    });
  }
  // #endif

  onLoad((options) => {
    state.id = options.id || '';
    state.orderType = options.orderType === 'recharge' ? 'recharge' : 'goods';
    if (options.payState === 'cancel') state.hint = '本次支付操作已取消';
    if (options.payState === 'fail') state.hint = '支付操作暂未完成，以查单结果为准';
    if (!state.id) result.value = 'missing';
  });

  onShow(() => {
    visible = true;
    beginQuery(true);
  });

  function stopQuery() {
    visible = false;
    round++;
    clearTimeout(timer);
  }

  onHide(stopQuery);
  onUnload(stopQuery);
</script>

<style lang="scss" scoped>
  @keyframes rotation {
    0% {
      transform: rotate(0deg);
    }

    100% {
      transform: rotate(360deg);
    }
  }

  .score-img {
    width: 36rpx;
    height: 36rpx;
    margin: 0 4rpx;
  }

  .pay-result-box {
    padding: 60rpx 28rpx;
    box-sizing: border-box;
    text-align: center;
    word-break: normal;
    overflow-wrap: anywhere;

    .pay-waiting {
      margin-top: 20rpx;
      width: 60rpx;
      height: 60rpx;
      border: 10rpx solid rgb(233, 231, 231);
      border-bottom-color: rgb(204, 204, 204);
      border-radius: 50%;
      display: inline-block;
      // -webkit-animation: rotation 1s linear infinite;
      animation: rotation 1s linear infinite;
    }

    .pay-img {
      width: 130rpx;
      height: 130rpx;
    }

    .tip-text {
      font-size: 30rpx;
      font-weight: bold;
      color: var(--ui-TC, #333333);
    }

    .pay-total-num {
      font-size: 36rpx;
      font-weight: 500;
      color: var(--ui-TC, #333333);
      font-family: OPPOSANS;
    }

    .btn-box {
      width: 100%;

      flex-wrap: wrap;
      gap: 16rpx;

      .ss-reset-button {
        flex: 1 1 200rpx;
        min-height: 44px;
        padding: 10rpx 16rpx;
        white-space: normal;
        line-height: 1.35;
      }
      .back-btn {
        font-size: 28rpx;
        border: 2rpx solid var(--ui-Border, #dfdfdf);
        border-radius: 35rpx;
        font-weight: 400;
        color: var(--ui-TC, #595959);
      }

      .check-btn {
        font-size: 28rpx;
        border: 2rpx solid var(--ui-Border, #dfdfdf);
        border-radius: 35rpx;
        font-weight: 400;
        color: var(--ui-TC, #595959);
        background: var(--ui-BG-2);
      }
    }

    .subscribe-box {
      .subscribe-img {
        width: 44rpx;
        height: 44rpx;
      }

      .subscribe-title {
        font-weight: 500;
        font-size: 32rpx;
        line-height: 36rpx;
        color: var(--ui-TC, #434343);
      }

      .subscribe-start {
        color: var(--ui-BG-Main);
        font-weight: 700;
        font-size: 32rpx;
        line-height: 36rpx;
      }
    }
  }
</style>

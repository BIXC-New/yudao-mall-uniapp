<!-- 收银台 -->
<template>
  <s-layout :title="t('收银台')">
    <view class="bg-white ss-modal-box ss-flex-col">
      <!-- 订单信息 -->
      <view class="modal-header ss-flex-col ss-col-center ss-row-center">
        <view class="money-box ss-m-b-20">
          <text class="money-text">{{ fen2yuan(state.orderInfo.price) }}</text>
        </view>
        <view class="time-text">
          <text>{{ payDescText }}</text>
        </view>
      </view>

      <!-- 支付方式 -->
      <view class="modal-content ss-flex-1">
        <view class="pay-title ss-p-l-30 ss-m-y-30">{{ t('选择支付方式') }}</view>
        <view v-if="(storefront || registeredStorefront) && state.payStatus === 1 && !state.loadingMethods && !state.payMethods.length" class="ss-p-30">{{ t(registeredStorefront ? '暂无可用支付方式，订单已保留' : '网页暂无可用支付方式，订单已保留') }}</view>
        <radio-group @change="onTapPay">
          <label class="pay-type-item" v-for="item in state.payMethods" :key="item.title">
            <view
              class="pay-item ss-flex ss-col-center ss-row-between ss-p-x-30 border-bottom"
              :class="{ 'disabled-pay-item': item.disabled }"
            >
              <view class="ss-flex ss-col-center">
                <image
                  class="pay-icon"
                  v-if="item.disabled"
                  :src="sheep.$url.static('/static/img/shop/pay/cod_disabled.png')"
                  mode="aspectFit"
                />
                <image
                  class="pay-icon"
                  v-else
                  :src="sheep.$url.static(item.icon)"
                  mode="aspectFit"
                />
                <text class="pay-title">{{ item.title }}</text>
              </view>
              <view class="check-box ss-flex ss-col-center ss-p-l-10">
                <view class="userInfo-money ss-m-r-10" v-if="item.value === 'wallet'">
                  {{ t('余额:') }} {{ fen2yuan(userWallet.balance) }}{{ t('元') }}
                </view>
                <radio
                  :value="item.value"
                  color="var(--ui-BG-Main)"
                  style="transform: scale(0.8)"
                  :disabled="item.disabled"
                  :checked="state.payment === item.value"
                />
              </view>
            </view>
          </label>
        </radio-group>
      </view>

      <!-- 工具 -->
      <view class="modal-footer ss-flex ss-row-center ss-col-center ss-m-t-80 ss-m-b-40">
        <button v-if="state.payStatus === 0" class="ss-reset-button past-due-btn">
          {{ t('检测支付环境中') }}
        </button>
        <button v-else-if="state.payStatus === -1" class="ss-reset-button past-due-btn" disabled>
          {{ state.orderInfo.status === 30 ? t('支付已关闭') : t('支付已过期') }}
        </button>
        <button
          v-else
          class="ss-reset-button save-btn"
          @tap="onPay"
           :disabled="state.payStatus !== 1 || state.paying || ((storefront || registeredStorefront) && !state.payMethods.length)"
          :class="{ 'disabled-btn': state.payStatus !== 1 || state.paying }"
        >
          {{ t('立即支付') }}
        </button>
      </view>
    </view>
  </s-layout>
</template>
<script setup>
  import { showThemedModal } from '@/sheep/helper/themed-modal.mjs';
  import { storefront as registeredStorefront } from '@/sheep/helper/storefront';
  import { t } from '@/sheep/i18n';
  import { computed, reactive } from 'vue';
  import { onLoad, onUnload } from '@dcloudio/uni-app';
  import sheep from '@/sheep';
  import { fen2yuan, useDurationTime } from '@/sheep/hooks/useGoods';
  import { prepareStorefront } from '@/sheep/request';
  import { storefrontPaymentChannels } from '@/sheep/helper/storefront-contract.mjs';
  import OrderApi from '@/sheep/api/trade/order';
  import PayOrderApi from '@/sheep/api/pay/order';
  import PayChannelApi from '@/sheep/api/pay/channel';
  import { getPayMethods, goPayResult } from '@/sheep/platform/pay';
  import { isWebStorefront, onWebLocaleRefresh } from '@/sheep/helper/use-web-storefront';
  const storefront = isWebStorefront();

  const userWallet = computed(() => sheep.$store('user').userWallet);

  // 检测支付环境
  const state = reactive({
    orderType: 'goods', // 订单类型; goods - 商品订单, recharge - 充值订单
    orderInfo: {}, // 支付单信息
    payStatus: 0, // 0=检测支付环境, -2=未查询到支付单信息， -1=支付已过期， 1=待支付，2=订单已支付
    payMethods: [], // 可选的支付方式
    payment: '', // 选中的支付方式
    paying: false,
    loadingMethods: false,
  });

  let methodsRequest = 0;

  async function onPay() {
    if (state.payStatus !== 1 || state.paying || ((storefront || registeredStorefront) && !state.payMethods.length)) return;
    if (!state.payment) {
      sheep.$helper.toast(t('请选择支付方式'));
      return;
    }
    if (useDurationTime(state.orderInfo.expireTime).ms <= 0) {
      state.payStatus = -1;
      return;
    }

    const payment = state.payment;
    const methodRevision = methodsRequest;
    state.paying = true;
    try {
      if (payment === 'wallet') {
        const confirmed = await new Promise((resolve) => {
          showThemedModal({
            title: t('提示'),
            content: t('确定要支付吗?'),
            success: ({ confirm }) => resolve(confirm),
            fail: () => resolve(false),
          });
        });
        if (!confirmed) return;
      }
      if (registeredStorefront.value &&
          (methodRevision !== methodsRequest || state.payStatus !== 1 ||
           useDurationTime(state.orderInfo.expireTime).ms <= 0 ||
           !state.payMethods.some((item) => !item.disabled && item.value === payment))) return;
      await sheep.$platform.pay(payment, state.orderType, state.orderInfo.id).completion;
    } finally {
      state.paying = false;
    }
  }

  // 支付文案提示
  const payDescText = computed(() => {
    if (state.payStatus === 2) {
      return t('正在查看支付结果');
    }
    if (state.payStatus === 1) {
      const time = useDurationTime(state.orderInfo.expireTime);
      if (time.ms <= 0) {
        state.payStatus = -1;
        return '';
      }
      return t('剩余支付时间 {time}', { time: `${time.h}:${time.m}:${time.s}` });
    }
    if (state.payStatus === -2) {
      return t('未查询到支付单信息');
    }
    return '';
  });

  // 状态转换：payOrder.status => payStatus
  function checkPayStatus() {
    if ([10, 20, 30].includes(state.orderInfo.status)) {
      state.payStatus = 2;
      goPayResult(state.orderInfo.id, state.orderType);
      return;
    }
    state.payStatus = state.orderInfo.status === 0 ? 1 : -2;
  }

  // 切换支付方式
  function onTapPay(e) {
    const value = e.detail.value;
    if (state.payMethods.some((item) => !item.disabled && item.value === value)) state.payment = value;
  }

  // 设置支付订单信息
  async function setOrder(id) {
    // 获得支付订单信息
    const response = id ? await PayOrderApi.getOrder(id, true).catch(() => null) : null;
    if (response?.code !== 0 || !response.data) {
      state.payStatus = -2;
      return;
    }
    state.orderInfo = response.data;
    // 设置支付状态
    checkPayStatus();
    // 获得支付方式
    if (state.payStatus === 1) await setPayMethods();
  }

  // 获得支付方式
  async function setPayMethods() {
    const revision = ++methodsRequest;
    state.loadingMethods = true;
    const id = state.orderInfo.id;
    // Resolve the app before choosing an endpoint, including direct cashier links.
    await prepareStorefront();
    if (revision !== methodsRequest) return;
    const scoped = !!registeredStorefront.value;
    if (scoped) {
      state.payMethods = [];
      state.payment = '';
    }
    const response = await (
      scoped
        ? OrderApi.getStorefrontPaymentChannels(id)
        : PayChannelApi.getEnableChannelCodeList(state.orderInfo.appId)
    ).catch(() => null);
    if (revision !== methodsRequest) return;
    state.loadingMethods = false;
    if (state.payStatus !== 1 || state.orderInfo.id !== id) return;
    if (!scoped && response?.code !== 0) return;
    const channels = scoped
      ? storefrontPaymentChannels(response, state.orderType)
      : (Array.isArray(response.data) ? response.data : []);
    state.payMethods = getPayMethods(channels);
    state.payment = state.payMethods.some((item) => !item.disabled && item.value === state.payment)
      ? state.payment
      : (state.payMethods.find((item) => item.value && !item.disabled)?.value || '');
  }

  onWebLocaleRefresh(() => state.payStatus === 1 && setPayMethods());

  onUnload(() => { methodsRequest++; });

  onLoad((options) => {
    if (
      sheep.$platform.name === 'WechatOfficialAccount' &&
      sheep.$platform.os === 'ios' &&
      !sheep.$platform.landingPage.includes('pages/pay/index')
    ) {
      location.reload();
      return;
    }
    // 获得支付订单信息
    let id = options.id;
    if (options.orderType) {
      state.orderType = options.orderType;
    }
    setOrder(id);
    // 刷新钱包的缓存
    sheep.$store('user').getWallet();
  });
</script>

<style lang="scss" scoped>
  .pay-icon {
    width: 36rpx;
    height: 36rpx;
    margin-right: 26rpx;
  }

  .ss-modal-box {
    // max-height: 1000rpx;

    .modal-header {
      position: relative;
      padding: 60rpx 20rpx 40rpx;

      .money-text {
        color: $red;
        font-size: 46rpx;
        font-weight: bold;
        font-family: OPPOSANS;

        &::before {
          content: '￥';
          font-size: 30rpx;
        }
      }

      .time-text {
        font-size: 26rpx;
        color: var(--ui-TC-2, $gray-b);
      }

      .close-icon {
        position: absolute;
        top: 10rpx;
        right: 20rpx;
        font-size: 46rpx;
        opacity: 0.2;
      }
    }

    .modal-content {
      overflow-y: auto;

      .pay-title {
        font-size: 26rpx;
        font-weight: 500;
        color: var(--ui-TC, #333333);
      }

      .pay-tip {
        font-size: 26rpx;
        color: var(--ui-TC-2, #bbbbbb);
      }

      .pay-item {
        height: 86rpx;
      }
      .disabled-pay-item {
        .pay-title {
          color: var(--ui-TC-2, #999999);
        }
      }

      .userInfo-money {
        font-size: 26rpx;
        color: var(--ui-TC-2, #bbbbbb);
        line-height: normal;
      }
    }

    .save-btn {
      width: 710rpx;
      height: 80rpx;
      border-radius: 40rpx;
      background: linear-gradient(90deg, var(--ui-BG-Main), var(--ui-BG-Main-gradient));
      color: var(--ui-BG-Main-TC, $white);
    }
    .disabled-btn {
      background: var(--ui-BG-2, #e5e5e5);
      color: var(--ui-TC-2, #999999);
    }

    .past-due-btn {
      width: 710rpx;
      height: 80rpx;
      border-radius: 40rpx;
      background-color: #999;
      color: #fff;
    }
  }
</style>

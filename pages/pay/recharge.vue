<!-- 充值界面 -->
<template>
  <s-layout
    v-if="state.ready && !storefront && !storefrontFailed"
    :title="t('充值')"
    class="withdraw-wrap"
  >
    <view class="wallet-num-box ss-flex ss-col-center ss-row-between">
      <view class="">
        <view class="num-title">{{ t('当前余额（元）') }}</view>
        <view class="wallet-num">{{ fen2yuan(userWallet.balance) }}</view>
      </view>
      <button class="ss-reset-button log-btn" @tap="sheep.$router.go('/pages/pay/recharge-log')">
        {{ t('充值记录') }}
      </button>
    </view>
    <view class="recharge-box">
      <view class="recharge-card-box">
        <view class="input-label ss-m-b-50">{{ t('充值金额') }}</view>
        <view class="input-box ss-flex border-bottom ss-p-b-20">
          <view class="unit">￥</view>
          <uni-easyinput
            v-model="state.recharge_money"
            @input="onManualInput"
            type="digit"
            :placeholder="t('请输入充值金额')"
            :inputBorder="false"
          />
        </view>
        <view class="face-value-box ss-flex ss-flex-wrap ss-m-y-40">
          <button
            class="ss-reset-button face-value-btn"
            v-for="item in state.packageList"
            :key="item.id"
            :class="[{ 'btn-active': state.selectedPackageId === item.id }]"
            @tap="onCard(item)"
          >
            <text class="face-value-title"
              >{{ fen2yuan(item.payPrice) }}<text class="face-value-unit">{{ t('元') }}</text></text
            >
            <view v-if="item.bonusPrice" class="face-value-tag">
              {{ t('送') }} {{ fen2yuan(item.bonusPrice) }} {{ t('元') }}
            </view>
          </button>
        </view>
        <button
          class="ss-reset-button save-btn ui-BG-Main-Gradient ss-m-t-60 ui-Shadow-Main"
          @tap="onConfirm"
        >
          {{ t('确认充值') }}
        </button>
      </view>
    </view>
  </s-layout>
</template>

<script setup>
  import { prepareStorefront } from '@/sheep/request';
  import { storefront, storefrontFailed } from '@/sheep/helper/storefront';
  import { t } from '@/sheep/i18n';
  import { computed, reactive } from 'vue';
  import sheep from '@/sheep';
  import { onLoad } from '@dcloudio/uni-app';
  import { fen2yuan } from '@/sheep/hooks/useGoods';
  import PayWalletApi from '@/sheep/api/pay/wallet';
  import { WxaSubscribeTemplate } from '@/sheep/helper/const';

  const userWallet = computed(() => sheep.$store('user').userWallet);

  const state = reactive({
    ready: false,
    recharge_money: '', // 输入的充值金额
    packageList: [],
    selectedPackageId: null,
  });

  // 点击卡片，选择充值金额
  function onCard(item) {
    state.selectedPackageId = item.id;
    state.recharge_money = fen2yuan(item.payPrice);
  }

  function onManualInput() {
    state.selectedPackageId = null;
  }

  // 获得钱包充值套餐列表
  async function getRechargeTabs() {
    const { code, data } = await PayWalletApi.getWalletRechargePackageList();
    if (code !== 0) {
      return;
    }
    state.packageList = data;
  }

  // 发起支付
  async function onConfirm() {
    if (!state.ready || storefront.value || storefrontFailed.value) {
      return;
    }
    const amountYuan = String(state.recharge_money ?? '').trim();
    if (state.selectedPackageId == null && !amountYuan) {
      sheep.$helper.toast(t('请输入充值金额'));
      return;
    }
    const payload = state.selectedPackageId == null
      ? { amountYuan }
      : { packageId: state.selectedPackageId };
    const { code, data } = await PayWalletApi.createWalletRecharge(payload);
    if (code !== 0) {
      return;
    }
    // #ifdef MP
    sheep.$platform
      .useProvider('wechat')
      .subscribeMessage(WxaSubscribeTemplate.PAY_WALLET_RECHARGER_SUCCESS);
    // #endif
    sheep.$router.go('/pages/pay/index', {
      id: data.payOrderId,
      orderType: 'recharge',
    });
  }

  onLoad(async () => {
    await prepareStorefront();
    if (storefront.value || storefrontFailed.value) {
      sheep.$router.redirect('/pages/user/wallet/money');
      return;
    }
    state.ready = true;
    getRechargeTabs();
  });
</script>

<style lang="scss" scoped>
  :deep() {
    .uni-input-input {
      font-family: OPPOSANS !important;
    }
  }

  .wallet-num-box {
    padding: 24rpx 30rpx;
    margin: 20rpx 30rpx;
    gap: 12rpx 20rpx;
    flex-wrap: wrap;
    background: var(--ui-BG);
    border: 1px solid var(--ui-Border);
    border-radius: 20rpx;
    color: var(--ui-TC);

    .num-title {
      font-size: 28rpx;
      color: var(--ui-TC-1);
      margin-bottom: 8rpx;
    }

    .wallet-num {
      font-size: 44rpx;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }

    .log-btn {
      min-height: 44px;
      max-width: 100%;
      line-height: 1.35;
      border: 1px solid var(--ui-Border);
      border-radius: 30rpx;
      padding: 8rpx 20rpx;
      font-size: 26rpx;
      white-space: normal;
      overflow-wrap: anywhere;
      font-weight: 500;
      color: var(--shop-accent-text);
    }
  }

  .recharge-box {
    position: relative;
    padding: 0 30rpx;
  }

  .save-btn {
    width: 100%;
    height: 86rpx;
    border-radius: 44rpx;
    font-size: 30rpx;
  }

  .recharge-card-box {
    width: 100%;
    background: var(--ui-BG);
    border-radius: 20rpx;
    padding: 30rpx;
    box-sizing: border-box;

    .input-label {
      font-size: 30rpx;
      font-weight: 500;
      color: var(--ui-TC, #333);
    }

    .unit {
      display: flex;
      align-items: center;
      font-size: 48rpx;
      font-weight: 500;
    }

    .uni-easyinput__placeholder-class {
      font-size: 30rpx;
      height: 60rpx;
      display: flex;
      align-items: center;
    }

    :deep(.uni-easyinput__content-input) {
      font-size: 48rpx;
    }

    .face-value-btn {
      width: calc((100% - 30rpx) / 3);
      box-sizing: border-box;
      height: 144rpx;
      border: 1px solid var(--ui-BG-Main);
      border-radius: 10rpx;
      position: relative;
      z-index: 1;
      margin-bottom: 15rpx;
      margin-right: 15rpx;

      &:nth-of-type(3n) {
        margin-right: 0;
      }

      .face-value-title {
        font-size: 36rpx;
        font-weight: 500;
        color: var(--ui-BG-Main);
        font-family: OPPOSANS;

        .face-value-unit {
          font-size: 24rpx;
          margin-left: 6rpx;
        }
      }

      .face-value-tag {
        position: absolute;
        z-index: 2;
        height: 40rpx;
        line-height: 40rpx;
        background: var(--ui-BG-Main);
        opacity: 0.8;
        border-radius: 10rpx 0 20rpx 0;
        top: 0;
        left: -2rpx;
        padding: 0 16rpx;
        font-size: 22rpx;
        color: var(--ui-BG-Main-TC, $white);
        font-family: OPPOSANS;
      }

      &::before {
        position: absolute;
        content: ' ';
        width: 100%;
        height: 100%;
        background: var(--ui-BG-Main);
        opacity: 0.1;
        z-index: 0;
        left: 0;
        top: 0;
      }
    }

    .btn-active {
      z-index: 1;

      &::before {
        content: '';
        background: var(--ui-BG-Main);
        opacity: 1;
      }

      .face-value-title {
        color: $white;
        position: relative;
        z-index: 1;
        font-family: OPPOSANS;
      }

      .face-value-tag {
        background: $white;
        color: var(--ui-BG-Main);
        font-family: OPPOSANS;
      }
    }
  }
</style>

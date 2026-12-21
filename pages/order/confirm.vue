<template>
  <s-layout :title="t('确认订单')">
    <su-popup
      type="center"
      round="16"
      backgroundColor="var(--ui-BG)"
      :show="['REQUIRED', 'UNDERAGE', 'ERROR'].includes(decision.status)"
      @close="cancelPurchase"
    >
      <view class="purchase-age">
        <view class="age-heading">
          <view class="age-title">{{ t('年龄确认') }}</view>
          <button class="ss-reset-button age-close" :aria-label="t('关闭')" @tap="cancelPurchase"
            >×</button
          >
        </view>
        <view v-if="decision.status === 'ERROR'">{{ t('暂时无法确认年龄，请重试') }}</view>
        <view v-else-if="decision.status === 'UNDERAGE'">{{ t('未达到购买年龄') }}</view>
        <view v-else>{{ t('为了您能更好地使用本程序，我们需要验证您年满18岁') }}</view>
        <button
          v-if="decision.status === 'ERROR'"
          class="ss-reset-button age-confirm"
          :disabled="checking"
          @tap="verify"
          >{{ t('重新检查') }}</button
        >
        <button v-else class="ss-reset-button age-confirm" @tap="maintainAge">
          {{ t(decision.status === 'REQUIRED' ? '验证' : '查看个人资料') }}
        </button>
        <button class="ss-reset-button age-back" @tap="cancelPurchase">{{ t('暂不购买') }}</button>
      </view>
    </su-popup>
    <template v-if="decision.status === 'VERIFIED'">
      <view class="web-checkout-grid">
        <view class="web-checkout-main">
          <!-- 头部地址选择【配送地址】【自提地址】 -->
          <view class="web-address-card">
            <view v-if="storefront" class="web-checkout-heading">{{ t('收货地址') }}</view>
            <AddressSelection v-model="addressState" :disabled="checkoutLocked" />
          </view>
          <view
            v-if="state.quoteError || state.checkoutNotice"
            class="checkout-quote-alert"
            aria-live="polite"
          >
            <text class="checkout-quote-alert__message">
              {{
                localizeServerMessage(
                  state.quoteError || state.checkoutNotice,
                  '操作失败，请稍后再试',
                )
              }}
            </text>
            <button
              v-if="state.quoteError"
              class="ss-reset-button checkout-payment__retry"
              :disabled="state.loading || checkoutLocked"
              @tap="retryQuote"
              >{{ t('重试') }}</button
            >
          </view>
          <view
            v-if="
              addressState.deliveryType === DeliveryTypeEnum.LOCAL.type &&
              !state.loading &&
              !state.quoteError
            "
            class="ss-p-20"
          >
            <text v-if="state.orderInfo.localDeliveryUnavailableReason">
              {{
                localizeServerMessage(
                  state.orderInfo.localDeliveryUnavailableReason,
                  '同城配送暂不可用',
                )
              }}
            </text>
            <text v-else-if="state.orderInfo.localDeliveryEstimatedArrival">
              {{
                t('预计 {time} 送达', {
                  time: formatDate(state.orderInfo.localDeliveryEstimatedArrival, 'MM-DD HH:mm'),
                })
              }}
            </text>
          </view>

          <!-- 商品信息 -->
          <view class="order-card-box ss-m-b-14 web-checkout-table">
            <!-- #ifdef H5 -->
            <view v-if="storefront" class="web-checkout-table__head">
              <text>{{ t('商品') }}</text>
              <text>{{ t('单价') }}</text>
              <text>{{ t('购买数量') }}</text>
            </view>
            <!-- #endif -->
            <s-goods-item
              v-for="item in state.orderInfo.items"
              :key="item.skuId"
              :img="item.picUrl"
              :title="item.spuName"
              :skuText="(item.properties || []).map((property) => property.valueName).join(' ')"
              :price="state.quotePrice ? item.price : undefined"
              :num="item.count"
              marginBottom="10"
            />
            <view class="order-item checkout-note ss-p-x-20 bg-white ss-r-10">
              <text class="item-title checkout-note__label">{{ t('订单备注') }}</text>
              <view class="checkout-note__field">
                <textarea
                  v-model="state.orderPayload.remark"
                  class="checkout-note__input"
                  placeholder-class="checkout-note__placeholder"
                  :maxlength="20"
                  auto-height
                  :aria-label="t('订单备注')"
                  :placeholder="t('选填')"
                />
              </view>
            </view>
          </view>
        </view>
        <view class="web-checkout-summary">
          <view v-if="storefront" class="web-checkout-heading">{{ t('订单概览') }}</view>
          <!-- 价格信息 -->
          <view class="bg-white total-card-box ss-p-20 ss-m-b-14 ss-r-10">
            <view class="total-box-content border-bottom">
              <view class="order-item ss-flex ss-col-center ss-row-between">
                <view class="item-title">{{ t('商品金额') }}</view>
                <view class="ss-flex ss-col-center">
                  <text class="item-value price-emphasis ss-m-r-24">
                    {{ state.quotePrice ? '￥' + fen2yuan(state.quotePrice.totalPrice) : '—' }}
                  </text>
                </view>
              </view>
              <view
                v-if="state.orderPayload.pointActivityId"
                class="order-item ss-flex ss-col-center ss-row-between"
              >
                <view class="item-title">{{ t('兑换积分') }}</view>
                <view class="ss-flex ss-col-center">
                  <image
                    :src="sheep.$url.static('/static/img/shop/goods/score1.svg')"
                    class="score-img"
                  />
                  <text class="item-value ss-m-r-24">
                    {{ state.orderInfo.usePoint }}
                  </text>
                </view>
              </view>
              <view
                class="order-item ss-flex ss-col-center ss-row-between"
                v-if="
                  !state.orderPayload.newcomerActivityId &&
                  (state.orderInfo.type === 0 || state.orderPayload.pointActivityId)
                "
              >
                <view class="item-title">{{ t('积分抵扣') }}</view>
                <view class="ss-flex ss-col-center">
                  {{
                    state.pointStatus || state.orderPayload.pointActivityId
                      ? t('剩余积分')
                      : t('当前积分')
                  }}
                  <image
                    :src="sheep.$url.static('/static/img/shop/goods/score1.svg')"
                    class="score-img"
                  />
                  <text class="item-value ss-m-r-24">
                    {{
                      state.pointStatus || state.orderPayload.pointActivityId
                        ? state.orderInfo.totalPoint - state.orderInfo.usePoint
                        : state.orderInfo.totalPoint || 0
                    }}
                  </text>
                  <checkbox-group
                    @change="changeIntegral"
                    v-if="!state.orderPayload.pointActivityId"
                  >
                    <checkbox
                      class="integral-checkbox"
                      :checked="state.pointStatus"
                      :disabled="
                        checkoutLocked ||
                        !state.orderInfo.totalPoint ||
                        state.orderInfo.totalPoint <= 0
                      "
                      color="var(--shop-accent-text, var(--ui-BG-Main))"
                      style="transform: scale(0.78)"
                    />
                  </checkbox-group>
                </view>
              </view>
              <!-- 只有当前地址报价成功，才展示实际运费（包括零元）。 -->
              <view
                class="order-item ss-flex ss-col-center ss-row-between"
                v-if="deliveryFee !== null"
              >
                <view class="item-title">{{
                  addressState.deliveryType === 3 ? t('配送费') : t('运费')
                }}</view>
                <view class="ss-flex ss-col-center">
                  <text class="item-value price-emphasis ss-m-r-24" v-if="deliveryFee > 0">
                    +￥{{ fen2yuan(deliveryFee) }}
                  </text>
                  <view class="item-value price-emphasis ss-m-r-24" v-else>{{ t('免运费') }}</view>
                </view>
              </view>
              <!-- 门店自提时，需要填写姓名和手机号 -->
              <view
                class="order-item ss-flex ss-col-center ss-row-between"
                v-if="addressState.deliveryType === 2"
              >
                <view class="item-title">{{ t('联系人') }}</view>
                <view class="ss-flex ss-col-center">
                  <uni-easyinput
                    maxlength="20"
                    :placeholder="t('请填写您的联系姓名')"
                    v-model="addressState.receiverName"
                    :inputBorder="false"
                    :clearable="false"
                  />
                </view>
              </view>
              <view
                class="order-item ss-flex ss-col-center ss-row-between"
                v-if="addressState.deliveryType === 2"
              >
                <view class="item-title">{{ t('联系电话') }}</view>
                <view class="ss-flex ss-col-center">
                  <uni-easyinput
                    maxlength="20"
                    :placeholder="t('请填写您的联系电话')"
                    v-model="addressState.receiverMobile"
                    :inputBorder="false"
                    :clearable="false"
                  />
                </view>
              </view>
              <!-- 优惠劵：只有 type = 0 普通订单（非拼团、秒杀、砍价），才可以使用优惠劵 -->
              <view
                class="order-item ss-flex ss-col-center ss-row-between"
                v-if="state.orderInfo.type === 0 && !state.orderPayload.newcomerActivityId"
              >
                <view class="item-title">{{ t('优惠券') }}</view>
                <button
                  class="ss-reset-button checkout-coupon-choice ss-flex ss-col-center"
                  :disabled="checkoutLocked"
                  @tap="state.showCoupon = true"
                >
                  <text
                    class="item-value"
                    :class="{ 'price-emphasis': couponAvailable || state.orderPayload.couponId }"
                  >
                    {{ couponText }}
                  </text>
                  <text class="_icon-forward item-icon" />
                </button>
              </view>
              <view
                v-if="state.orderPayload.newcomerActivityId && state.quotePrice?.couponPrice > 0"
                class="order-item ss-flex ss-col-center ss-row-between"
              >
                <text class="item-title">{{ t('任选优惠券') }}</text>
                <text class="item-value price-emphasis"
                  >-￥{{ fen2yuan(state.quotePrice.couponPrice) }}</text
                >
              </view>
              <view
                v-if="state.quotePrice?.pointPrice > 0"
                class="order-item ss-flex ss-col-center ss-row-between"
              >
                <view class="item-title">{{ t('积分优惠') }}</view>
                <text class="item-value price-emphasis"
                  >-￥{{ fen2yuan(state.quotePrice.pointPrice) }}</text
                >
              </view>
              <view
                class="order-item ss-flex ss-col-center ss-row-between"
                v-if="state.quotePrice?.discountPrice > 0"
              >
                <view class="item-title">{{ t('活动优惠') }}</view>
                <view class="ss-flex ss-col-center" @tap="state.showDiscount = true">
                  <text class="item-value price-emphasis">
                    -￥{{ fen2yuan(state.quotePrice?.discountPrice) }}
                  </text>
                  <text class="_icon-forward item-icon" />
                </view>
              </view>
              <view
                class="order-item ss-flex ss-col-center ss-row-between"
                v-if="state.quotePrice?.vipPrice > 0"
              >
                <view class="item-title">{{ t('会员优惠') }}</view>
                <view class="ss-flex ss-col-center">
                  <text class="item-value price-emphasis">
                    -￥{{ fen2yuan(state.quotePrice?.vipPrice) }}
                  </text>
                </view>
              </view>
            </view>
            <view class="total-box-footer ss-font-28 ss-flex ss-row-right ss-col-center ss-m-r-28">
              <view class="total-num ss-m-r-20">
                {{ t('共') }}{{ state.orderInfo.items.reduce((acc, item) => acc + item.count, 0)
                }}{{ t('件') }}
              </view>
              <view>{{ t('合计：') }}</view>
              <view class="total-num price-emphasis checkout-payable">{{ payableText }}</view>
            </view>
          </view>

          <view
            v-if="
              state.quotePrice?.payPrice > 0 && (state.paymentPolicy?.scoped || state.paymentError)
            "
            class="checkout-payment"
          >
            <view class="checkout-payment__title">{{ t('选择支付方式') }}</view>
            <radio-group v-if="paymentChoice.codes.length" @change="selectPayment">
              <label v-for="code in paymentChoice.codes" :key="code" class="checkout-payment__row">
                <text>{{ t(paymentTitle(code)) }}</text>
                <radio
                  :value="code"
                  :checked="paymentChoice.code === code"
                  :disabled="state.submitting || state.submitted"
                  color="var(--shop-accent-text, var(--ui-BG-Main))"
                />
              </label>
            </radio-group>
            <template v-else>
              <text>{{ t(paymentErrorText) }}</text>
              <button
                class="ss-reset-button checkout-payment__retry"
                :disabled="state.submitting || state.submitted"
                @tap="loadPaymentPolicy"
                >{{ t('重新加载') }}</button
              >
            </template>
          </view>
          <!-- #ifdef H5 -->
          <view v-if="storefront" class="web-checkout-actions">
            <button
              class="ss-reset-button web-submit"
              @tap="onConfirm"
              :disabled="
                state.loading ||
                state.submitting ||
                state.submitted ||
                !quoteReady ||
                !paymentChoice.ready ||
                webNeedsAddress
              "
              >{{ t('提交订单') }}</button
            >
            <view v-if="webNeedsAddress" class="web-checkout-hint">{{ t('请选择收货地址') }}</view>
          </view>
          <!-- #endif -->
        </view>
      </view>

      <!-- 选择优惠券弹框 -->
      <s-coupon-select
        :model-value="state.couponInfo"
        :selected-id="state.orderPayload.couponId"
        :show="state.showCoupon"
        @confirm="onSelectCoupon"
        @close="state.showCoupon = false"
      />

      <!-- 满额折扣弹框 -->
      <s-discount-list
        v-model="state.orderInfo"
        :show="state.showDiscount && !!state.quotePrice"
        @close="state.showDiscount = false"
      />

      <!-- 底部 -->
      <su-fixed
        class="web-checkout-mobile-footer"
        bottom
        :opacity="false"
        bg="bg-white"
        placeholder
        :noFixed="false"
        :index="200"
      >
        <view class="footer-box border-top ss-flex ss-row-between ss-p-x-20 ss-col-center">
          <view class="total-box-footer ss-flex ss-col-center">
            <view class="total-num ss-font-30 price-emphasis checkout-payable">
              {{ payableText }}
            </view>
          </view>
          <button
            class="ss-reset-button ui-BG-Main-Gradient ss-r-40 submit-btn ui-Shadow-Main"
            @tap="onConfirm"
            :disabled="
              state.loading ||
              state.submitting ||
              state.submitted ||
              !quoteReady ||
              !paymentChoice.ready ||
              (storefront && webNeedsAddress)
            "
          >
            {{ t('提交订单') }}
          </button>
        </view>
      </su-fixed>
    </template>
  </s-layout>
</template>

<script setup>
  import { localizeServerMessage, t } from '@/sheep/i18n';
  import { computed, reactive, ref, watch } from 'vue';
  import User from '@/sheep/api/member/user';
  import { checkoutRequests } from '@/sheep/helper/checkout-request.mjs';
  import { validCampaignOrder } from '@/sheep/helper/newcomer-activity.mjs';
  import { parseCheckoutRouteData } from '@/sheep/helper/newcomer-selection.mjs';
  import { quoteBreakdown } from '@/sheep/helper/money.mjs';
  import { getTenantId } from '@/sheep/request';
  import { storefront as registeredStorefront } from '@/sheep/helper/storefront';
  import {
    paymentPolicy,
    paymentTitle,
    checkoutChoice,
  } from '@/sheep/helper/storefront-payment.mjs';
  import { isPaymentDesktop } from '@/sheep/platform/pay';
  import PayWalletApi from '@/sheep/api/pay/wallet';
  import { ageResult } from '@/sheep/helper/age-policy.mjs';
  import { onLoad, onUnload } from '@dcloudio/uni-app';
  import {
    isWebStorefront,
    onPaymentViewportChange,
    onWebLocaleRefresh,
  } from '@/sheep/helper/use-web-storefront';
  import AddressSelection from '@/pages/order/addressSelection.vue';
  import sheep from '@/sheep';
  import OrderApi from '@/sheep/api/trade/order';
  import { fen2yuan } from '@/sheep/hooks/useGoods';
  import { DeliveryTypeEnum } from '@/sheep/helper/const';
  import { formatDate } from '@/sheep/helper/utils';

  const state = reactive({
    orderPayload: {},
    loading: true,
    submitting: false,
    submitted: false,
    quotePrice: null, // 仅当前完整报价的整数分数据
    quoteError: '',
    checkoutNotice: '',
    paymentPolicy: null,
    paymentError: false,
    selectedChannel: '',
    walletBalance: null,
    orderInfo: {
      items: [], // 商品项列表
    },
    showCoupon: false, // 是否展示优惠劵
    couponInfo: [], // 优惠劵列表
    showDiscount: false, // 是否展示营销活动
    // ========== 积分 ==========
    pointStatus: false, //是否使用积分
  });

  const quoteReady = computed(() => !!state.quotePrice);
  const checkoutLocked = computed(() => state.submitting || state.submitted);
  const payableText = computed(() =>
    state.quotePrice ? '￥' + fen2yuan(state.quotePrice.payPrice) : '—',
  );
  const couponAvailable = computed(() => state.couponInfo.filter((coupon) => coupon.match).length);
  const couponText = computed(() => {
    if (state.quotePrice?.couponPrice > 0) {
      return '-￥' + fen2yuan(state.quotePrice.couponPrice);
    }
    if (state.orderPayload.couponId) {
      return t(state.quotePrice ? '优惠券未抵扣' : '优惠券待结算');
    }
    return couponAvailable.value > 0 ? couponAvailable.value + t(' 张可用') : t('暂无可用优惠券');
  });

  const paymentChoice = computed(() =>
    checkoutChoice(
      state.paymentPolicy,
      state.walletBalance,
      state.quotePrice?.payPrice,
      state.selectedChannel,
    ),
  );
  const paymentErrorText = computed(() => {
    if (state.paymentError) {
      return '无法获取支付方式';
    }
    return state.paymentPolicy?.channelCodes.includes('wallet') &&
      Number.isSafeInteger(state.walletBalance) &&
      state.walletBalance < state.quotePrice?.payPrice
      ? '钱包余额不足'
      : '当前没有可用支付方式';
  });
  const PAYMENT_CHANNEL_UNAVAILABLE = 1011000099;
  const PRICE_CHANGED = 1011000049;
  const FREIGHT_UNAVAILABLE = 1011003001;
  let policyRequest = 0;
  // 响应异常不等于未绑定；即使从默认首页进入，也必须由服务端决定支付范围。
  async function loadPaymentPolicy() {
    const revision = ++policyRequest;
    state.paymentError = false;
    const response = await OrderApi.getStorefrontPaymentChannels().catch(() => null);
    if (disposed || revision !== policyRequest) {
      return;
    }
    const policy = paymentPolicy(
      response,
      sheep.$platform.name,
      isPaymentDesktop(),
      !!registeredStorefront.value,
    );
    let balance = null;
    if (policy?.channelCodes.includes('wallet')) {
      const wallet = await PayWalletApi.getPayWallet().catch(() => null);
      if (disposed || revision !== policyRequest) {
        return;
      }
      balance = wallet?.code === 0 ? wallet.data?.balance : null;
    }
    state.walletBalance = balance;
    state.paymentPolicy = policy;
    state.paymentError = !policy;
    if (!policy?.channelCodes.includes(state.selectedChannel)) {
      state.selectedChannel = '';
    }
  }
  function selectPayment(event) {
    const code = event.detail.value;
    if (!state.submitting && !state.submitted && paymentChoice.value.codes.includes(code)) {
      state.selectedChannel = code;
    }
  }
  watch(
    () => paymentChoice.value.codes,
    (codes) => {
      if (quoteReady.value && state.selectedChannel && !codes.includes(state.selectedChannel)) {
        state.selectedChannel = '';
      }
    },
  );

  const addressState = ref({
    addressInfo: {}, // 选择的收货地址
    deliveryType: undefined, // 收货方式：1-快递配送，2-门店自提
    isPickUp: false, // 首发仅支持普通快递
    isLocal: false,
    deliveryOptions: [],
    pickUpInfo: {}, // 选择的自提门店信息
    receiverName: '', // 收件人名称
    receiverMobile: '', // 收件人手机
  });

  const deliveryFee = computed(() => {
    if (!state.quotePrice || !needsDeliveryAddress(addressState.value.deliveryType)) {
      return null;
    }
    return state.quotePrice.deliveryPrice;
  });

  // ========== 积分 ==========
  /**
   * 使用积分抵扣
   */
  const changeIntegral = async () => {
    if (checkoutLocked.value) {
      return;
    }
    state.pointStatus = !state.pointStatus;
    await getOrderInfo();
  };

  // 选择优惠券
  async function onSelectCoupon(couponId) {
    if (checkoutLocked.value) {
      return;
    }
    state.showCoupon = false;
    if (state.orderPayload.couponId === couponId) {
      return;
    }
    state.orderPayload.couponId = couponId;
    await getOrderInfo();
  }

  const decision = ref({ status: 'CHECKING' });
  const checking = ref(false);
  let disposed = false;
  function dispose() {
    disposed = true;
    settlementRequest++;
  }
  onUnload(dispose);
  function maintainAge() {
    if (disposed) {
      return;
    }
    dispose();
    sheep.$router.redirect('/pages/user/info');
  }
  function cancelPurchase() {
    if (disposed) {
      return;
    }
    dispose();
    if (getCurrentPages().length > 1) {
      uni.navigateBack();
    } else {
      uni.reLaunch({ url: '/pages/index/index' });
    }
  }
  async function verify() {
    if (checking.value || disposed) {
      return;
    }
    checking.value = true;
    const token = uni.getStorageSync('token');
    try {
      const result = await User.ageStatus().catch(() => null);
      if (disposed) {
        return;
      }
      decision.value =
        token && token === uni.getStorageSync('token') ? ageResult(result) : { status: 'ERROR' };
      // 超时后只刷新报价，不自动重提订单。
      if (decision.value.status === 'VERIFIED') {
        await Promise.all([initializeQuote(), loadPaymentPolicy()]);
      }
    } finally {
      checking.value = false;
    }
  }
  function expired(code) {
    if (code !== 1004001005 && code !== 1004001006) {
      return false;
    }
    initialized = false;
    state.quotePrice = null;
    decision.value =
      code === 1004001006
        ? { ...decision.value, status: 'UNDERAGE' }
        : { ...decision.value, status: 'REQUIRED' };
    return true;
  }

  // 提交订单
  function onConfirm() {
    if (
      decision.value.status !== 'VERIFIED' ||
      !quoteReady.value ||
      !paymentChoice.value.ready ||
      state.loading ||
      state.submitting ||
      state.submitted
    ) {
      return;
    }
    if (addressState.value.deliveryType !== 2 && !addressState.value.addressInfo.id) {
      sheep.$helper.toast(t('请选择收货地址'));
      return;
    }
    if (addressState.value.deliveryType === 2) {
      if (!addressState.value.pickUpInfo.id) {
        sheep.$helper.toast(t('请选择自提门店地址'));
        return;
      }
      if (addressState.value.receiverName === '' || addressState.value.receiverMobile === '') {
        sheep.$helper.toast(t('请填写联系人或联系人电话'));
        return;
      }
      if (!/^[\u4e00-\u9fa5\w]{2,16}$/.test(addressState.value.receiverName)) {
        sheep.$helper.toast(t('请填写您的真实姓名'));
        return;
      }
      if (!/^1(3|4|5|7|8|9|6)\d{9}$/.test(addressState.value.receiverMobile)) {
        sheep.$helper.toast(t('请填写正确的手机号'));
        return;
      }
    }
    submitOrder();
  }

  // 创建订单&跳转
  async function submitOrder() {
    state.submitting = true;
    state.checkoutNotice = '';
    try {
      await createOrder();
    } finally {
      state.submitting = false;
    }
  }

  async function createOrder() {
    const price = state.quotePrice;
    if (!price) {
      return;
    }
    const payload = {
      items: state.orderPayload.items.map(({ skuId, count, cartId }) => ({ skuId, count, cartId })),
      couponId: state.orderPayload.couponId,
      remark: state.orderPayload.remark,
      deliveryType: addressState.value.deliveryType,
      addressId: addressState.value.addressInfo.id, // 收件地址编号
      pickUpStoreId: addressState.value.pickUpInfo.id, //自提门店编号
      receiverName: addressState.value.receiverName, // 选择门店自提时，该字段为联系人名
      receiverMobile: addressState.value.receiverMobile, // 选择门店自提时，该字段为联系人手机
      pointStatus: state.pointStatus,
      combinationActivityId: state.orderPayload.combinationActivityId,
      combinationHeadId: state.orderPayload.combinationHeadId,
      seckillActivityId: state.orderPayload.seckillActivityId,
      newcomerActivityId: state.orderPayload.newcomerActivityId,
      bargainRecordId: state.orderPayload.bargainRecordId,
      pointActivityId: state.orderPayload.pointActivityId,
    };
    const shopper = sheep.$store('user');
    // 提交前先补齐用户资料；访问令牌轮换不能改变同一次下单的重试标识。
    const memberId = shopper.userInfo?.id || (await shopper.getInfo().catch(() => null))?.id;
    if (disposed || state.quotePrice !== price) {
      return;
    }
    if (!memberId) {
      sheep.$helper.toast(t('请重新登录'));
      return;
    }
    // 不同商城应用独立重试；仅换支付意向不生成第二笔可能重复的订单。
    const key = registeredStorefront.value?.appKey;
    const scope = `${getTenantId()}:${memberId}${key ? ':' + key : ''}`;
    // 期望金额只用于后端比对。结果未知时仍用同一比较金额和支付意向。
    const request = checkoutRequests.claim(scope, payload, memberId, {
      expectedPayPrice: price.payPrice,
      expectedLocalDeliveryFee:
        payload.deliveryType === DeliveryTypeEnum.LOCAL.type ? price.deliveryPrice : undefined,
      paymentChannelCode: paymentChoice.value.code,
    });
    const response = await OrderApi.createOrder(
      { ...payload, ...request.assertions, clientRequestId: request.id },
      { quiet: true },
    ).catch(() => null);
    if (disposed) {
      return;
    }
    const { code, data, msg } = response || {};
    if (expired(code)) {
      return;
    }
    if (code !== 0) {
      if (code === PRICE_CHANGED || code === PAYMENT_CHANNEL_UNAVAILABLE) {
        // 这两种明确拒绝都没有建单；未知响应保留原编号和原比较金额供重试。
        request.complete();
      }
      state.checkoutNotice =
        code === PRICE_CHANGED ? '订单金额已更新，请重新确认后提交' : msg || '操作失败，请稍后再试';
      if (code === PAYMENT_CHANNEL_UNAVAILABLE) {
        await loadPaymentPolicy();
      }
      if (
        code === PRICE_CHANGED ||
        code === FREIGHT_UNAVAILABLE ||
        addressState.value.deliveryType === DeliveryTypeEnum.LOCAL.type
      ) {
        await getOrderInfo();
      }
      return;
    }
    if (!data?.id) {
      state.checkoutNotice = '操作失败，请稍后再试';
      return;
    }
    state.submitted = true;
    request.complete();
    // 更新购物车列表，如果来自购物车
    if (state.orderPayload.items[0].cartId > 0) {
      sheep.$store('cart').getList();
    }

    // 跳转到支付页面
    if (data.payOrderId && data.payOrderId > 0) {
      sheep.$router.redirect('/pages/pay/index', {
        id: data.payOrderId,
      });
    } else {
      sheep.$router.redirect('/pages/order/detail', {
        id: data.id,
      });
    }
  }

  let settlementRequest = 0;
  let updatingAddress = false;
  let initialized = false;

  function needsDeliveryAddress(deliveryType) {
    return [DeliveryTypeEnum.EXPRESS.type, DeliveryTypeEnum.LOCAL.type].includes(deliveryType);
  }

  function retryQuote() {
    if (disposed || state.loading || state.submitting || state.submitted) {
      return;
    }
    return initialized ? getOrderInfo() : initializeQuote();
  }

  // 自动报价不弹全局提示；只有当前请求能更新收货地址、运费或页面内的错误。
  async function getOrderInfo() {
    const request = ++settlementRequest;
    state.loading = true;
    state.quotePrice = null;
    state.quoteError = '';
    const deliveryType = addressState.value.deliveryType;
    const addressId = addressState.value.addressInfo.id;
    try {
      const response = await OrderApi.settlementOrder(
        {
          items: state.orderPayload.items,
          couponId: state.orderPayload.couponId,
          deliveryType,
          addressId,
          pickUpStoreId: addressState.value.pickUpInfo.id,
          receiverName: addressState.value.receiverName,
          receiverMobile: addressState.value.receiverMobile,
          pointStatus: state.pointStatus,
          combinationActivityId: state.orderPayload.combinationActivityId,
          combinationHeadId: state.orderPayload.combinationHeadId,
          seckillActivityId: state.orderPayload.seckillActivityId,
          newcomerActivityId: state.orderPayload.newcomerActivityId,
          bargainRecordId: state.orderPayload.bargainRecordId,
          pointActivityId: state.orderPayload.pointActivityId,
        },
        { quiet: true },
      ).catch(() => null);
      if (disposed || request !== settlementRequest) {
        return;
      }
      const { data, code, msg } = response || {};
      if (expired(code)) {
        return code;
      }
      const price = quoteBreakdown(data?.price);
      if (code !== 0 || !price || !Array.isArray(data.items) || !data.items.length) {
        state.quoteError = msg || '操作失败，请稍后再试';
        return code === 0 ? undefined : code;
      }
      const requiresAddress = needsDeliveryAddress(deliveryType);
      if (requiresAddress && addressId && String(addressId) !== String(data.address?.id)) {
        state.quoteError = '请选择收货地址';
        return;
      }
      state.orderInfo = data;
      state.couponInfo = Array.isArray(data.coupons) ? data.coupons : [];
      if (
        deliveryType &&
        !data.localDeliveryUnavailableReason &&
        (!requiresAddress || data.address?.id)
      ) {
        state.quotePrice = price;
      }
      if (data.address && data.address.id !== addressState.value.addressInfo.id) {
        updatingAddress = true;
        addressState.value.addressInfo = data.address;
        updatingAddress = false;
      }
      return code;
    } finally {
      if (request === settlementRequest) {
        state.loading = false;
      }
    }
  }

  const storefront = isWebStorefront();
  const webNeedsAddress = computed(
    () =>
      needsDeliveryAddress(addressState.value.deliveryType) && !addressState.value.addressInfo?.id,
  );
  onPaymentViewportChange(() => {
    if (initialized && !disposed && !state.submitting && !state.submitted) {
      loadPaymentPolicy();
    }
  });
  onWebLocaleRefresh(() => {
    if (initialized && !disposed && !state.submitting && !state.submitted) {
      return getOrderInfo();
    }
  });

  onLoad(async (options) => {
    let payload;
    try {
      payload = parseCheckoutRouteData(options.data);
    } catch {
      // 无效的结算链接不能转入普通下单流程。
    }
    if (!validCampaignOrder(payload)) {
      sheep.$helper.toast(t('参数不正确，请检查！'));
      state.loading = false;
      return;
    }
    state.orderPayload = payload;
    await verify();
  });

  async function initializeQuote() {
    if ((await getOrderInfo()) !== 0) {
      return;
    }
    const express = DeliveryTypeEnum.EXPRESS;
    const supportsExpress =
      state.orderInfo.items.length > 0 &&
      state.orderInfo.items.every((item) => item.deliveryTypes?.includes(express.type));
    addressState.value.deliveryOptions = supportsExpress ? [express] : [];
    addressState.value.deliveryType = supportsExpress ? express.type : undefined;
    initialized = true;
    if (addressState.value.deliveryType) {
      await getOrderInfo();
    } else {
      sheep.$helper.toast(t('所选商品无法使用普通快递配送'));
    }
  }

  watch(
    [
      () => addressState.value.addressInfo,
      () => addressState.value.pickUpInfo.id,
      () => addressState.value.deliveryType,
    ],
    () => {
      if (initialized && !updatingAddress && !disposed && !state.submitting && !state.submitted) {
        getOrderInfo();
      }
    },
    { flush: 'sync' },
  );
</script>

<style lang="scss" scoped>
  .checkout-coupon-choice {
    flex: 0 1 auto;
    min-height: 44px;
    min-width: 0;
    margin: 0;
    color: var(--ui-TC);
    text-align: end;
    white-space: normal;
    line-height: 1.35;
  }

  .checkout-quote-alert {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
    margin: 12px 0;
    padding: 12px 16px;
    border-radius: 12px;
    background: var(--shop-surface, var(--ui-BG));
    color: var(--shop-accent-text, var(--ui-BG-Main));
  }

  .checkout-quote-alert__message {
    flex: 1 1 220px;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }

  .checkout-note {
    display: flex;
    align-items: center;
    gap: 12px;
    padding-block: 6px;
    min-width: 0;
    .checkout-note__label {
      flex: 0 0 auto;
      max-width: 40%;
      font-size: 15px;
      line-height: 22px;
      overflow-wrap: anywhere;
    }
  }
  .checkout-note__field {
    display: flex;
    flex: 1 1 0;
    align-items: center;
    min-width: 0;
    min-height: 44px;
    padding: 6px 10px;
    box-sizing: border-box;
    border-radius: 8px;
    border: 1px solid var(--ui-Line);
    background: var(--ui-BG-2);
    &:focus-within {
      border-color: var(--shop-accent-text, var(--ui-BG-Main));
    }
  }
  .checkout-note__input {
    width: 100%;
    min-width: 0;
    min-height: 22px;
    padding: 0;
    border: 0;
    color: var(--ui-TC);
    background: transparent;
    font-family: inherit;
    font-size: 15px;
    line-height: 22px;
    word-break: break-word;
    :deep(textarea) {
      box-shadow: none;
      outline: none;
      border: 0;
      font: inherit;
      line-height: inherit;
    }
  }
  :deep(.checkout-note__placeholder) {
    color: var(--ui-TC-2);
    font: inherit;
    line-height: inherit;
  }
  .checkout-payment {
    margin-bottom: 14rpx;
    padding: 20rpx;
    border-radius: var(--lux-radius, 12px);
    background: var(--ui-BG);
    color: var(--ui-TC);
    font-size: 15px;
    overflow-wrap: anywhere;
  }
  .checkout-payment__title {
    margin-bottom: 8px;
    font-weight: 600;
  }
  .checkout-payment__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 44px;
    border-bottom: 1px solid var(--ui-Line);
  }
  .checkout-payment__row:last-child {
    border-bottom: 0;
  }
  .checkout-payment__retry {
    min-height: 44px;
    margin: 0;
    color: var(--shop-accent-text, var(--ui-BG-Main));
  }
  .purchase-age {
    width: calc(100vw - 40px);
    max-width: 420px;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 12px 20px 14px;
    line-height: 1.6;
    background: var(--ui-BG);
    border-radius: var(--lux-radius, 16px);
    color: var(--ui-TC);
    font-size: 15px;
  }
  .age-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .age-close {
    width: 44px;
    height: 44px;
    font-size: 24px;
    color: var(--ui-TC);
  }
  .age-title {
    font-size: 18px;
    font-weight: 600;
  }
  .age-confirm,
  .age-back {
    min-height: 44px;
    border-radius: 10px;
  }
  .age-confirm {
    color: var(--ui-BG-Main-TC);
    background: var(--ui-BG-Main);
  }
  .age-back {
    color: var(--shop-accent-text);
  }

  :deep() {
    .uni-input-wrapper {
      min-width: 0;
    }

    .uni-easyinput__content-input {
      font-size: 28rpx;
      height: 72rpx;
      text-align: right !important;
      padding-right: 0 !important;

      .uni-input-input {
        font-weight: 500;
        color: var(--ui-TC, #303030);
        font-size: 26rpx;
        height: 32rpx;
        margin-top: 4rpx;
      }
    }

    .uni-easyinput__content {
      background-color: var(--ui-Input-BG, var(--ui-BG)) !important;
      display: flex !important;
      align-items: center !important;
      justify-content: right !important;
    }
  }

  :deep(.integral-checkbox .uni-checkbox-input),
  :deep(.integral-checkbox .wx-checkbox-input) {
    border-color: var(--ui-Border, #443d33) !important;
    background-color: var(--ui-BG, #24211e) !important;
    border-radius: 8rpx !important;
  }

  :deep(.integral-checkbox .uni-checkbox-input svg path) {
    fill: var(--shop-accent-text, var(--ui-BG-Main)) !important;
  }

  :deep(.integral-checkbox .wx-checkbox-input::before) {
    color: var(--shop-accent-text, var(--ui-BG-Main)) !important;
  }

  .score-img {
    width: 36rpx;
    height: 36rpx;
    margin: 0 4rpx;
  }

  .order-item {
    min-height: 88rpx;
    gap: 16rpx;
    word-break: normal;
    overflow-wrap: anywhere;
    > .ss-flex {
      min-width: 0;
      flex-wrap: wrap;
      justify-content: flex-end;
    }
    color: var(--ui-TC, #303030);

    .item-title {
      font-size: 28rpx;
      font-weight: 400;
      color: var(--ui-TC, #303030);
    }

    .item-value {
      font-size: 28rpx;
      font-weight: 500;
      font-family: OPPOSANS;
    }

    .text-disabled {
      color: var(--ui-TC-2, #bbbbbb);
    }

    .item-icon {
      color: var(--ui-TC-2, #777777);
    }

    .remark-input {
      text-align: right;
    }

    .item-placeholder {
      color: var(--ui-TC-2, #777777);
      font-size: 26rpx;
      text-align: right;
    }
  }

  .price-emphasis {
    color: var(--shop-price, var(--shop-accent-text, var(--ui-BG-Main))) !important;
  }

  .total-box-footer {
    min-height: 90rpx;
    flex-wrap: wrap;
    color: var(--ui-TC, #303030);

    .total-num {
      color: var(--ui-TC, #303030);
      font-family: OPPOSANS;
    }
  }

  .footer-box {
    min-height: 56px;
    padding-block: 6px;
    box-sizing: border-box;
    flex-wrap: wrap;
    gap: 8rpx;
    .price-emphasis {
      white-space: nowrap;
      font-size: 34rpx;
      font-weight: 600;
    }

    .submit-btn {
      min-width: 240rpx;
      max-width: 100%;
      min-height: 44px;
      padding: 10rpx 24rpx;
      white-space: normal;
      line-height: 1.3;
      font-size: 28rpx;
      font-weight: 500;

      .goto-pay-text {
        line-height: 28rpx;
      }
    }

    .cancel-btn {
      width: 240rpx;
      height: 80rpx;
      font-size: 26rpx;
      background-color: var(--ui-BG-2, #e5e5e5);
      color: var(--ui-TC-2, #777777);
    }
  }

  .title {
    font-size: 36rpx;
    font-weight: bold;
    color: var(--ui-TC, #303030);
  }

  .subtitle {
    font-size: 28rpx;
    color: var(--ui-TC-2, #777777);
  }

  .cicon-checkbox {
    font-size: 36rpx;
    color: var(--ui-BG-Main);
  }

  .cicon-box {
    font-size: 36rpx;
    color: var(--ui-TC-2, #777777);
  }
</style>

<style lang="scss">
  /* #ifdef H5 */

  .web-checkout-actions {
    display: none;
  }
  .web-storefront .web-checkout-heading {
    font-size: 17px;
    font-weight: 700;
    color: var(--ui-TC);
    padding: 12px 15px 8px;
  }
  .web-storefront .web-checkout-hint {
    margin-top: 8px;
    font-size: 13px;
    color: var(--ui-TC-2);
  }
  @media (min-width: 920px) {
    .web-storefront .web-checkout-mobile-footer {
      display: none;
    }
    .web-storefront .web-checkout-grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(280px, 385px);
      gap: 28px;
      align-items: start;
    }
    .web-storefront .web-checkout-summary {
      position: sticky;
      top: 15px;
      border: 1px solid var(--ui-Line);
      border-radius: 15px;
      background: var(--ui-BG);
      padding: 0 14px 14px;
    }
    .web-storefront .web-address-card {
      margin-bottom: 15px;
      border: 1px solid var(--ui-Line);
      border-radius: 14px;
      background: var(--ui-BG);
    }
    .web-storefront .web-address-card .allAddress {
      padding: 0 !important;
      background: transparent !important;
    }
    .web-storefront .web-address-card .allAddress .line {
      display: none;
    }
    .web-storefront .web-address-card .allAddress .address {
      box-sizing: border-box;
      margin: 0;
      padding: 11px 16px 17px;
      width: 100%;
      justify-content: space-between !important;
      background: transparent;
      border: 0;
      border-radius: 0 !important;
    }
    .web-storefront .web-checkout-actions {
      display: block;
    }
    .web-storefront .web-submit {
      width: 100%;
      min-height: 48px;
      border-radius: 10px;
      font-size: 15px;
      font-weight: 650;
      background: var(--ui-BG-Main);
      color: var(--shop-action-text);
    }
    .web-storefront .web-submit[disabled] {
      background: var(--ui-BG-2) !important;
      color: var(--ui-Disabled-TC) !important;
    }
  }

  .web-checkout-table__head {
    display: none;
  }
  @media (min-width: 920px) {
    .web-storefront .page-body .web-checkout-table {
      --quantity-width: 104px;
      --price-width: clamp(90px, 10vw, 144px);
      --row-inset: clamp(14px, 1.6vw, 24px);
      min-width: 0;
      color: var(--ui-TC);
      background: var(--ui-BG);
      border: 1px solid var(--ui-Line);
      border-radius: 14px;
      overflow: hidden;

      .web-checkout-table__head,
      :deep(.ss-order-card-warp) {
        display: grid !important;
        grid-template-columns: minmax(0, 1fr) var(--price-width) var(--quantity-width);
        align-items: center;
        gap: 8px;
        padding: 16px var(--row-inset) !important;
        margin: 0 !important;
        background: transparent !important;
      }
      .web-checkout-table__head {
        font-size: 14px;
        font-weight: 600;
        background: var(--ui-BG-2) !important;
        text-align: center;
        > :first-child {
          text-align: left;
        }
      }
      :deep(.ss-order-card-warp) {
        grid-template-columns: clamp(72px, 7vw, 96px) minmax(0, 1fr) var(--price-width) var(
            --quantity-width
          );
        grid-template-rows: auto auto;
        .box-right,
        .line-meta,
        .line-price {
          display: contents !important;
        }
        .groupon-box,
        .box-right > :last-child {
          display: none;
        }
        .img-box {
          grid-area: 1 / 1 / 3 / 2;
          margin: 0;
          &,
          .order-img {
            width: 100% !important;
            height: auto !important;
            aspect-ratio: 1;
          }
        }
        .title-text,
        .spec-text {
          grid-column: 2;
          margin: 0 0 0 6px;
          overflow-wrap: anywhere;
        }
        .title-text {
          grid-row: 1;
          align-self: end;
          font-size: 16px;
          line-height: 1.4;
        }
        .title-text:not(:has(+ .spec-text)) {
          grid-row: 1 / 3;
          align-self: center;
        }
        .spec-text {
          grid-row: 2;
          align-self: start;
          font-size: 14px;
        }
        .price-text,
        .total-text {
          grid-row: 1 / 3;
          justify-self: center;
          font-size: 16px;
          font-variant-numeric: tabular-nums;
          margin: 0;
        }
        .price-text {
          grid-column: 3;
        }
        .total-text {
          grid-column: 4;
        }
      }
    }

    .web-storefront .page-body .web-checkout-grid {
      grid-template-columns: minmax(0, 1fr) clamp(280px, 28vw, 360px);
      .web-checkout-heading {
        padding: 20px 20px 12px;
        font-size: 19px;
      }
      .web-address-card {
        margin-bottom: 24px;
      }
      .order-item {
        min-height: 44px;
        gap: 12px;
        .item-title,
        .item-value,
        .item-placeholder {
          font-size: 15px;
        }
      }
      .web-checkout-table {
        :deep(.tool-box) {
          display: none;
        }
        .line-product,
        .order-item {
          border-top: 1px solid var(--ui-Line);
        }
        .order-item {
          padding: 18px var(--row-inset);
          gap: 20px;
        }
        .order-item > .ss-flex {
          flex: 1;
        }
      }
      .web-checkout-summary {
        padding: 0 20px 20px !important;
        .web-checkout-heading {
          padding-inline: 0;
        }
        .total-card-box {
          margin: 0;
          padding: 0;
        }
        .item-value {
          margin-right: 0;
        }
        .total-box-footer {
          margin: 0;
          padding-block: 14px;
          gap: 6px;
          font-size: 15px;
          min-height: 42px;
        }
        .total-num:first-child {
          margin-right: auto;
        }
        .total-num:last-child {
          font-size: 21px;
          font-weight: 700;
        }
      }
    }
  }
  /* #endif */
</style>

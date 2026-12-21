<!-- 订单详情 -->
<template>
  <s-layout :title="t('订单详情')" class="index-wrap" navbar="normal">
    <view class="order-detail">
      <view class="state-box">
        <view class="state-content">
          <view class="state-summary">
            <view class="state-heading">
              <view class="state-mark" :class="{ 'is-closed': state.orderInfo.status === 40 }">
                <text v-if="state.orderInfo.status === 30" class="state-mark-check">✓</text>
                <text v-else-if="state.orderInfo.status === 40" class="state-mark-close">×</text>
                <text v-else class="state-mark-dot"></text>
              </view>
              <text class="state-title">{{ orderStatusText }}</text>
            </view>
            <text v-if="orderStatusDescription" class="state-description">
              {{ orderStatusDescription }}
            </text>
            <button
              v-if="
                orderId &&
                (state.paymentCheckPending || state.detailUnavailable || paymentSyncPending)
              "
              class="ss-reset-button refresh-btn"
              :disabled="state.refreshing"
              @tap="getOrderDetail(orderId)"
            >
              {{ t('刷新订单') }}
            </button>
          </view>
          <view v-if="statusProgress.length" class="status-progress">
            <view
              v-for="(step, index) in statusProgress"
              :key="step.label"
              class="progress-step"
              :class="{ 'is-done': step.done, 'is-current': step.current }"
            >
              <view class="progress-track" v-if="index < statusProgress.length - 1">
                <view class="progress-track-fill" v-if="step.done"></view>
              </view>
              <view class="progress-node">
                <text v-if="step.done">✓</text>
                <view v-else class="progress-node-dot"></view>
              </view>
              <text class="progress-label">{{ step.label }}</text>
            </view>
          </view>
        </view>
      </view>

      <view class="order-columns" v-show="state.orderInfo.id">
        <view class="order-main">
          <!-- 收货地址 -->
          <view class="order-address-box" v-if="state.orderInfo.receiverAreaId > 0">
            <view class="section-title">{{ t('收货地址') }}</view>
            <view class="ss-flex ss-col-center">
              <text class="address-username">
                {{ state.orderInfo.receiverName }}
              </text>
              <text class="address-phone">{{ state.orderInfo.receiverMobile }}</text>
            </view>
            <view class="address-detail">
              {{ state.orderInfo.receiverAreaName }} {{ state.orderInfo.receiverDetailAddress }}
            </view>
          </view>

          <view v-if="state.orderInfo.localDelivery" class="order-address-box local-delivery-card">
            <view class="ss-flex ss-row-between ss-col-center">
              <text class="address-username">{{ t('同城配送') }}</text>
              <text>{{ localStatusText(state.orderInfo.localDelivery.status) }}</text>
            </view>
            <view v-if="state.orderInfo.localDelivery.platformOrderId">
              {{
                t('配送单号 {number}', { number: state.orderInfo.localDelivery.platformOrderId })
              }}
            </view>
            <view v-if="state.orderInfo.localDelivery.estimatedArrival && activeLocalDelivery">
              {{
                t('预计 {time} 送达', {
                  time: formatDate(state.orderInfo.localDelivery.estimatedArrival, 'MM-DD HH:mm'),
                })
              }}
            </view>
            <view
              v-if="
                state.orderInfo.localDelivery.riderName ||
                state.orderInfo.localDelivery.riderContact
              "
            >
              {{ t('骑手 {name}', { name: state.orderInfo.localDelivery.riderName || '' }) }}
              <text
                v-if="state.orderInfo.localDelivery.riderContact"
                class="ss-m-l-10"
                @tap="contactRider"
              >
                {{ state.orderInfo.localDelivery.riderContact }}
              </text>
            </view>
            <view v-if="localTimeline.length" class="local-delivery-timeline">
              <view
                v-for="(event, index) in localTimeline"
                :key="index"
                class="ss-flex ss-row-between"
              >
                <text>{{ localStatusText(event.status) }}</text>
                <text>{{ formatDate(event.time, 'MM-DD HH:mm') }}</text>
              </view>
            </view>
          </view>

          <view class="detail-goods" v-if="state.orderInfo.items?.length">
            <view class="section-title">{{ t('商品') }}</view>
            <view
              class="order-list"
              v-for="item in state.orderInfo.items"
              :key="item.id || item.skuId"
            >
              <view class="order-card">
                <s-goods-item
                  @tap="onGoodsDetail(item.spuId)"
                  :img="item.picUrl"
                  :title="item.spuName"
                  :skuText="item.properties.map((property) => property.valueName).join(' ')"
                  :price="item.price"
                  :num="item.count"
                >
                  <template #tool>
                    <view class="ss-flex">
                      <button
                        class="ss-reset-button apply-btn"
                        v-if="
                          [10, 20, 30].includes(state.orderInfo.status) &&
                          item.afterSaleStatus === 0
                        "
                        @tap.stop="
                          sheep.$router.go('/pages/order/aftersale/apply', {
                            orderId: state.orderInfo.id,
                            itemId: item.id,
                          })
                        "
                      >
                        {{ t('申请售后') }}
                      </button>
                      <button
                        class="ss-reset-button apply-btn"
                        v-if="item.afterSaleStatus === 10"
                        @tap.stop="
                          sheep.$router.go('/pages/order/aftersale/detail', {
                            id: item.afterSaleId,
                          })
                        "
                      >
                        {{ t('退款中') }}
                      </button>
                      <button
                        class="ss-reset-button apply-btn"
                        v-if="item.afterSaleStatus === 20"
                        @tap.stop="
                          sheep.$router.go('/pages/order/aftersale/detail', {
                            id: item.afterSaleId,
                          })
                        "
                      >
                        {{ t('退款成功') }}
                      </button>
                    </view>
                  </template>
                  <template #priceSuffix>
                    <text
                      v-if="
                        item.deliveryExcluded ||
                        (state.orderInfo.status === 10 && item.afterSaleStatus === 20)
                      "
                      class="tag-btn"
                    >
                      {{ t('已退款，不随包裹发货') }}
                    </text>
                    <button class="ss-reset-button tag-btn" v-else-if="item.status_text">
                      {{ item.status_text }}
                    </button>
                  </template>
                </s-goods-item>
              </view>
            </view>
          </view>

          <!--  自提核销  -->
          <PickUpVerify
            :order-info="state.orderInfo"
            :systemStore="systemStore"
            ref="pickUpVerifyRef"
          ></PickUpVerify>
        </view>
        <view class="order-side">
          <!-- 订单信息 -->
          <view class="notice-box">
            <view class="section-title">{{ t('订单概览') }}</view>
            <view class="notice-box__content">
              <view class="notice-item--center">
                <view class="ss-flex ss-flex-1">
                  <text class="title">{{ t('订单编号：') }}</text>
                  <text class="detail">{{ state.orderInfo.no }}</text>
                </view>
                <button class="ss-reset-button copy-btn" @tap="onCopy">{{ t('复制') }}</button>
              </view>
              <view class="notice-item">
                <text class="title">{{ t('下单时间：') }}</text>
                <text class="detail">
                  {{ sheep.$helper.timeFormat(state.orderInfo.createTime, 'yyyy-mm-dd hh:MM:ss') }}
                </text>
              </view>
              <view class="notice-item" v-if="state.orderInfo.payTime">
                <text class="title">{{ t('支付时间：') }}</text>
                <text class="detail">
                  {{ sheep.$helper.timeFormat(state.orderInfo.payTime, 'yyyy-mm-dd hh:MM:ss') }}
                </text>
              </view>
              <view class="notice-item">
                <text class="title">{{ t('支付方式：') }}</text>
                <text class="detail">{{ state.orderInfo.payChannelName || '-' }}</text>
              </view>
            </view>
          </view>

          <!-- 价格信息 -->
          <view class="order-price-box">
            <view class="notice-item ss-flex ss-row-between">
              <text class="title">{{ t('商品总额') }}</text>
              <view class="ss-flex">
                <text class="detail">￥{{ fen2yuan(state.orderInfo.totalPrice) }}</text>
              </view>
            </view>
            <view class="notice-item ss-flex ss-row-between">
              <text class="title">{{ t('运费') }}</text>
              <text class="detail">￥{{ fen2yuan(state.orderInfo.deliveryPrice) }}</text>
            </view>
            <view class="notice-item ss-flex ss-row-between" v-if="state.orderInfo.couponPrice > 0">
              <text class="title">{{ t('优惠劵金额') }}</text>
              <text class="detail">-¥{{ fen2yuan(state.orderInfo.couponPrice) }}</text>
            </view>
            <view class="notice-item ss-flex ss-row-between" v-if="state.orderInfo.pointPrice > 0">
              <text class="title">{{ t('积分抵扣') }}</text>
              <text class="detail">-¥{{ fen2yuan(state.orderInfo.pointPrice) }}</text>
            </view>
            <view
              class="notice-item ss-flex ss-row-between"
              v-if="state.orderInfo.discountPrice > 0"
            >
              <text class="title">{{ t('活动优惠') }}</text>
              <text class="detail">¥{{ fen2yuan(state.orderInfo.discountPrice) }}</text>
            </view>
            <view class="notice-item ss-flex ss-row-between" v-if="state.orderInfo.vipPrice > 0">
              <text class="title">{{ t('会员优惠') }}</text>
              <text class="detail">-¥{{ fen2yuan(state.orderInfo.vipPrice) }}</text>
            </view>
            <view class="notice-item all-rpice-item ss-flex ss-m-t-20">
              <text class="title">{{ state.orderInfo.payStatus ? t('已付款') : t('需付款') }}</text>
              <text class="detail all-price">￥{{ fen2yuan(state.orderInfo.payPrice) }}</text>
            </view>
            <view
              class="notice-item all-rpice-item ss-flex ss-m-t-20"
              v-if="state.orderInfo.refundPrice > 0"
            >
              <text class="title">{{ t('已退款') }}</text>
              <text class="detail all-price">￥{{ fen2yuan(state.orderInfo.refundPrice) }}</text>
            </view>
          </view>

          <!-- 底部按钮 -->
          <!-- TODO: 查看物流、等待成团、评价完后返回页面没刷新页面 -->
          <su-fixed bottom placeholder bg="bg-white" v-if="state.orderInfo.buttons?.length">
            <view class="footer-box ss-flex ss-col-center ss-row-right">
              <button
                class="ss-reset-button cancel-btn"
                v-if="
                  state.orderInfo.buttons?.includes('cancel') &&
                  !state.paymentCheckPending &&
                  !state.detailUnavailable
                "
                @tap="onCancel(state.orderInfo.id)"
              >
                {{ t('取消订单') }}
              </button>
              <button
                class="ss-reset-button pay-btn ui-BG-Main-Gradient"
                v-if="
                  state.orderInfo.buttons?.includes('pay') &&
                  !state.paymentCheckPending &&
                  !state.detailUnavailable
                "
                @tap="onPay(state.orderInfo.payOrderId)"
              >
                {{ t('继续支付') }}
              </button>
              <button
                class="ss-reset-button cancel-btn"
                v-if="state.orderInfo.buttons?.includes('combination')"
                @tap="
                  sheep.$router.go('/pages/activity/groupon/detail', {
                    id: state.orderInfo.combinationRecordId,
                  })
                "
              >
                {{ t('拼团详情') }}
              </button>
              <button
                class="ss-reset-button cancel-btn"
                v-if="state.orderInfo.buttons?.includes('express')"
                @tap="onExpress(state.orderInfo.id)"
              >
                {{ t('查看物流') }}
              </button>
              <button
                class="ss-reset-button cancel-btn"
                v-if="state.orderInfo.buttons?.includes('confirm')"
                @tap="onConfirm(state.orderInfo.id)"
              >
                {{ t('确认收货') }}
              </button>
              <button
                class="ss-reset-button cancel-btn"
                v-if="state.orderInfo.buttons?.includes('comment')"
                @tap="onComment(state.orderInfo.id)"
              >
                {{ t('评价') }}
              </button>
            </view>
          </su-fixed>
        </view>
      </view>
    </view>
  </s-layout>
</template>

<script setup>
  import { showThemedModal } from '@/sheep/helper/themed-modal.mjs';
  import { t } from '@/sheep/i18n';
  import sheep from '@/sheep';
  import { onHide, onLoad, onShow, onUnload } from '@dcloudio/uni-app';
  import { computed, reactive, ref, watch } from 'vue';
  import { isEmpty } from '@/sheep/helper/lodash';
  import {
    fen2yuan,
    formatOrderStatus,
    formatOrderStatusDescription,
    handleOrderButtons,
  } from '@/sheep/hooks/useGoods';
  import OrderApi from '@/sheep/api/trade/order';
  import DeliveryApi from '@/sheep/api/trade/delivery';
  import PayOrderApi from '@/sheep/api/pay/order';
  import PickUpVerify from '@/pages/order/pickUpVerify.vue';
  import { LocalDeliveryStatusText } from '@/sheep/helper/const';
  import { formatDate } from '@/sheep/helper/utils';

  const state = reactive({
    orderInfo: {},
    paymentCheckPending: false,
    detailUnavailable: false,
    refreshing: false,
  });
  const paymentSyncPending = computed(
    () => state.orderInfo.status === 0 && [10, 20, 30].includes(state.orderInfo.payOrderStatus),
  );
  const orderStatusText = computed(() => {
    if (!state.orderInfo.id)
      return state.detailUnavailable ? t('暂无法查看订单') : t('正在加载订单');
    if (paymentSyncPending.value && state.orderInfo.payOrderStatus === 10)
      return t('已付款，订单状态更新中');
    if (state.orderInfo.payOrderStatus === 20) return t('该订单已有退款');
    if (state.orderInfo.payOrderStatus === 30) return t('支付已关闭');
    if (state.paymentCheckPending && state.orderInfo.status === 0) return t('支付结果确认中');
    return formatOrderStatus(state.orderInfo);
  });
  const orderStatusDescription = computed(() => {
    if (state.detailUnavailable) return t('请刷新后查看最新状态');
    if (!state.orderInfo.id) return '';
    if (paymentSyncPending.value || state.paymentCheckPending) return t('请刷新订单，避免重复支付');
    const { status, deliveryType } = state.orderInfo;
    const showDeliveryHint = deliveryType === 3 && (status === 10 || status === 20);
    if (status !== 0 && !showDeliveryHint) {
      return '';
    }
    return formatOrderStatusDescription(state.orderInfo);
  });

  const localStatusText = (status) => t(LocalDeliveryStatusText[status] || '待下单');
  const localTimeline = computed(() =>
    (state.orderInfo.localDelivery?.events || [])
      .filter((event, index, events) => index === 0 || event.status !== events[index - 1].status)
      .slice()
      .reverse(),
  );
  const activeLocalDelivery = computed(() => {
    const status = state.orderInfo.localDelivery?.status;
    return status && !['WAITING_PAYMENT', 'DELIVERED', 'CANCELLED'].includes(status);
  });
  let deliveryRefreshTimer;
  function stopDeliveryRefresh() {
    clearInterval(deliveryRefreshTimer);
  }
  function contactRider() {
    const phoneNumber = state.orderInfo.localDelivery?.riderContact;
    if (phoneNumber && /^[+\d\-]+$/.test(phoneNumber)) {
      uni.makePhoneCall({ phoneNumber });
    }
  }

  const statusProgress = computed(() => {
    const { status, deliveryType } = state.orderInfo;
    if (status === undefined || status === null || status === 40) {
      return [];
    }

    const currentIndex = status === 0 ? 0 : status === 10 ? 1 : status === 20 ? 2 : 3;
    const labels = [
      t('待付款'),
      deliveryType === 2 ? t('待核销') : deliveryType === 3 ? t('同城配送') : t('待发货'),
      t('待收货'),
      t('已完成'),
    ];
    return labels.map((label, index) => ({
      label,
      done: status === 30 || index < currentIndex,
      current: status !== 30 && index === currentIndex,
    }));
  });

  // ========== 门店自提（核销） ==========
  const systemStore = ref({}); // 门店信息

  // 复制
  const onCopy = () => {
    sheep.$helper.copyText(state.orderInfo.no);
  };

  // 去支付
  function onPay(payOrderId) {
    sheep.$router.go('/pages/pay/index', {
      id: payOrderId,
    });
  }

  // 查看商品
  function onGoodsDetail(id) {
    sheep.$router.go('/pages/goods/index', {
      id,
    });
  }

  // 取消订单
  async function onCancel(orderId) {
    showThemedModal({
      title: t('提示'),
      content: t('确定要取消订单吗?'),
      success: async function (res) {
        if (!res.confirm) {
          return;
        }
        const { code } = await OrderApi.cancelOrder(orderId);
        if (code === 0) {
          await getOrderDetail(orderId);
        }
      },
    });
  }

  // 查看物流
  async function onExpress(id) {
    sheep.$router.go('/pages/order/express/log', {
      id,
    });
  }

  // 确认收货
  async function onConfirm(orderId, ignore = false) {
    // 需开启确认收货组件
    // todo: 芋艿：【微信物流】待接入微信 https://gitee.com/sheepjs/shopro-uniapp/commit/a6bbba49b84dd418b84c5fefc8b7463df8f4901f
    // 1.怎么检测是否开启了发货组件功能？如果没有开启的话就不能在这里return出去
    // 2.如果开启了走mpConfirm方法,需要在App.vue的show方法中拿到确认收货结果
    let isOpenBusinessView = true;
    if (
      sheep.$platform.name === 'WechatMiniProgram' &&
      !isEmpty(state.orderInfo.wechat_extra_data) &&
      isOpenBusinessView &&
      !ignore
    ) {
      mpConfirm(orderId);
      return;
    }

    showThemedModal({
      title: t('提示'),
      content: t('确认收货吗？'),
      success: async function (res) {
        if (!res.confirm) {
          return;
        }
        // 正常的确认收货流程
        const { code } = await OrderApi.receiveOrder(orderId);
        if (code === 0) {
          await getOrderDetail(orderId);
        }
      },
    });
  }

  // #ifdef MP-WEIXIN
  // 小程序确认收货组件
  function mpConfirm(orderId) {
    if (!wx.openBusinessView) {
      sheep.$helper.toast(t('请升级微信版本'));
      return;
    }
    wx.openBusinessView({
      businessType: 'weappOrderConfirm',
      extraData: {
        merchant_trade_no: state.orderInfo.wechat_extra_data.merchant_trade_no,
        transaction_id: state.orderInfo.wechat_extra_data.transaction_id,
      },
      success(response) {
        console.log('success:', response);
        if (response.errMsg === 'openBusinessView:ok') {
          if (response.extraData.status === 'success') {
            onConfirm(orderId, true);
          }
        }
      },
      fail(error) {
        console.log('error:', error);
      },
      complete(result) {
        console.log('result:', result);
      },
    });
  }

  // #endif

  // 评价
  function onComment(id) {
    sheep.$router.go('/pages/goods/comment/add', {
      id,
    });
  }

  const pickUpVerifyRef = ref();

  let orderId;
  let visible = false;
  let unloaded = false;
  let lastChannelSync = -Infinity;
  let requestedRefresh = false;
  let lastStoreId;

  async function getOrderDetail(id) {
    if (!id || unloaded) return;
    if (state.refreshing) {
      requestedRefresh = true;
      return;
    }
    state.refreshing = true;
    const pending = !state.orderInfo.id || state.orderInfo.status === 0;
    let sync;
    if (pending) {
      const syncChannel = Date.now() - lastChannelSync >= 4000;
      sync = syncChannel ? true : 'local';
      if (syncChannel) lastChannelSync = Date.now();
    }
    try {
      const response = await OrderApi.getOrderDetail(id, sync, true);
      if (unloaded || id !== orderId) return;
      if (response?.code !== 0 || !response.data) {
        state.detailUnavailable = true;
        return;
      }
      state.detailUnavailable = false;
      state.orderInfo = response.data;
      if (response.data.status !== 0 || paymentSyncPending.value) state.paymentCheckPending = false;
      handleOrderButtons(state.orderInfo);
      const storeId = response.data.pickUpStoreId;
      if (storeId && storeId !== lastStoreId) {
        const store = await DeliveryApi.getDeliveryPickUpStore(storeId);
        if (unloaded) return;
        if (store?.code === 0) {
          systemStore.value = store.data || {};
          lastStoreId = storeId;
        }
      }
      if (response.data.deliveryType === 2 && response.data.payStatus) {
        pickUpVerifyRef.value?.markCode(response.data.pickUpVerifyCode);
      }
    } catch {
      if (!unloaded) state.detailUnavailable = true;
    } finally {
      state.refreshing = false;
      if (requestedRefresh && visible && !unloaded) {
        requestedRefresh = false;
        getOrderDetail(orderId);
      }
    }
  }

  onShow(() => {
    visible = true;
    stopDeliveryRefresh();
    deliveryRefreshTimer = setInterval(() => {
      if (activeLocalDelivery.value) getOrderDetail(orderId);
    }, 30000);
    if (orderId) getOrderDetail(orderId);
  });

  onHide(() => {
    visible = false;
    stopDeliveryRefresh();
  });
  onUnload(() => {
    unloaded = true;
    visible = false;
    stopDeliveryRefresh();
  });

  onLoad(async (options) => {
    orderId = options.id;
    state.paymentCheckPending = options.checkPayment === '1';
    if (!orderId && options.payOrderNo) {
      try {
        const payOrder = await PayOrderApi.getOrder(undefined, undefined, options.payOrderNo, true);
        if (payOrder?.code === 0) orderId = payOrder.data?.merchantOrderId;
      } catch {
        // 未取得订单号时，统一展示详情不可用。
      }
      if (visible && orderId) getOrderDetail(orderId);
    }
    if (!orderId && !unloaded) state.detailUnavailable = true;
  });
</script>

<style lang="scss" scoped>
  .order-detail {
    --card-padding: 16px;
    --card-space: 12px;
    --accent: var(--shop-accent-text, var(--ui-BG-Main));
    padding: 12px;
    color: var(--ui-TC);
    font-size: 14px;
    line-height: 1.5;
    overflow-wrap: anywhere;
    min-width: 0;
  }

  .state-box,
  .order-address-box,
  .detail-goods,
  .order-side {
    padding: var(--card-padding);
    border-radius: 14px;
    border: 1px solid var(--ui-Line);
    background: var(--ui-BG);
    min-width: 0;
    box-sizing: border-box;
  }
  .state-box,
  .order-address-box,
  .detail-goods {
    margin-bottom: var(--card-space);
  }
  .order-main {
    min-width: 0;
  }
  .section-title {
    font-size: 17px;
    font-weight: 600;
    margin-bottom: 12px;
  }
  .state-heading,
  .state-mark,
  .progress-node {
    display: flex;
    align-items: center;
  }
  .state-heading {
    gap: 10px;
    font-size: 19px;
    font-weight: 650;
  }
  .state-mark,
  .progress-node {
    justify-content: center;
    flex: none;
    border-radius: 50%;
    background: var(--ui-BG);
    box-sizing: border-box;
    border: 1px solid currentColor;
    line-height: 1;
  }
  .state-mark {
    color: var(--accent);
    width: 24px;
    height: 24px;
    font-size: 16px;
  }
  .state-mark.is-closed {
    color: var(--ui-TC-2);
  }
  .state-mark-dot,
  .progress-node-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: currentColor;
  }
  .state-description {
    display: block;
    margin-top: 6px;
    color: var(--ui-TC-2);
  }
  .status-progress {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    margin-top: 18px;
  }
  .progress-step {
    position: relative;
    min-width: 0;
    text-align: center;
    color: var(--ui-TC-2);
  }
  .progress-track {
    position: absolute;
    top: 10px;
    left: 50%;
    width: 100%;
    height: 1px;
    background: var(--ui-Border, var(--ui-Line));
  }
  .progress-track-fill {
    height: 100%;
    background: currentColor;
  }
  .progress-node {
    position: relative;
    z-index: 1;
    width: 20px;
    height: 20px;
    margin: 0 auto 6px;
  }
  .progress-label {
    display: block;
    padding: 0 1px;
    font-size: 12px;
    line-height: 1.4;
    word-break: normal;
    overflow-wrap: normal;
  }
  @media (max-width: 360px) {
    .progress-label {
      font-size: 11px;
    }
  }
  .is-current {
    color: var(--accent);
    font-weight: 600;
  }
  .is-done {
    color: var(--ui-TC);
  }
  .is-done .progress-node {
    background: var(--ui-BG-2);
  }
  .progress-step:not(.is-current) .progress-node-dot {
    display: none;
  }
  .order-address-box > .ss-flex,
  .local-delivery-timeline .ss-flex {
    flex-wrap: wrap;
    gap: 4px 12px;
  }
  .address-username {
    font-weight: 600;
  }
  .address-detail,
  .local-delivery-timeline {
    margin-top: 6px;
    color: var(--ui-TC-2);
  }
  .local-delivery-card {
    line-height: 1.8;
  }
  .local-delivery-timeline,
  .order-list + .order-list,
  .order-price-box,
  .all-rpice-item {
    border-top: 1px solid var(--ui-Line);
    margin-top: 14px;
    padding-top: 14px;
  }
  .order-card {
    margin: 0 -10px;
  }
  .tag-btn {
    color: var(--ui-TC-2);
    font-size: 14px;
    line-height: 1.5;
    padding: 0 6px;
  }
  .notice-item,
  .notice-item--center,
  .notice-item--center > .ss-flex {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    min-width: 0;
  }
  .notice-item--center {
    align-items: center;
  }
  .notice-item + .notice-item,
  .notice-item--center + .notice-item {
    margin-top: 10px;
  }
  .title {
    color: var(--ui-TC-2);
    max-width: 48%;
    flex-shrink: 0;
  }
  .detail {
    text-align: right;
    min-width: 0;
    font-variant-numeric: tabular-nums;
  }
  .all-rpice-item .title {
    color: var(--ui-TC);
    font-weight: 600;
  }
  .all-price {
    color: var(--shop-price, var(--accent));
    font-size: 20px;
    font-weight: 650;
  }
  .footer-box {
    padding: 10px 12px;
    gap: 8px;
    flex-wrap: wrap;
    box-sizing: border-box;
    background: var(--ui-BG);
    border-top: 1px solid var(--ui-Line);
  }
  .order-detail .ss-reset-button:not(.tag-btn) {
    min-height: 40px;
    max-width: 100%;
    padding: 8px 14px;
    border-radius: 9px;
    white-space: normal;
    font-size: 14px;
    line-height: 1.4;
    color: var(--ui-TC);
    background: var(--ui-BG-2);
    &.copy-btn {
      min-height: 34px;
      padding: 6px 10px;
      flex: none;
    }
    &.refresh-btn {
      margin-top: 10px;
    }
    &.pay-btn {
      color: var(--shop-action-text, var(--ui-BG-Main-TC));
      background: var(--ui-BG-Main);
    }
  }

  /* #ifdef H5 */
  @media (min-width: 920px) {
    .web-storefront .order-detail {
      --card-padding: clamp(18px, 2vw, 26px);
      --card-space: 20px;
      padding: 0;
      font-size: 15px;
      .state-content {
        display: flex;
        align-items: center;
        gap: 24px;
      }
      .state-summary {
        flex: 1;
        min-width: 0;
      }
      .state-heading {
        font-size: 22px;
      }
      .status-progress {
        flex: 0 0 58%;
        margin: 0;
      }
      .progress-label {
        font-size: 14px;
      }
      .order-columns {
        display: grid;
        grid-template-columns: minmax(0, 1fr) clamp(340px, 32vw, 408px);
        align-items: start;
        gap: var(--card-space);
      }
      .order-side {
        position: sticky;
        top: 16px;
      }
      .order-side :deep(.ui-fixed-box.fixed) {
        position: static;
      }
      .order-side :deep(.skeleton),
      .order-side :deep(.ui-fixed-bg),
      .order-side :deep(.inset-bottom) {
        display: none;
      }
      .order-side :deep(.ui-fixed-content) {
        z-index: auto !important;
      }
      .footer-box {
        margin-top: 18px;
        padding: 16px 0 0;
      }
      .footer-box .ss-reset-button {
        flex: 1 1 auto;
        min-height: 44px;
      }
      .order-card {
        margin: 0;
        cursor: pointer;
      }
      .order-card :deep(.ss-order-card-warp) {
        align-items: center;
        padding: 0;
        .img-box,
        .order-img {
          width: 90px;
          height: 90px;
          border-radius: 10px;
        }
        .img-box {
          margin-right: 16px;
        }
        .title-text,
        .price-text {
          font-size: 16px;
          line-height: 1.5;
        }
        .spec-text,
        .total-text {
          font-size: 14px;
          line-height: 1.4;
        }
        .line-meta {
          margin-top: 6px;
          gap: 10px;
        }
      }
    }
  }
  /* #endif */
</style>

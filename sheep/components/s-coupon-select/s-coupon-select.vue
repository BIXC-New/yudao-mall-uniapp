<!-- 订单确认的优惠劵选择弹窗 -->
<template>
  <su-popup
    :show="show"
    type="bottom"
    round="20"
    @close="emits('close')"
    showClose
    backgroundColor="var(--ui-BG, #24211f)"
  >
    <view class="model-box">
      <view class="title ss-m-t-16 ss-m-l-20 ss-flex">{{ t('优惠券') }}</view>
      <view class="model-content">
        <radio-group @change="selectCoupon">
          <label class="coupon-clear ss-flex ss-row-between ss-col-center">
            <text>{{ t('不使用优惠券') }}</text>
            <radio
              :value="NO_COUPON"
              :checked="draftId === NO_COUPON"
              color="var(--ui-BG-Main)"
            />
          </label>
          <view v-if="available.length" class="subtitle ss-m-l-20">{{ t('可使用优惠券') }}</view>
          <view v-for="item in available" :key="item.id">
            <s-coupon-list :data="item" type="user">
              <template #default>
                <label class="ss-flex ss-col-center" :aria-label="item.name">
                  <radio
                    :value="String(item.id)"
                    :checked="draftId === String(item.id)"
                    color="var(--ui-BG-Main)"
                  />
                </label>
              </template>
            </s-coupon-list>
          </view>
        </radio-group>
        <view v-if="unavailable.length" class="subtitle ss-m-t-40 ss-m-l-20">
          {{ t('不可使用优惠券') }}
        </view>
        <view v-for="item in unavailable" :key="item.id">
          <s-coupon-list :data="item" type="user" :disabled="true">
            <template #reason>
              <view class="ss-flex ss-m-t-24">
                <view class="reason-title">{{ t('不可用原因：') }}</view>
                <view class="reason-desc">
                  {{ localizeServerMessage(item.mismatchReason, '未达到使用门槛') }}
                </view>
              </view>
            </template>
          </s-coupon-list>
        </view>
      </view>
    </view>
    <view class="modal-footer ss-flex">
      <button class="confirm-btn ss-reset-button" @tap="onConfirm">{{ t('确认') }}</button>
    </view>
  </su-popup>
</template>
<script setup>
  import { localizeServerMessage, t } from '@/sheep/i18n';
  import { computed, ref, watch } from 'vue';

  const props = defineProps({
    modelValue: {
      type: Array,
      default: () => [],
    },
    selectedId: {
      type: [Number, String],
      default: undefined,
    },
    show: {
      type: Boolean,
      default: false,
    },
  });
  const emits = defineEmits(['confirm', 'close']);

  const NO_COUPON = 'none';
  const draftId = ref(NO_COUPON);
  const available = computed(() => props.modelValue.filter((coupon) => coupon.match));
  const unavailable = computed(() => props.modelValue.filter((coupon) => !coupon.match));
  watch(() => props.show, (show) => {
    if (show) {
      draftId.value = props.selectedId == null ? NO_COUPON : String(props.selectedId);
    }
  });

  function selectCoupon(event) {
    draftId.value = event.detail.value;
  }

  function onConfirm() {
    if (draftId.value === NO_COUPON) {
      emits('confirm', undefined);
      return;
    }
    const selected = available.value.find((item) => String(item.id) === draftId.value);
    // 打开抽屉后券失效时，不自动换券；仍可显式取消。
    emits('confirm', selected ? selected.id : props.selectedId);
  }
</script>
<style lang="scss" scoped>
  :deep() {
    .uni-checkbox-input {
      background-color: var(--ui-BG-Main);
    }
  }

  .title {
    font-size: 36rpx;
    height: 80rpx;
    font-weight: bold;
    color: var(--ui-TC, #303030);
  }

  .subtitle {
    font-size: 26rpx;
    font-weight: 500;
    color: var(--ui-TC, #303030);
  }

  .model-content {
    max-height: 55vh;
    overflow-y: auto;
  }

  .coupon-clear {
    min-height: 44px;
    margin: 0 20rpx 16rpx;
    padding: 0 20rpx;
    border: 1px solid var(--ui-Line);
    border-radius: 12rpx;
    color: var(--ui-TC);
  }

  .modal-footer {
    width: 100%;
    height: 120rpx;
    background: var(--ui-BG, #fff);
  }

  .confirm-btn {
    width: 710rpx;
    margin-left: 20rpx;
    height: 80rpx;
    background: linear-gradient(90deg, var(--ui-BG-Main), var(--ui-BG-Main-gradient));
    border-radius: 40rpx;
    color: var(--ui-BG-Main-TC, #fff);
  }

  .reason-title {
    font-weight: 600;
    font-size: 20rpx;
    line-height: 26rpx;
    color: var(--shop-accent-text, var(--ui-TC));
  }

  .reason-desc {
    font-weight: 600;
    font-size: 20rpx;
    line-height: 26rpx;
    color: var(--ui-TC, #434343);
  }
</style>

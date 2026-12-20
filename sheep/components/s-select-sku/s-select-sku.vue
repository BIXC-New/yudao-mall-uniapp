<template>
  <su-popup
    :show="show"
    :type="desktop ? 'center' : 'bottom'"
    :safe-area="!desktop"
    background-color="var(--ui-BG)"
    round="16"
    @close="emits('close')"
  >
    <view class="sku-sheet" :class="{ 'sku-sheet--desktop': desktop }">
      <view class="sku-sheet__header">
        <image v-if="imageUrl" class="sku-sheet__image" :src="imageUrl" mode="aspectFit" />
        <view class="sku-sheet__heading">
          <text class="sku-sheet__name">{{ goodsInfo.name }}</text>
          <view class="sku-sheet__price">
            <text
              >￥{{
                fen2yuan(
                  promotion ? selectedSku.promotionPrice : selectedSku?.price ?? goodsInfo.price,
                )
              }}</text
            >
            <text v-if="promotion" class="sku-sheet__old-price"
              >￥{{ fen2yuan(selectedSku.price) }}</text
            >
          </view>
          <text v-if="selectedSku" class="sku-sheet__stock">{{
            formatStock('exact', selectedSku.stock)
          }}</text>
        </view>
        <button
          class="ss-reset-button sku-sheet__close"
          :aria-label="t('关闭')"
          hover-class="sku-sheet__press"
          @tap="emits('close')"
          >×</button
        >
      </view>

      <view class="sku-sheet__options">
        <view v-for="group in groups" :key="group.id" class="sku-sheet__group">
          <text class="sku-sheet__label">{{ group.name }}</text>
          <view class="sku-sheet__chips">
            <button
              v-for="value in group.values"
              :key="value.id"
              class="ss-reset-button sku-sheet__chip"
              :class="{
                'sku-sheet__chip--selected': selection[String(group.id)] === String(value.id),
              }"
              :aria-pressed="selection[String(group.id)] === String(value.id)"
              :disabled="optionDisabled(group.id, value.id)"
              hover-class="sku-sheet__press"
              @tap="choose(group.id, value.id)"
              >{{ value.name }}</button
            >
          </view>
        </view>
        <view v-if="selectedSku" class="sku-sheet__quantity">
          <text class="sku-sheet__label">{{ t('购买数量') }}</text>
          <view class="sku-sheet__stepper">
            <button
              class="ss-reset-button sku-sheet__step"
              :disabled="quantity <= 1"
              :aria-label="t('减少数量')"
              hover-class="sku-sheet__press"
              @tap="changeQuantity(-1)"
              >−</button
            >
            <text class="sku-sheet__step-value" aria-live="polite">{{ quantity }}</text>
            <button
              class="ss-reset-button sku-sheet__step"
              :disabled="quantity >= Number(selectedSku.stock)"
              :aria-label="t('增加数量')"
              hover-class="sku-sheet__press"
              @tap="changeQuantity(1)"
              >+</button
            >
          </view>
        </view>
        <text v-else class="sku-sheet__hint">{{
          t(available.length ? '请选择商品规格' : '库存不足')
        }}</text>
      </view>

      <view class="sku-sheet__footer">
        <button
          v-if="intent !== 'buy'"
          class="ss-reset-button sku-sheet__button"
          :class="{ 'sku-sheet__button--primary': intent === 'cart' }"
          :disabled="!canConfirm || busy"
          :loading="busy"
          hover-class="sku-sheet__press"
          @tap="confirm(cartAction)"
          >{{ t(cartAction === 'go-cart' ? '去结算' : '加入购物车') }}</button
        >
        <button
          v-if="intent !== 'cart'"
          class="ss-reset-button sku-sheet__button sku-sheet__button--primary"
          :disabled="!canConfirm || busy"
          hover-class="sku-sheet__press"
          @tap="confirm('buy')"
          >{{ t('立即购买') }}</button
        >
      </view>
    </view>
  </su-popup>
</template>

<script setup>
  import { useWebDesktop } from '@/sheep/helper/use-web-storefront';
  const desktop = useWebDesktop();

  import { computed, ref, watch } from 'vue';
  import { t } from '@/sheep/i18n';
  import { formatStock, convertProductPropertyList, fen2yuan } from '@/sheep/hooks/useGoods';
  import {
    stockSkus,
    skuSelections,
    pickedSku,
    isSkuOptionAvailable,
    toggleSkuOption,
  } from '@/sheep/helper/shop-selection.mjs';
  import sheep from '@/sheep';

  const props = defineProps({
    goodsInfo: { type: Object, default: () => ({}) },
    show: Boolean,
    intent: { type: String, default: 'choose' },
    busy: Boolean,
    inCart: Boolean,
  });
  const emits = defineEmits(['change', 'addCart', 'go-cart', 'buy', 'close']);
  const selection = ref({});
  const quantity = ref(1);
  const groups = computed(() => convertProductPropertyList(props.goodsInfo.skus || []));
  const available = computed(() => stockSkus(props.goodsInfo.skus));
  const selectedSku = computed(() => pickedSku(available.value, selection.value, groups.value));
  const cartAction = computed(() => (selectedSku.value && props.inCart ? 'go-cart' : 'addCart'));
  const imageUrl = computed(() => {
    const src = selectedSku.value?.picUrl || props.goodsInfo.picUrl;
    return src ? sheep.$url.cdn(src) : '';
  });
  const promotion = computed(() => {
    const sku = selectedSku.value;
    return (
      sku &&
      [4, 6].includes(sku.promotionType) &&
      Number.isFinite(sku.promotionPrice) &&
      sku.promotionPrice > 0 &&
      sku.promotionPrice < sku.price
    );
  });
  const canConfirm = computed(() =>
    Boolean(
      selectedSku.value &&
        Number.isInteger(Number(quantity.value)) &&
        Number(quantity.value) >= 1 &&
        Number(quantity.value) <= Number(selectedSku.value.stock),
    ),
  );

  watch(
    () => props.goodsInfo.id,
    () => {
      selection.value = available.value.length === 1 ? skuSelections(available.value[0]) : {};
      quantity.value = 1;
    },
    { immediate: true },
  );
  watch(
    selectedSku,
    (sku) => {
      quantity.value = sku
        ? Math.max(1, Math.min(Number(sku.stock), Number(quantity.value) || 1))
        : 1;
      emits('change', sku || {});
    },
    { immediate: true },
  );

  function optionDisabled(group, value) {
    return (
      selection.value[String(group)] !== String(value) &&
      !isSkuOptionAvailable(available.value, selection.value, group, value)
    );
  }
  function choose(group, value) {
    selection.value = toggleSkuOption(available.value, selection.value, group, value);
  }
  function changeQuantity(step) {
    if (!selectedSku.value) {
      return;
    }
    quantity.value = Math.max(1, Math.min(Number(selectedSku.value.stock), quantity.value + step));
  }
  function confirm(action) {
    if (!canConfirm.value || props.busy) {
      return;
    }
    emits(action, { ...selectedSku.value, goods_num: Number(quantity.value) });
  }
</script>

<style lang="scss" scoped>
  .sku-sheet {
    position: relative;
    overflow: hidden;
    background: var(--ui-BG);
    color: var(--ui-TC);
    border-radius: 30rpx 30rpx 0 0;
  }
  .sku-sheet__header {
    display: flex;
    align-items: flex-start;
    gap: 18rpx;
    padding: 28rpx 28rpx 24rpx;
  }
  .sku-sheet__image {
    background: var(--ui-BG-2);
    flex: 0 0 128rpx;
    width: 128rpx;
    height: 128rpx;
    border-radius: 18rpx;
  }
  .sku-sheet__heading {
    flex: 1;
    min-width: 0;
  }
  .sku-sheet__name {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    font-size: 29rpx;
    font-weight: 650;
    line-height: 1.3;
  }
  .sku-sheet__price {
    display: flex;
    flex-wrap: wrap;
    gap: 11rpx;
    align-items: baseline;
    font-size: 37rpx;
    color: var(--shop-price);
    font-weight: 650;
    margin-top: 9rpx;
  }
  .sku-sheet__old-price {
    font-size: 25rpx;
    color: var(--ui-TC-2);
    text-decoration: line-through;
  }
  .sku-sheet__stock {
    display: block;
    color: var(--ui-TC-2);
    font-size: 25rpx;
  }
  .sku-sheet__close {
    flex: 0 0 44px;
    height: 44px;
    color: var(--ui-TC-2);
    background: var(--ui-BG-2);
    border-radius: 50%;
    font-size: 40rpx;
    line-height: 1;
  }

  .sku-sheet__group {
    padding: 0 28rpx 18rpx;
  }
  .sku-sheet__label {
    display: block;
    font-size: 27rpx;
    color: var(--ui-TC);
    font-weight: 650;
  }
  .sku-sheet__chips {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 13rpx;
    margin-top: 13rpx;
  }
  .sku-sheet__chip {
    min-height: 44px;
    min-width: 96rpx;
    padding: 5rpx 18rpx;
    border: 1px solid var(--ui-Line);
    background: var(--ui-BG-2);
    color: var(--ui-TC);
    border-radius: 18rpx;
    font-size: 27rpx;
    line-height: 1.25;
    white-space: normal;
  }
  .sku-sheet__chip--selected {
    border-color: var(--shop-accent-text);
    color: var(--shop-accent-text);
    background: var(--ui-BG-Main-light);
    font-weight: 700;
  }
  .sku-sheet__chip[disabled],
  .sku-sheet__step[disabled],
  .sku-sheet__button[disabled] {
    background-color: var(--ui-BG-2) !important;
    color: var(--ui-Disabled-TC) !important;
  }
  .sku-sheet__chip[disabled] {
    border-style: dashed;
  }
  .sku-sheet__quantity {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 44px;
    padding: 0 28rpx 17rpx;
  }
  .sku-sheet__stepper {
    display: flex;
    align-items: center;
    overflow: hidden;
    border: 1px solid var(--ui-Line);
    border-radius: 18rpx;
  }
  .sku-sheet__step {
    width: 44px;
    height: 44px;
    border-radius: 0;
    font-size: 38rpx;
    line-height: 1;
    background: var(--ui-BG-2);
    color: var(--shop-accent-text);
  }
  .sku-sheet__step-value {
    min-width: 42px;
    text-align: center;
    color: var(--ui-TC);
    font-size: 28rpx;
    font-variant-numeric: tabular-nums;
  }
  .sku-sheet__hint {
    display: block;
    padding: 0 28rpx 21rpx;
    font-size: 26rpx;
    color: var(--ui-TC-2);
  }
  .sku-sheet__footer {
    display: flex;
    gap: 14rpx;
    padding: 19rpx 28rpx 24rpx;
    border-top: 1px solid var(--ui-Line);
  }
  .sku-sheet__button {
    flex: 1;
    min-width: 0;
    min-height: 48px;
    padding: 7rpx 9rpx;
    border: 1px solid var(--ui-Line);
    background: var(--ui-BG-2);
    color: var(--ui-TC);
    border-radius: 21rpx;
    font-size: 27rpx;
    font-weight: 700;
    line-height: 1.25;
    white-space: normal;
  }
  .sku-sheet__button--primary {
    border-color: transparent;
    background: var(--ui-BG-Main);
    color: var(--shop-action-text);
  }
  .sku-sheet__button[disabled] {
    border-color: var(--ui-Line);
  }
  .sku-sheet__press {
    opacity: 0.72;
  }
  .sku-sheet--desktop {
    width: min(528px, calc(100vw - 48px));
    border-radius: 16px;
    .sku-sheet__header {
      padding: 22px 24px;
      gap: 16px;
    }
    .sku-sheet__image {
      flex-basis: 76px;
      width: 76px;
      height: 76px;
      border-radius: 10px;
    }
    .sku-sheet__name {
      font-size: 18px;
    }
    .sku-sheet__price {
      font-size: 22px;
      margin-top: 5px;
      gap: 8px;
    }
    .sku-sheet__stock,
    .sku-sheet__old-price {
      font-size: 13px;
    }
    .sku-sheet__close {
      font-size: 24px;
    }
    .sku-sheet--desktop .sku-sheet__options {
      max-height: min(42vh, 360px);
      overflow-y: auto;
    }
    .sku-sheet__group,
    .sku-sheet__quantity,
    .sku-sheet__hint {
      padding: 0 24px 16px;
    }
    .sku-sheet__label,
    .sku-sheet__hint,
    .sku-sheet__chip,
    .sku-sheet__step-value {
      font-size: 14px;
    }
    .sku-sheet__chips {
      gap: 8px;
      margin-top: 8px;
    }
    .sku-sheet__chip {
      min-width: 50px;
      padding: 6px 12px;
      border-radius: 8px;
    }
    .sku-sheet__stepper {
      border-radius: 8px;
    }
    .sku-sheet__step {
      font-size: 21px;
    }
    .sku-sheet__footer {
      padding: 14px 24px 20px;
    }
    .sku-sheet__button {
      font-size: 15px;
      border-radius: 8px;
      padding: 8px 12px;
    }
    :is(.sku-sheet__button, .sku-sheet__chip, .sku-sheet__step, .sku-sheet__close):not([disabled]) {
      cursor: pointer;
    }
  }
</style>

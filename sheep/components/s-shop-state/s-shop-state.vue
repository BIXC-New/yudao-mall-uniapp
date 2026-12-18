<template>
  <view class="shop-state" :aria-busy="loading">
    <view v-if="loading" class="shop-state__loading">
      <view v-for="item in 2" :key="item" class="shop-state__skeleton"> <view /><text /> </view>
    </view>
    <view v-else class="shop-state__symbol" aria-hidden="true">{{ error ? '!' : '·' }}</view>
    <text class="shop-state__title">{{ title }}</text>
    <button
      v-if="action && !loading"
      class="ss-reset-button shop-state__action"
      hover-class="shop-state__action--press"
      @tap="$emit('action')"
      >{{ action }}</button
    >
  </view>
</template>

<script setup>
  defineProps({
    title: { type: String, required: true },
    action: { type: String, default: '' },
    loading: Boolean,
    error: Boolean,
  });
  defineEmits(['action']);
</script>

<style lang="scss" scoped>
  .shop-state {
    padding: 36rpx 18rpx;
    text-align: center;
  }
  .shop-state__loading {
    display: flex;
    gap: 18rpx;
    text-align: left;
  }
  .shop-state__skeleton {
    flex: 1;
    min-width: 0;
  }
  .shop-state__skeleton view {
    height: 135rpx;
    border-radius: 18rpx;
    background: var(--ui-BG-2);
  }
  .shop-state__skeleton text {
    display: block;
    margin: 14rpx 0 6rpx;
    width: 58%;
    height: 12rpx;
    border-radius: 8rpx;
    background: var(--ui-BG-2);
  }
  .shop-state__symbol {
    display: flex;
    justify-content: center;
    align-items: center;
    margin: 0 auto 18rpx;
    width: 72rpx;
    height: 72rpx;
    border: 1px solid var(--ui-Line);
    border-radius: 50%;
    color: var(--shop-accent-text);
    font-size: 42rpx;
  }
  .shop-state__title {
    display: block;
    margin: 10rpx 0;
    color: var(--ui-TC-2);
    font-size: 26rpx;
  }
  .shop-state__action {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0 26rpx;
    min-height: 44px;
    margin-top: 10rpx;
    border: 1px solid var(--ui-Line);
    border-radius: 26rpx;
    color: var(--shop-accent-text);
    background: var(--ui-BG);
    font-size: 26rpx;
    line-height: 1.3;
  }
  .shop-state__action--press {
    opacity: 0.76;
  }
</style>

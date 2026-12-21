<template>
  <view class="chat-card-draft">
    <image
      v-if="card.image"
      class="chat-card-draft__image"
      :src="sheep.$url.cdn(card.image)"
      mode="aspectFill"
    />
    <view v-else class="chat-card-draft__fallback" aria-hidden="true">
      <text :class="card.kind === 'goods' ? 'cicon-goods' : 'cicon-order'" />
    </view>
    <view class="chat-card-draft__body">
      <text class="chat-card-draft__title">{{ card.title || t('订单') }}</text>
      <text v-if="card.kind === 'order'" class="chat-card-draft__meta"
        >{{ t('订单号：') }}{{ card.no }}</text
      >
      <text v-else-if="card.price != null" class="chat-card-draft__meta"
        >￥{{ fen2yuan(card.price) }}</text
      >
    </view>
    <button
      class="ss-reset-button chat-card-draft__action"
      :disabled="sending"
      @tap.stop="$emit('send')"
    >
      {{ sending ? t('发送中') : card.kind === 'goods' ? t('发送商品') : t('发送订单') }}
    </button>
  </view>
</template>

<script setup>
  import sheep from '@/sheep';
  import { t } from '@/sheep/i18n';
  import { fen2yuan } from '@/sheep/hooks/useGoods';

  defineProps({
    card: { type: Object, required: true },
    sending: { type: Boolean, default: false },
  });
  defineEmits(['send']);
</script>

<style scoped lang="scss">
  .chat-card-draft {
    display: flex;
    align-items: center;
    gap: 16rpx;
    box-sizing: border-box;
    height: 64px;
    padding: 12rpx 20rpx;
    background: var(--ui-BG);
    border-top: 1px solid var(--ui-Line);
    color: var(--ui-TC);

    &__image,
    &__fallback {
      width: 80rpx;
      height: 80rpx;
      border-radius: 12rpx;
      flex: none;
      background: var(--ui-BG-1);
    }

    &__fallback {
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--shop-accent-text);
    }

    &__body {
      min-width: 0;
      flex: 1;
    }

    &__title,
    &__meta {
      display: block;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      font-size: 28rpx;
    }

    &__meta {
      font-size: 25rpx;
      color: var(--ui-TC-2);
      font-variant-numeric: tabular-nums;
    }

    &__action {
      flex: none;
      max-width: 40%;
      min-height: 44px;
      padding: 0 20rpx;
      font-size: 26rpx;
      line-height: 1.25;
      border-radius: 32rpx;
      background: var(--ui-BG-Main);
      color: var(--shop-action-text, var(--ui-BG-Main-TC));
    }
  }
</style>

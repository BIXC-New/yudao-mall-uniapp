<template>
  <view class="pc-products">
    <view
      v-for="item in items"
      :key="item.id"
      class="pc-item"
      tabindex="0"
      role="link"
      @keydown.enter.prevent="open(item.id)"
      @keydown.space.prevent="open(item.id)"
    >
      <s-goods-column
        size="md"
        :data="item"
        :goodsFields="config?.fields"
        :tagStyle="config?.badge"
        :titleColor="config?.fields?.name?.color"
        :subTitleColor="config?.fields?.introduction?.color"
        :topRadius="0"
        :bottomRadius="0"
        @click="open(item.id)"
      >
        <template #cart
          ><view class="pc-card-action"><slot name="cart" /></view
        ></template>
      </s-goods-column>
    </view>
  </view>
</template>

<script setup>
  import sheep from '@/sheep';
  defineProps({ config: Object, items: { type: Array, required: true } });
  const open = (id) => sheep.$router.go('/pages/goods/index', { id });
</script>

<style lang="scss" scoped>
  .pc-products {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 24px 16px;
    @media (min-width: 1200px) {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
  }
  .pc-item {
    min-width: 0;
    background: var(--ui-BG);
    border: 1px solid var(--ui-Line);
    border-radius: 12px;
    overflow: hidden;
    cursor: pointer;
    &:hover {
      border-color: var(--shop-accent-text);
    }
    &:focus-visible {
      outline: 2px solid var(--shop-accent-text);
      outline-offset: 3px;
    }
    .pc-card-action:empty {
      display: none;
    }
    :deep(.md-goods-content) {
      padding: 16px;
    }
    :deep(.md-goods-title) {
      font-size: 16px;
      line-height: 1.45;
      font-weight: 600;
      white-space: normal;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow-wrap: anywhere;
    }
    :deep(.md-goods-price) {
      font-size: 20px;
      line-height: 1.3;
      color: var(--shop-price);
    }
    @media (prefers-reduced-motion: no-preference) {
      :deep(.md-img-box) {
        transition: transform 0.24s ease;
      }
      &:hover :deep(.md-img-box) {
        transform: scale(1.035);
      }
      :deep(.md-image-wrap) {
        overflow: hidden;
      }
    }
  }
</style>

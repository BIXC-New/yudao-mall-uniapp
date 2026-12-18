<!-- 二级分类卡片：支持较长名称，缺失或加载失败的图片使用文字占位。 -->
<template>
  <view class="catalog-tiles">
    <button
      v-for="item in items"
      :key="item.id"
      class="ss-reset-button catalog-tile"
      hover-class="catalog-tile--press"
      @tap="sheep.$router.go('/pages/goods/list', { categoryId: item.id })"
    >
      <view class="catalog-tile__visual" aria-hidden="true">
        <image
          v-if="item.picUrl && failed[item.id] !== item.picUrl"
          class="catalog-tile__image"
          :src="sheep.$url.cdn(item.picUrl)"
          mode="aspectFill"
          lazy-load
          @error="failed[item.id] = item.picUrl"
        />
        <text v-else class="catalog-tile__initial">{{ firstLetter(item.name) }}</text>
      </view>
      <view class="catalog-tile__name">{{ item.name }}</view>
    </button>
  </view>
</template>

<script setup>
  import { reactive } from 'vue';
  import sheep from '@/sheep';
  defineProps({ items: { type: Array, default: () => [] } });
  const failed = reactive({});
  const firstLetter = (label) => Array.from((label || '·').trim())[0]?.toUpperCase() || '·';
</script>

<style lang="scss" scoped>
  .catalog-tiles {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-start;
    gap: 15rpx;
  }
  .catalog-tile {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    justify-content: flex-start;
    width: calc((100% - 15rpx) / 2);
    min-height: 44px;
    min-width: 0;
    box-sizing: border-box;
    overflow: hidden;
    border: 1px solid var(--ui-Line);
    border-radius: 20rpx;
    color: var(--ui-TC);
    background: var(--ui-BG);
    text-align: left;
  }
  .catalog-tile__visual {
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    height: 139rpx;
    width: 100%;
    background: var(--ui-BG-2);
  }
  .catalog-tile__image {
    display: block;
    width: 100%;
    height: 100%;
  }
  .catalog-tile__initial {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 57rpx;
    height: 57rpx;
    border: 1px solid var(--ui-Line);
    border-radius: 50%;
    color: var(--shop-accent-text);
    font-size: 32rpx;
    font-weight: 600;
  }
  .catalog-tile__name {
    display: block;
    padding: 11rpx 12rpx 13rpx;
    max-width: 100%;
    font-size: 25rpx;
    line-height: 1.28;
    font-weight: 650;
    overflow-wrap: anywhere;
    word-break: break-word;
  }
  .catalog-tile--press {
    opacity: 0.74;
  }
</style>

<style lang="scss">
  /* #ifdef H5 */

  @media (min-width: 920px) {
    .web-storefront .catalog-tiles {
      gap: 16px;
    }
    .web-storefront .catalog-tile {
      width: calc((100% - 48px) / 4);
    }
    .web-storefront .catalog-tile__visual {
      height: clamp(80px, 10vw, 155px);
    }
    .web-storefront .catalog-tile__name {
      padding: 12px;
      font-size: 15px;
    }
  }
  /* #endif */
</style>

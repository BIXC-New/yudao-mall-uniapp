<!-- 装修基础组件：宫格导航 -->
<template>
  <view :style="[bgStyle, { marginLeft: `${data.space}px` }]">
    <view
      class="menu-grid"
      :class="{ 'menu-grid--border': data.border, 'menu-grid--long': longLabels }"
    >
      <view
        v-for="(item, index) in data.list"
        :key="index"
        class="menu-grid-item"
        :style="gridItemStyle"
      >
        <button
          class="ss-reset-button grid-item-box"
          hover-class="grid-pressed"
          @tap="sheep.$router.go(item.url)"
        >
          <view class="img-box">
            <view
              class="tag-box"
              v-if="item.badge?.show"
              :style="[{ background: item.badge.bgColor, color: item.badge.textColor }]"
            >
              {{ item.badge.text }}
            </view>
            <uni-icons
              v-if="serviceIcon(item, followTheme)"
              :type="serviceIcon(item, followTheme)"
              size="24"
              color="var(--shop-accent-text)"
            />
            <image v-else class="menu-image" :src="sheep.$url.cdn(item.iconUrl)"></image>
          </view>

          <view class="title-box">
            <view class="grid-text" :style="[{ color: item.titleColor }]">
              {{ item.title }}
            </view>
            <view v-if="item.subtitle" class="grid-tip" :style="[{ color: item.subtitleColor }]">
              {{ item.subtitle }}
            </view>
          </view>
        </button>
      </view>
    </view>
  </view>
</template>

<script setup>
  import sheep from '@/sheep';
  import { serviceIcon } from '@/sheep/theme';
  import { computed } from 'vue';

  const followTheme = computed(
    () => sheep.$store('app').template.basic?.tabbar?.themeConfig?.followTheme !== false,
  );
  const props = defineProps({
    // 装修数据
    data: {
      type: Object,
      default: () => ({}),
    },
    // 装修样式
    styles: {
      type: Object,
      default: () => ({}),
    },
  });
  const longLabels = computed(() =>
    props.data.list?.some(
      (item) => String(item.title || '').length > 8 || String(item.subtitle || '').length > 8,
    ),
  );
  // 按容器比例分列，避免挂载时测量的像素宽度在窗口缩放后失效。
  const gridItemStyle = computed(() => {
    const column = Math.max(1, Math.floor(Number(props.data.column) || 4));
    return { width: `${100 / column}%` };
  });

  // 设置背景样式
  const bgStyle = computed(() => {
    // 直接从 props.styles 解构
    const { bgType, bgImg, bgColor } = props.styles;

    // 根据 bgType 返回相应的样式
    return {
      background: bgType === 'img' ? `url(${bgImg}) no-repeat top center / 100% 100%` : bgColor,
    };
  });
</script>

<style lang="scss" scoped>
  .menu-grid {
    display: flex;
    flex-wrap: wrap;
    width: 100%;
    box-sizing: border-box;
  }

  .menu-grid-item {
    flex-shrink: 0;
    min-width: 0;
    box-sizing: border-box;
  }
  @media (max-width: 359px) {
    .menu-grid--long .menu-grid-item {
      min-width: 50%;
    }
  }

  .menu-grid--border {
    border-top: 1px solid var(--ui-Line, #d2d2d2);
    border-left: 1px solid var(--ui-Line, #d2d2d2);

    .menu-grid-item {
      border-right: 1px solid var(--ui-Line, #d2d2d2);
      border-bottom: 1px solid var(--ui-Line, #d2d2d2);
    }
  }

  .menu-image {
    width: 24px;
    height: 24px;
  }

  .grid-item-box {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-start;
    height: 100%;
    width: 100%;
    min-height: 76px;
    padding: 10px 4px;
    border-radius: 12rpx;
    box-sizing: border-box;

    .img-box {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      height: 24px;

      .tag-box {
        position: absolute;
        z-index: 2;
        top: 0;
        right: 0;
        font-size: 2em;
        line-height: 1;
        padding: 0.4em 0.6em 0.3em;
        transform: scale(0.4) translateX(0.5em) translatey(-0.6em);
        transform-origin: 100% 0;
        border-radius: 200rpx;
        white-space: nowrap;
      }
    }

    .title-box {
      width: 100%;
      min-width: 0;
      margin-top: 6px;

      .grid-text,
      .grid-tip {
        max-width: 100%;
        text-align: center;
        white-space: normal;
        word-break: normal;
        overflow-wrap: break-word;
      }

      .grid-text {
        color: var(--ui-TC);
        font-size: clamp(12px, 24rpx, 14px);
        line-height: 1.35;
      }

      .grid-tip {
        color: var(--ui-TC-2);
        font-size: 22rpx;
        line-height: 1.35;
      }
    }
  }
  .grid-pressed {
    background: var(--ui-BG-1);
  }
</style>

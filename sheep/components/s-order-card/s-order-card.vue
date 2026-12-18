<!-- 装修用户组件：用户订单 -->
<template>
  <view
    class="ss-order-menu-wrap"
    :style="[style, { marginLeft: `${data.space}px` }]"
  >
    <view class="order-heading">
      <text class="order-heading__title">{{ copy.heading }}</text>
      <button
        class="ss-reset-button order-view-all"
        :aria-label="t('全部订单')"
        hover-class="order-pressed"
        @tap="sheep.$router.go('/pages/order/list', { type: '0' })"
      >
        <text>{{ copy.all }}</text>
        <uni-icons type="right" size="14" color="var(--shop-accent-text)" />
      </button>
    </view>
    <view class="order-actions">
      <button
        v-for="(item, index) in orderMap"
        :key="item.count"
        class="ss-reset-button order-action"
        :aria-label="
          badges[item.count]
            ? copy.labels[index] + ' (' + badges[item.count] + ')'
            : copy.labels[index]
        "
        hover-class="order-pressed"
        @tap="sheep.$router.go(item.path, { type: item.value })"
      >
        <view class="order-icon" aria-hidden="true">
          <uni-icons
            :type="['wallet', 'shop', 'chat', 'refreshempty'][index]"
            size="22"
            color="var(--shop-accent-text)"
          />
          <text v-if="badges[item.count]" class="order-badge">{{ badges[item.count] }}</text>
        </view>
        <text class="order-label">{{ copy.labels[index] }}</text>
      </button>
    </view>
  </view>
</template>

<script setup>
  import { getLocale, t } from '@/sheep/i18n';
  /**
   * 装修组件 - 订单菜单组
   */
  import sheep from '@/sheep';
  import { computed } from 'vue';

  const labels = {
    'zh-CN': {
      heading: '我的订单',
      all: '全部订单',
      labels: ['待付款', '待收货', '待评价', '售后'],
    },
    en: {
      heading: 'Orders',
      all: 'All orders',
      labels: ['To pay', 'To receive', 'To review', 'After-sales'],
    },
    ja: {
      heading: '注文',
      all: 'すべての注文',
      labels: ['支払い待ち', '配送中', 'レビュー待ち', 'アフターサービス'],
    },
    fr: {
      heading: 'Commandes',
      all: 'Tout voir',
      labels: ['À payer', 'En transit', 'À évaluer', 'SAV'],
    },
  };
  const copy = computed(() => labels[getLocale()] || labels['zh-CN']);
  const orderMap = [
    { value: '1', path: '/pages/order/list', count: 'unpaidCount' },
    { value: '3', path: '/pages/order/list', count: 'deliveredCount' },
    { value: '4', path: '/pages/order/list', count: 'uncommentedCount' },
    { value: '0', path: '/pages/order/aftersale/list', count: 'afterSaleCount' },
  ];
  // 接收参数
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
  // 设置角标
  const badges = computed(() => {
    const counts = sheep.$store('user').numData.orderCount;
    return Object.fromEntries(
      orderMap.map(({ count }) => {
        const value = counts?.[count];
        const total = Number(value);
        return [
          count,
          Number.isFinite(total) && total >= 1
            ? total > 99
              ? '99+'
              : String(Math.floor(total))
            : '',
        ];
      }),
    );
  });
  // 设置背景样式
  const style = computed(() => {
    // 直接从 props.styles 解构
    const { bgType, bgImg, bgColor } = props.styles;
    // 根据 bgType 返回相应的样式
    return {
      background: bgType === 'img' ? `url(${bgImg}) no-repeat top center / 100% 100%` : bgColor,
    };
  });
</script>

<style lang="scss" scoped>
  .ss-order-menu-wrap {
    padding: 8rpx 16rpx 14rpx;
    border-radius: var(--lux-radius, 24rpx);
    box-sizing: border-box;
  }
  .order-heading {
    padding: 0 8rpx 0 12rpx;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12rpx;
  }
  .order-heading__title {
    color: var(--ui-TC);
    font-weight: 600;
    font-size: clamp(14px, 30rpx, 18px);
    line-height: 1.35;
  }
  .order-view-all {
    display: flex;
    gap: 6rpx;
    align-items: center;
    justify-content: flex-end;
    min-height: 44px;
    padding: 0 4rpx 0 10rpx;
    font-size: clamp(12px, 24rpx, 14px);
    line-height: 1.35;
    color: var(--shop-accent-text);
  }
  .order-actions {
    display: flex;
    gap: 6rpx;
  }
  .order-action {
    display: flex;
    flex: 1 1 0%;
    flex-direction: column;
    align-items: center;
    justify-content: flex-start;
    gap: 12rpx;
    min-width: 0;
    padding: 14rpx 4rpx 8rpx;
    border-radius: 12rpx;
  }
  .order-icon {
    position: relative;
    display: flex;
    flex: 0 0 24px;
    width: 24px;
    height: 24px;
    align-items: center;
    justify-content: center;
  }
  .order-badge {
    position: absolute;
    top: -2px;
    left: 15px;
    box-sizing: border-box;
    min-width: 15px;
    height: 15px;
    padding: 0 3px;
    border-radius: 10px;
    background: var(--ui-BG-Main);
    color: var(--ui-BG-Main-TC, #fff);
    box-shadow: 0 0 0 1px var(--ui-BG);
    font-size: 10px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    line-height: 15px;
    text-align: center;
    white-space: nowrap;
  }
  .order-label {
    max-width: 100%;
    min-height: 2.7em;
    font-size: clamp(12px, 24rpx, 14px);
    line-height: 1.35;
    color: var(--ui-TC);
    text-align: center;
    white-space: normal;
    word-break: normal;
    overflow-wrap: break-word;
  }
  .order-pressed {
    background: var(--ui-BG-1);
  }
</style>

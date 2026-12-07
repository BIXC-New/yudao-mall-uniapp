<!-- 装修用户组件：用户订单 -->
<template>
  <view
    class="ss-order-menu-wrap ss-flex ss-col-center"
    :style="[style, { marginLeft: `${data.space}px` }]"
  >
    <view
      class="menu-item ss-flex-1 ss-flex-col ss-row-center ss-col-center"
      v-for="(item, index) in orderMap"
      :key="item.title"
      @tap="sheep.$router.go(item.path, { type: item.value })"
    >
      <uni-badge
        class="uni-badge-left-margin"
        :text="numData.orderCount[item.count]"
        absolute="rightTop"
        size="small"
        :custom-style="{
          backgroundColor: 'var(--ui-BG-Main)',
          borderColor: 'var(--ui-BG-Main)',
          color: 'var(--ui-BG-Main-TC, #ffffff)',
        }"
      >
        <uni-icons
          :type="['wallet', 'shop', 'chat', 'refreshempty', 'list'][index]"
          size="24"
          color="var(--shop-accent-text)"
        />
      </uni-badge>
      <view class="menu-title ss-m-t-28">{{ item.title }}</view>
    </view>
  </view>
</template>

<script setup>
  import { t } from '@/sheep/i18n';
  /**
   * 装修组件 - 订单菜单组
   */
  import sheep from '@/sheep';
  import { computed } from 'vue';

  const orderMap = [
    {
      get title() { return t('待付款'); },
      value: '1',
      icon: '/static/img/shop/order/no_pay.png',
      path: '/pages/order/list',
      type: 'unpaid',
      count: 'unpaidCount',
    },
    {
      get title() { return t('待收货'); },
      value: '3',
      icon: '/static/img/shop/order/no_take.png',
      path: '/pages/order/list',
      type: 'noget',
      count: 'deliveredCount',
    },
    {
      get title() { return t('待评价'); },
      value: '4',
      icon: '/static/img/shop/order/no_comment.png',
      path: '/pages/order/list',
      type: 'nocomment',
      count: 'uncommentedCount',
    },
    {
      get title() { return t('售后单'); },
      value: '0',
      icon: '/static/img/shop/order/change_order.png',
      path: '/pages/order/aftersale/list',
      type: 'aftersale',
      count: 'afterSaleCount',
    },
    {
      get title() { return t('全部订单'); },
      value: '0',
      icon: '/static/img/shop/order/all_order.png',
      path: '/pages/order/list',
    },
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
  const numData = computed(() => sheep.$store('user').numData);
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
    .menu-item {
      height: 160rpx;
      position: relative;
      z-index: 10;
      .menu-title {
        font-size: 24rpx;
        line-height: 24rpx;
        color: var(--ui-TC, #303030);
      }
      .item-icon {
        width: 44rpx;
        height: 44rpx;
      }
    }
  }
</style>

<!-- 分销中心：功能菜单 -->
<template>
  <view class="menu-box ss-flex-col">
    <view class="header-box">
      <view class="ss-flex header-title">
        <view class="title">{{ t('功能专区') }}</view>
        <text class="cicon-forward"></text>
      </view>
    </view>
    <view class="menu-list ss-flex ss-flex-wrap">
      <view
        v-for="item in menu"
        :key="item.path"
        class="item-box ss-flex-col ss-col-center"
        @tap="sheep.$router.go(item.path)"
      >
        <view class="menu-icon ss-m-b-10" aria-hidden="true">
          <uni-icons :type="item.icon" :size="22" color="var(--shop-accent-text)" />
        </view>
        <view class="menu-title">{{ t(item.label) }}</view>
      </view>
    </view>
  </view>
</template>

<script setup>
  import { t } from '@/sheep/i18n';
  import sheep from '@/sheep';
  // Built into the client: no CDN or separate image set per decoration theme.
  const menu = [
    { icon: 'staff', label: '我的团队', path: '/pages/commission/team' },
    { icon: 'wallet', label: '佣金明细', path: '/pages/commission/wallet' },
    { icon: 'list', label: '分销订单', path: '/pages/commission/order' },
    { icon: 'shop', label: '推广商品', path: '/pages/commission/goods' },
    { icon: 'image', label: '邀请海报', path: 'action:showShareModal' },
    { icon: 'flag', label: '推广排行', path: '/pages/commission/promoter' },
    { icon: 'medal', label: '佣金排行', path: '/pages/commission/commission-ranking' },
  ];
</script>

<style lang="scss" scoped>
  .menu-box {
    margin: 0 auto;
    width: 690rpx;
    margin-bottom: 20rpx;
    margin-top: 20rpx;
    border-radius: 12rpx;
    z-index: 3;
    position: relative;
  }

  .header-box {
    width: 690rpx;
    height: 76rpx;
    position: relative;
    background: var(--ui-BG-3);
    border-radius: 12rpx 12rpx 0 0;

    .header-title {
      position: absolute;
      left: 20rpx;
      top: 24rpx;
    }

    .title {
      font-size: 28rpx;
      font-weight: 500;
      color: var(--ui-TC);
      line-height: 30rpx;
    }

    .cicon-forward {
      font-size: 30rpx;
      font-weight: 400;
      color: var(--shop-accent-text);
      line-height: 30rpx;
    }
  }

  .menu-list {
    align-items: flex-start;
    padding: 30rpx 0 4rpx;
    background: var(--ui-BG);
    color: var(--ui-TC);
    border-radius: 0 0 12rpx 12rpx;
  }

  .item-box {
    width: 25%;
    box-sizing: border-box;
    padding: 0 6rpx;
    margin-bottom: 26rpx;
  }

  .menu-icon {
    width: 68rpx;
    height: 68rpx;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--ui-BG-Main-light);
    border-radius: 50%;
  }

  .menu-title {
    font-size: 26rpx;
    font-weight: 500;
    color: var(--ui-TC);
    line-height: 1.35;
    text-align: center;
    max-width: 100%;
    overflow-wrap: anywhere;
  }
</style>

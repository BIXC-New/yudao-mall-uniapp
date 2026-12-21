<!-- 个人中心：支持装修 -->
<template>
  <s-layout
    :title="t('我的')"
    tabbar="/pages/index/user"
    compact-header
    :navbar="hasNavbar ? 'custom' : 'none'"
    :bgStyle="template.page"
    :navbarStyle="template.navigationBar"
    onShareAppMessage
  >
    <!-- 标题移除后，原生端仍避开状态栏和小程序胶囊。 -->
    <!-- #ifdef MP -->
    <view v-if="!hasNavbar" :style="{ height: sheep.$platform.navbar + 'px' }" />
    <!-- #endif -->
    <!-- #ifdef APP-PLUS -->
    <su-status-bar v-if="!hasNavbar" />
    <!-- #endif -->
    <s-shop-state
      v-if="appStore.decorationStatus !== 'ready'"
      :loading="appStore.decorationStatus === 'loading'"
      :error="appStore.decorationStatus === 'unavailable'"
      :title="t(appStore.decorationStatus === 'loading' ? '加载中' : '暂时无法刷新商城内容')"
    />
    <template v-else>
      <!-- #ifdef H5 -->
      <s-web-account current="/pages/index/user">
        <!-- #endif -->
        <view v-if="!template.components?.length" class="account-menu">
          <button
            v-for="entry in shortcuts"
            :key="entry.path"
            class="ss-reset-button account-link"
            hover-class="account-pressed"
            @tap="sheep.$router.go(entry.path)"
          >
            <text class="account-symbol" :class="entry.icon" aria-hidden="true" />
            <text class="account-label">{{ t(entry.label) }}</text>
            <text class="cicon-forward" aria-hidden="true" />
          </button>
        </view>
        <s-block
          class="account-block"
          v-for="(item, index) in template.components"
          :key="index"
          :styles="item.property.style"
        >
          <s-block-item :type="item.id" :data="item.property" :styles="item.property.style" />
        </s-block>
        <view class="account-menu">
          <button
            class="ss-reset-button account-link"
            hover-class="account-pressed"
            @tap="sheep.$router.go('/pages/user/notifications')"
          >
            <text class="account-symbol cicon-order-o" aria-hidden="true" />
            <text class="account-label">{{ t('消息中心') }}</text>
            <text class="cicon-forward" aria-hidden="true" />
          </button>
          <button
            class="ss-reset-button account-link"
            hover-class="account-pressed"
            @tap="sheep.$router.go('/pages/public/setting')"
          >
            <text class="account-symbol cicon-settings-o" aria-hidden="true" />
            <text class="account-label">{{ t('系统设置') }}</text>
            <text class="cicon-forward" aria-hidden="true" />
          </button>
        </view>
        <!-- #ifdef H5 -->
      </s-web-account>
      <!-- #endif -->
    </template>
  </s-layout>
</template>

<script setup>
  import { getLocale, t } from '@/sheep/i18n';
  import { accountOverview } from '@/sheep/i18n/decoration';
  import { computed } from 'vue';
  import { onShow, onPageScroll, onPullDownRefresh } from '@dcloudio/uni-app';
  import sheep from '@/sheep';
  import { themePage } from '@/sheep/theme';

  // 隐藏原生tabBar
  uni.hideTabBar({
    fail: () => {},
  });

  const shortcuts = [
    { label: '用户信息', icon: 'cicon-my-o', path: '/pages/user/info' },
    { label: '我的订单', icon: 'cicon-order-o', path: '/pages/order/list' },
    { label: '售后列表', icon: 'cicon-repair-o', path: '/pages/order/aftersale/list' },
    { label: '收货地址', icon: 'cicon-location-on-o', path: '/pages/user/address/list' },
  ];

  const appStore = sheep.$store('app');
  const template = computed(() =>
    themePage(
      accountOverview(appStore.localizedTemplate.user || {}, getLocale(), t),
      appStore.localizedTemplate.basic?.tabbar?.themeConfig?.followTheme !== false,
    ),
  );

  const hasNavbar = computed(() => {
    // #ifdef MP
    return !!template.value.navigationBar?.mpCells?.length;
    // #endif
    // #ifndef MP
    return !!template.value.navigationBar?.otherCells?.length;
    // #endif
  });

  onShow(() => {
    sheep.$store('user').updateUserData();
  });

  onPullDownRefresh(() => {
    sheep.$store('user').updateUserData();
    setTimeout(function () {
      uni.stopPullDownRefresh();
    }, 800);
  });

  onPageScroll(() => {});
</script>

<style lang="scss" scoped>
  .account-menu {
    margin: 24rpx var(--page-gutter, 32rpx);
    padding: 0 24rpx;
    background: var(--ui-BG, #fff);
    border: 1px solid var(--ui-Line, #eee);
    border-radius: var(--lux-radius, 24rpx);
  }
  .account-link {
    display: flex;
    align-items: center;
    gap: 20rpx;
    width: 100%;
    min-height: 56px;
    padding: 20rpx 0;
    text-align: left;
    color: var(--ui-TC, #252525);
    font-size: 30rpx;
    font-weight: 500;
    white-space: normal;
    line-height: 1.4;
  }
  .account-link + .account-link {
    border-top: 1px solid var(--ui-Line, #eee);
  }
  .account-symbol {
    width: 64rpx;
    height: 64rpx;
    line-height: 64rpx;
    text-align: center;
    font-size: 36rpx;
    border-radius: 20rpx;
    background: var(--ui-BG-1);
    color: var(--shop-accent-text, var(--ui-BG-Main));
  }
  .account-label {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
    word-break: normal;
  }
  .cicon-forward {
    color: var(--ui-TC-2);
    font-size: 24rpx;
  }
  .account-pressed {
    opacity: 0.7;
  }
  /* #ifdef H5 */
  @media (min-width: 920px) {
    .web-storefront {
      .account-menu {
        margin: 0;
      }
      .account-menu:last-child {
        display: none;
      }
      .account-block {
        margin: 0 0 18px !important;
        border-radius: 16px !important;
      }
      .account-block:deep(.menu-item),
      .account-block:deep(.order-action),
      .account-block:deep(.grid-item) {
        cursor: pointer;
      }
    }
  }
  /* #endif */
</style>

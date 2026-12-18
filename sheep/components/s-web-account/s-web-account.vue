<template>
  <view v-if="storefront" class="account-frame">
    <nav class="account-nav" :aria-label="t('我的账户')">
      <button
        v-for="item in visibleLinks"
        :key="item.path"
        class="ss-reset-button account-nav-link"
        :aria-current="current === item.path ? 'page' : undefined"
        @click="current !== item.path && sheep.$router.go(item.path)"
      >
        <text :class="item.icon" aria-hidden="true" />
        <text>{{ t(item.label) }}</text>
      </button>
    </nav>
    <view class="account-content"><slot /></view>
  </view>
  <slot v-else />
</template>

<script setup>
  import { computed } from 'vue';
  import { isWebStorefront } from '@/sheep/helper/use-web-storefront';
  import { t } from '@/sheep/i18n';
  import sheep from '@/sheep';

  const props = defineProps({ current: { type: String, required: true } });
  const storefront = isWebStorefront();
  const overviewPath = '/pages/index/user';
  const links = [
    { label: '我的账户', icon: 'cicon-home-o', path: overviewPath },
    { label: '消息中心', icon: 'cicon-order-o', path: '/pages/user/notifications' },
    { label: '我的订单', icon: 'cicon-order-o', path: '/pages/order/list' },
    { label: '售后列表', icon: 'cicon-repair-o', path: '/pages/order/aftersale/list' },
    { label: '收货地址', icon: 'cicon-location-on-o', path: '/pages/user/address/list' },
    { label: '用户信息', icon: 'cicon-my-o', path: '/pages/user/info' },
    { label: '系统设置', icon: 'cicon-settings-o', path: '/pages/public/setting' },
  ];
  const visibleLinks = computed(() =>
    links.filter((item) => item.path !== overviewPath || props.current !== overviewPath),
  );
</script>

<style scoped lang="scss">
  .account-frame,
  .account-content {
    display: contents;
  }
  .account-nav {
    display: none;
  }
  @media (min-width: 920px) {
    .account-frame {
      display: grid;
      grid-template-columns: clamp(202px, 18vw, 248px) minmax(0, 1fr);
      gap: 24px;
      align-items: start;
    }
    .account-content {
      display: block;
      min-width: 0;
    }
    .account-nav {
      display: grid;
      gap: 4px;
      padding: 12px;
      background: var(--ui-BG);
      border: 1px solid var(--ui-Border);
      border-radius: 16px;
    }
    .account-nav-link {
      display: grid;
      grid-template-columns: 22px minmax(0, 1fr);
      gap: 12px;
      padding: 12px;
      min-height: 48px;
      text-align: left;
      align-items: center;
      font-size: 15px;
      line-height: 1.4;
      white-space: normal;
      overflow-wrap: anywhere;
      border-radius: 10px;
      color: var(--ui-TC);
      cursor: pointer;
      [aria-hidden] {
        font-size: 20px;
      }
      &:hover,
      &:focus-visible {
        background: var(--ui-BG-1);
      }
      &[aria-current] {
        color: var(--shop-accent-text);
        background: color-mix(in srgb, var(--ui-BG-Main) 13%, var(--ui-BG));
        font-weight: 650;
        cursor: default;
      }
    }
  }
</style>

<!-- 个人中心：支持装修 -->
<template>
  <s-layout
    :title="t('我的')"
    tabbar="/pages/index/user"
    :navbar="template.navigationBar ? 'custom' : 'normal'"
    :bgStyle="template.page"
    :navbarStyle="template.navigationBar"
    onShareAppMessage
  >
    <uni-list v-if="!template.components?.length" :border="false">
      <uni-list-item
        :title="t('用户信息')"
        showArrow
        clickable
        @tap="sheep.$router.go('/pages/user/info')"
      />
      <uni-list-item
        :title="t('我的订单')"
        showArrow
        clickable
        @tap="sheep.$router.go('/pages/order/list')"
      />
    </uni-list>
    <s-block
      v-for="(item, index) in template.components"
      :key="index"
      :styles="item.property.style"
    >
      <s-block-item :type="item.id" :data="item.property" :styles="item.property.style" />
    </s-block>
    <uni-list :border="false">
      <uni-list-item
        :title="t('系统设置')"
        showArrow
        clickable
        @tap="sheep.$router.go('/pages/public/setting')"
      />
    </uni-list>
  </s-layout>
</template>

<script setup>
  import { t } from '@/sheep/i18n';
  import { computed } from 'vue';
  import { onShow, onPageScroll, onPullDownRefresh } from '@dcloudio/uni-app';
  import sheep from '@/sheep';
  import { themePage } from '@/sheep/theme';

  // 隐藏原生tabBar
  uni.hideTabBar({
    fail: () => {},
  });

  const template = computed(() =>
    themePage(
      sheep.$store('app').localizedTemplate.user || {},
      sheep.$store('app').localizedTemplate.basic?.tabbar?.themeConfig?.followTheme !== false,
    ),
  );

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

<style></style>

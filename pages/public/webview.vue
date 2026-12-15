<!-- 网页加载 -->
<template>
  <view>
    <web-view v-if="url" :src="url" />
    <view v-else class="ss-p-30">{{ t('请使用安全连接') }}</view>
  </view>
</template>

<script setup>
  import { onLoad } from '@dcloudio/uni-app';
  import { t } from '@/sheep/i18n';
  import { webViewDestination } from '@/sheep/helper/safe-navigation.mjs';
  import { ref } from 'vue';

  const url = ref('');
  onLoad((options) => {
    url.value = webViewDestination(options?.url);
  });
</script>

<style lang="scss" scoped></style>

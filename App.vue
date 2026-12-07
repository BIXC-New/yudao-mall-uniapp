<script setup>
  import { onLaunch, onShow, onError } from '@dcloudio/uni-app';
  import { ShoproInit } from './sheep';
  import { initializeLocale } from './sheep/i18n';

  onLaunch((options) => {
    const query = options?.query || {};
    // #ifdef H5
    const urlQuery = new URLSearchParams(window.location.search);
    initializeLocale({
      templateId: query.templateId || urlQuery.get('templateId'),
      locale: query.locale || urlQuery.get('locale'),
    });
    // #endif
    // #ifndef H5
    initializeLocale();
    // #endif
    // 隐藏原生导航栏 使用自定义底部导航
    uni.hideTabBar({
      fail: () => {},
    });

    // 加载Shopro底层依赖
    ShoproInit();
  });

  onShow(() => {
    // #ifdef APP-PLUS
    // 获取urlSchemes参数
    const args = plus.runtime.arguments;
    if (args) {
    }

    // 获取剪贴板
    uni.getClipboardData({
      success: (res) => {},
    });
    // #endif
  });
</script>

<style lang="scss">
  @import '@/sheep/scss/index.scss';
</style>

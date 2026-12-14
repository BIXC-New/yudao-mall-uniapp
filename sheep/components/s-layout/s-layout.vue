<template>
  <view
    class="page-app"
    :style="themeStyles"
    :class="[
      'theme-' + sys?.mode,
      'main-' + sys?.theme,
      'font-' + sys?.fontSize,
      { 'shop-theme': followTheme, 'web-storefront': storefront },
    ]"
  >
    <view class="page-main" :style="[bgMain]">
      <!-- #ifdef H5 -->
      <s-web-header v-if="storefront" :active="webRoute" :initial-query="defaultSearch" />
      <!-- #endif -->
      <!-- 顶部导航栏-情况1：默认通用顶部导航栏 -->
      <su-navbar
        v-if="!storefront && navbar === 'normal'"
        :title="title"
        statusBar
        :color="color || 'var(--ui-TC)'"
        :tools="tools"
        :opacityBgUi="opacityBgUi"
        :backgroundColor="navbarBackgroundColor || 'var(--ui-BG-1)'"
        @search="(e) => emits('search', e)"
        :defaultSearch="defaultSearch"
      />

      <!-- 标准装修导航栏及分类、购物车的页面标题 -->
      <s-custom-navbar
        v-if="!storefront && navbarMode === 'normal' && (navbar === 'custom' || navbar === 'tab')"
        :data="navbar === 'tab' ? tabNavbarStyle : navbarStyle"
        :pageTitle="navbar === 'tab' ? title : ''"
        :showLeftButton="showLeftButton"
      />
      <view class="page-body" :style="[bgBody]">
        <!-- 顶部导航栏-情况3：沉浸式头部 -->
        <su-inner-navbar v-if="!storefront && navbar === 'inner'" :title="title" />
        <view
          v-if="!storefront && navbar === 'inner'"
          :style="[{ paddingTop: sheep?.$platform?.navbar + 'px' }]"
        ></view>

        <!-- 顶部导航栏-情况4：装修组件导航栏-沉浸式 -->
        <s-custom-navbar
          v-if="!storefront && navbar === 'custom' && navbarMode === 'inner'"
          :data="navbarStyle"
          :showLeftButton="showLeftButton"
        />

        <!-- #ifdef H5 -->
        <h1 v-if="storefront && title && webRoute !== '/pages/index/index'" class="web-page-title">{{ title }}</h1>
        <!-- #endif -->
        <!-- 页面内容插槽 -->
        <slot />

        <!-- 底部导航 -->
        <s-tabbar v-if="tabbar !== ''" class="web-compact-tabbar" :path="tabbar" />
      </view>
    </view>

    <view class="page-modal">
      <!-- 全局授权弹窗 -->
      <s-auth-modal />
      <!-- 全局分享弹窗 -->
      <s-share-modal :shareInfo="shareInfo" />
      <!-- 全局快捷入口 -->
      <s-menu-tools />
    </view>
  </view>
</template>

<script setup>
  /**
   * 模板组件 - 提供页面公共组件，属性，方法
   */
  import { computed, onMounted } from 'vue';
  import sheep from '@/sheep';
  import { getThemeStyles } from '@/sheep/theme';
  import { isWebStorefront } from '@/sheep/helper/use-web-storefront';
  import { isEmpty } from '@/sheep/helper/lodash';
  // #ifdef MP-WEIXIN
  import { onShareAppMessage, onShareTimeline } from '@dcloudio/uni-app';
  // #endif

  const props = defineProps({
    title: {
      type: String,
      default: '',
    },
    navbar: {
      type: String,
      default: 'normal',
    },
    opacityBgUi: {
      type: String,
      default: 'bg-white',
    },
    // 顶部导航栏背景颜色（仅在 navbar === 'normal' 时生效）
    navbarBackgroundColor: {
      type: String,
      default: '',
    },
    color: {
      type: String,
      default: '',
    },
    tools: {
      type: String,
      default: 'title',
    },
    keyword: {
      type: String,
      default: '',
    },
    navbarStyle: {
      type: Object,
      default: () => ({
        styleType: '',
        type: '',
        color: '',
        src: '',
        list: [],
        showType: 'scroll',
        alwaysShow: 0,
      }),
    },
    bgStyle: {
      type: Object,
      default: () => ({
        src: '',
        color: 'var(--ui-BG-1)',
      }),
    },
    tabbar: {
      type: [String, Boolean],
      default: '',
    },
    onShareAppMessage: {
      type: [Boolean, Object],
      default: true,
    },
    leftWidth: {
      type: [Number, String],
      default: 100,
    },
    rightWidth: {
      type: [Number, String],
      default: 100,
    },
    defaultSearch: {
      type: String,
      default: '',
    },
    //展示返回按钮
    showLeftButton: {
      type: Boolean,
      default: false,
    },
  });
  const emits = defineEmits(['search']);

  const storefront = isWebStorefront();
  const webRoute = storefront && typeof window !== 'undefined' ? window.location.pathname : '';
  const sysStore = sheep.$store('sys');
  const userStore = sheep.$store('user');
  const appStore = sheep.$store('app');
  const modalStore = sheep.$store('modal');
  const sys = computed(() => sysStore);
  const followTheme = computed(
    () => appStore.template.basic?.tabbar?.themeConfig?.followTheme !== false,
  );
  const themeStyles = computed(() =>
    getThemeStyles(
      sysStore.theme,
      appStore.template.basic?.tabbar?.themeConfig,
      appStore.template.home?.page?.backgroundColor,
    ),
  );

  const tabNavbarStyle = { styleType: 'normal', bgColor: 'var(--nav-surface, var(--ui-BG))' };

  // 导航栏模式(因为有自定义导航栏 需要计算)
  const navbarMode = computed(() => {
    if (['normal', 'tab'].includes(props.navbar) || props.navbarStyle.styleType === 'normal') {
      return 'normal';
    }
    return 'inner';
  });

  // 背景1
  const bgMain = computed(() => {
    if (storefront) return {};
    if (navbarMode.value === 'inner') {
      return {
        background: `${props.bgStyle.backgroundColor || props.bgStyle.color} url(${sheep.$url.cdn(
          props.bgStyle.backgroundImage,
        )}) no-repeat top center / 100% auto`,
      };
    }
    return {};
  });

  // 背景2
  const bgBody = computed(() => {
    if (storefront && (followTheme.value || props.navbar !== 'custom')) return {};
    if (navbarMode.value === 'normal') {
      return {
        background: `${props.bgStyle.backgroundColor || props.bgStyle.color} url(${sheep.$url.cdn(
          props.bgStyle.backgroundImage,
        )}) no-repeat top center / 100% auto`,
      };
    }
    return {};
  });

  // 分享信息
  const shareInfo = computed(() => {
    if (props.onShareAppMessage === true) {
      return sheep.$platform.share.getShareInfo();
    } else {
      if (!isEmpty(props.onShareAppMessage)) {
        sheep.$platform.share.updateShareInfo(props.onShareAppMessage);
        return props.onShareAppMessage;
      }
    }
    return {};
  });

  // #ifdef MP-WEIXIN
  uni.showShareMenu({
    withShareTicket: true,
    menus: ['shareAppMessage', 'shareTimeline'],
  });
  // 微信小程序分享好友
  onShareAppMessage(() => {
    return {
      title: shareInfo.value.title,
      path: shareInfo.value.forward.path,
      imageUrl: shareInfo.value.image,
    };
  });
  // 微信小程序分享朋友圈
  onShareTimeline(() => {
    return {
      title: shareInfo.value.title,
      query: shareInfo.value.forward.path,
      imageUrl: shareInfo.value.image,
    };
  });
  // #endif

  // 组件中使用 onMounted 监听页面加载，不是页面组件不使用 onShow
  onMounted(() => {
    // #ifdef MP-ALIPAY
    uni.setNavigationBarTitle({
      title: '',
    });
    // #endif
    if (!isEmpty(shareInfo.value)) {
      sheep.$platform.share.updateShareInfo(shareInfo.value);
    }
  });
</script>

<style lang="scss" scoped>
  .page-app {
    position: relative;
    color: var(--ui-TC);
    background-color: var(--ui-BG-1) !important;
    z-index: 2;
    display: flex;
    width: 100%;
    height: 100vh;

    .page-main {
      position: absolute;
      z-index: 1;
      width: 100%;
      min-height: 100%;
      display: flex;
      flex-direction: column;

      .page-body {
        width: 100%;
        position: relative;
        z-index: 1;
        flex: 1;
      }

      .page-img {
        width: 100vw;
        height: 100vh;
        position: absolute;
        top: 0;
        left: 0;
        z-index: 0;
      }
    }
  }
  /* #ifdef H5 */
  .web-storefront {
    --web-edge: clamp(16px, 3vw, 40px);
    height: auto;
    min-height: 100vh;
    .page-main { position: relative; }
    .page-body {
      max-width: 1320px; margin-inline: auto; padding: 14px var(--web-edge) 18px;
      box-sizing: border-box;
    }
    .web-page-title {
      margin: 0 0 17px; color: var(--ui-TC); font-weight: 700;
      font-size: clamp(23px, 2.2vw, 33px); letter-spacing: -.02em; line-height: 1.2;
    }
  }
  @media (min-width: 920px) {
    .web-storefront .web-compact-tabbar { display: none; }
    .web-storefront .page-body { padding-top: 26px; padding-bottom: 44px; }
    .web-storefront .web-page-title { margin-bottom: 26px; }
  }
  /* #endif */
</style>

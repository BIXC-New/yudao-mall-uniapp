<!-- 首页，支持店铺装修 -->
<template>
  <view v-if="template">
    <s-layout
      :title="t('首页')"
      :navbar="template.navigationBar ? 'custom' : 'normal'"
      tabbar="/pages/index/index"
      :bgStyle="template.page"
      :navbarStyle="template.navigationBar"
      :tools="template.navigationBar ? 'title' : 'search'"
      @search="onSearch"
      onShareAppMessage
    >
      <view v-if="!template.components?.length" class="ss-p-20">
        <s-goods-column
          v-for="product in fallbackProducts"
          :key="product.id"
          :data="product"
          size="lg"
          class="ss-m-b-20"
          @click="sheep.$router.go('/pages/goods/index', { id: product.id })"
        />
        <button class="ss-m-t-20" @tap="sheep.$router.go('/pages/goods/list')">
          {{ t('浏览商品') }}
        </button>
      </view>
      <s-block
        v-for="(item, index) in template.components"
        :key="index"
        :styles="item.property.style"
      >
        <s-block-item :type="item.id" :data="item.property" :styles="item.property.style" />
      </s-block>
    </s-layout>
  </view>
</template>

<script setup>
  import { computed, ref, watch } from 'vue';
  import { getLocale, t } from '@/sheep/i18n';
  import SpuApi from '@/sheep/api/product/spu';
  import { onLoad, onShow, onPageScroll, onPullDownRefresh } from '@dcloudio/uni-app';
  import sheep from '@/sheep';
  import { themePage } from '@/sheep/theme';
  import $share from '@/sheep/platform/share';
  // 隐藏原生tabBar
  uni.hideTabBar({
    fail: () => {},
  });

  const appStore = sheep.$store('app');
  const template = computed(() =>
    themePage(
      appStore.localizedTemplate.home || {},
      appStore.localizedTemplate.basic?.tabbar?.themeConfig?.followTheme !== false,
    ),
  );
  const fallbackProducts = ref([]);
  const fallbackLocale = computed(() => {
    const locale = getLocale();
    return appStore.templateLocale === locale && !template.value.components?.length ? locale : '';
  });

  async function loadFallbackProducts(locale) {
    const result = await SpuApi.getSpuPage({ pageNo: 1, pageSize: 8 });
    if (fallbackLocale.value === locale) {
      fallbackProducts.value = result?.data?.list || [];
    }
  }

  watch(
    fallbackLocale,
    (locale) => {
      fallbackProducts.value = [];
      if (locale) {
        loadFallbackProducts(locale);
      }
    },
    { immediate: true },
  );

  function onSearch(keyword) {
    sheep.$router.go('/pages/goods/list', { keyword: encodeURIComponent(keyword || '') });
  }
  // 在此处拦截改变一下首页轮播图 此处先写死后期复活 放到启动函数里
  // (async function() {
  // console.log('原代码首页定制化数据',template)
  // let {
  // 	data
  // } = await index2Api.decorate();
  // console.log('首页导航配置化过高无法兼容',JSON.parse(data[1].value))
  // 改变首页底部数据 但是没有通过数组id获取商品数据接口
  // let {
  // 	data: datas
  // } = await index2Api.spids();
  // template.value.data[9].data.goodsIds = datas.list.map(item => item.id);
  // template.value.data[0].data.list = JSON.parse(data[0].value).map(item => {
  // 	return {
  // 		src: item.picUrl,
  // 		url: item.url,
  // 		title: item.name,
  // 		type: "image"
  // 	}
  // })
  // }())

  onLoad((options) => {
    // #ifdef MP
    // 小程序识别二维码
    if (options.scene) {
      const sceneParams = decodeURIComponent(options.scene).split('=');
      console.log('sceneParams=>', sceneParams);
      options[sceneParams[0]] = sceneParams[1];
    }
    // #endif

    // #ifndef H5
    // 小程序二维码的 scene 参数需要在页面加载时解析。
    if (options.templateId) {
      sheep.$store('app').init(options.templateId);
    }
    // #endif

    // 解析分享信息
    if (options.spm) {
      $share.decryptSpm(options.spm);
    }

    // 进入指定页面(完整页面路径)
    if (options.page) {
      sheep.$router.go(decodeURIComponent(options.page));
    }
  });

  onShow(async () => {
    // #ifdef APP-PLUS
    // ios首次授权网络，需要重新加载一次应用初始化
    // 可能需要考虑上uni.onNetworkStatusChange，uni.offNetworkStatusChange组合拳以及主动主动唤起权限申请
    // 一开始放app.vue，感觉负载太重，搬到这里来了。
    // 如果你的首页不是这个页面，需要把代码搬过去。
    if (sheep.$platform.os === 'ios') {
      if (await sheep.$platform.checkNetwork()) {
        await sheep.$store('app').init();
      }
    }
    // #endif
  });

  // 下拉刷新
  onPullDownRefresh(() => {
    sheep.$store('app').init().then(() => {
      if (fallbackLocale.value) {
        loadFallbackProducts(fallbackLocale.value);
      }
    });
    setTimeout(function () {
      uni.stopPullDownRefresh();
    }, 800);
  });

  onPageScroll(() => {});
</script>

<style></style>

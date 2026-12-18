<!-- 自定义页面：支持装修 -->
<template>
  <s-layout
    :title="state.name"
    navbar="custom"
    :bgStyle="template.page"
    :navbarStyle="template.navigationBar"
    :onShareAppMessage="shareInfo"
    showLeftButton
  >
    <s-shop-state
      v-if="status !== 'ready'"
      :loading="status === 'loading'"
      :error="status === 'error'"
      :title="t(status === 'error' ? '暂时无法刷新商城内容' : '加载中')"
    />
    <template v-else>
    <s-block
      v-for="(item, index) in template.components"
      :key="index"
      :styles="item.property.style"
    >
      <s-block-item :type="item.id" :data="item.property" :styles="item.property.style" />
    </s-block>
    </template>
  </s-layout>
</template>

<script setup>
  import { computed, reactive, ref } from 'vue';
  import sheep from '@/sheep';
  import { getLocale, t } from '@/sheep/i18n';
  import { decoratePage } from '@/sheep/i18n/decoration';
  import { themePage } from '@/sheep/theme';
  import { onLoad, onPageScroll } from '@dcloudio/uni-app';
  import { prepareStorefront } from '@/sheep/request';
  import { storefront, storefrontFailed, storefrontShareBase } from '@/sheep/helper/storefront';
  import {
    jsonObject,
    pageKeyValid,
    storefrontShareUrl,
  } from '@/sheep/helper/storefront-contract.mjs';
  import { h5Url } from '@/sheep/config';
  import DiyApi from '@/sheep/api/promotion/diy';

  const status = ref('loading');
  const activePageKey = ref('');
  const shareInfo = computed(() => {
    if (!storefront.value) {
      return true;
    }
    if (status.value !== 'ready' || !activePageKey.value) {
      return false;
    }
    const params =
      'appKey=' +
      encodeURIComponent(storefront.value.appKey) +
      '&pageKey=' +
      encodeURIComponent(activePageKey.value);
    let base = storefrontShareBase(h5Url).replace(/\/pages\/index\/index(?:[?#].*)?$/, '');
    // #ifdef H5
    base = window.location.origin;
    // #endif
    const link = base
      ? storefrontShareUrl(
          base.replace(/\/$/, '') + '/pages/index/page',
          'pageKey=' + encodeURIComponent(activePageKey.value),
          storefront.value.appKey,
        )
      : '';
    return {
      title: state.name,
      image: '',
      desc: '',
      link,
      query: params,
      forward: { path: '/pages/index/page?' + params },
    };
  });
  const state = reactive({
    name: '',
    components: [],
    navigationBar: {},
    page: {},
  });
  const template = computed(() =>
    themePage(
      decoratePage(state, getLocale(), t),
      sheep.$store('app').template.basic?.tabbar?.themeConfig?.followTheme !== false,
    ),
  );
  onLoad(async (options) => {
    const binding = await prepareStorefront();
    try {
      const scene = {};
      // #ifdef MP
      for (const pair of decodeURIComponent(options.scene || '').split('&')) {
        const [key, value] = pair.split('=');
        if (['appKey', 'pageKey', 'id'].includes(key)) {
          scene[key] = value;
        }
      }
      // #endif
      const appKey = options.appKey ?? scene.appKey;
      const pageKey = options.pageKey ?? scene.pageKey;
      if (
        storefrontFailed.value ||
        (binding && appKey != null && appKey !== binding.appKey) ||
        (!binding && (appKey != null || pageKey != null)) ||
        (binding && !pageKeyValid(pageKey))
      ) {
        status.value = 'error';
        return;
      }
      const reply = binding
        ? await DiyApi.getStorefrontPage(binding.appKey, pageKey)
        : await DiyApi.getDiyPage(options.id ?? scene.id);
      if (reply?.code !== 0 || !reply.data) {
        status.value = 'error';
        return;
      }
      const data = reply.data;
      state.name = data.name;
      const property = jsonObject(data.property);
      state.components = Array.isArray(property?.components) ? property.components : [];
      state.navigationBar = property?.navigationBar;
      state.page = property?.page;
      activePageKey.value = pageKey || '';
      status.value = 'ready';
    } catch {
      status.value = 'error';
    }
  });

  onPageScroll(() => {});
</script>

<style></style>

<!-- 自定义页面：支持装修 -->
<template>
  <s-layout
    :title="state.name"
    navbar="custom"
    :bgStyle="template.page"
    :navbarStyle="template.navigationBar"
    :onShareAppMessage="shareInfo"
    :showLeftButton="!campaignLanding"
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
        :styles="campaignBlockStyle(item)"
      >
        <s-block-item
          :type="item.id"
          :data="item.property"
          :styles="item.property.style"
          :page-key="activePageKey"
          :activity-id="selectedActivityId"
          :refresh-key="activityRevision"
          :page-active="pageActive"
        />
      </s-block>
    </template>
  </s-layout>
</template>

<script setup>
  import { computed, reactive, ref } from 'vue';
  import sheep from '@/sheep';
  import { getLocale, t, waitForMallLocale } from '@/sheep/i18n';
  import { decoratePage } from '@/sheep/i18n/decoration';
  import { themePage } from '@/sheep/theme';
  import { onHide, onLoad, onPageScroll, onShow } from '@dcloudio/uni-app';
  import { prepareStorefront } from '@/sheep/request';
  import { storefrontFailed, storefrontShareBase } from '@/sheep/helper/storefront';
  import {
    jsonObject,
    publishedPageParams,
    storefrontShareUrl,
  } from '@/sheep/helper/storefront-contract.mjs';
  import { h5Url } from '@/sheep/config';
  import { campaignBlockStyle, isCampaignLanding } from '@/sheep/helper/newcomer-activity.mjs';
  import DiyApi from '@/sheep/api/promotion/diy';

  const status = ref('loading');
  const activePageKey = ref('');
  const activeAppKey = ref('');
  const selectedActivityId = ref(null);
  const activityRevision = ref(0);
  const pageActive = ref(true);
  onShow(() => {
    pageActive.value = true;
    activityRevision.value++;
  });
  onHide(() => {
    pageActive.value = false;
  });
  const shareInfo = computed(() => {
    if (!activeAppKey.value || status.value !== 'ready' || !activePageKey.value) {
      return false;
    }
    const params =
      'appKey=' +
      encodeURIComponent(activeAppKey.value) +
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
          activeAppKey.value,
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
  const campaignLanding = computed(() => isCampaignLanding(state.components));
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
        if (['appKey', 'pageKey'].includes(key)) {
          scene[key] = value;
        }
      }
      // #endif
      const appKey = options.appKey ?? scene.appKey;
      const pageKey = options.pageKey ?? scene.pageKey;
      if (!binding) {
        await waitForMallLocale();
      }
      const params = publishedPageParams(
        binding,
        sheep.$store('app').defaultDecorationTenant,
        appKey,
        pageKey,
      );
      if (storefrontFailed.value || !params) {
        status.value = 'error';
        return;
      }
      const reply = await DiyApi.getStorefrontPage(params);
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
      activeAppKey.value = params.appKey || '';
      activePageKey.value = pageKey;
      selectedActivityId.value = options.activityId ?? null;
      status.value = 'ready';
    } catch {
      status.value = 'error';
    }
  });

  onPageScroll(() => {});
</script>

<style></style>

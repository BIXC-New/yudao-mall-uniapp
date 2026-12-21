<template>
  <view v-if="campaign" class="campaign">
    <!-- 首页是一条装修组件；没有活动时不渲染占位。整张卡片通往已发布的独立页。 -->
    <button
      v-if="!listMode"
      class="ss-reset-button campaign-entry"
      :class="{ 'campaign-entry--mosaic': data.layout === 'mosaic' }"
      :aria-label="t('查看{activity}', { activity: campaign.name })"
      hover-class="campaign-pressed"
      @tap="openCampaign"
    >
      <view class="entry-heading">
        <text class="entry-title">{{ campaign.name }}</text>
        <text class="entry-action">{{ t('查看活动') }} <text aria-hidden="true">›</text></text>
      </view>
      <view class="entry-products">
        <view v-for="item in previews" :key="item.skuId" class="entry-product">
          <view class="entry-media">
            <image
              v-if="photo(item)"
              :src="photo(item)"
              mode="aspectFill"
              lazy-load
              @error="onImageError(item)"
            />
            <text v-else aria-hidden="true" class="campaign-placeholder">◇</text>
          </view>
          <text class="entry-price">¥{{ formatCents(item.price) }}</text>
        </view>
      </view>
    </button>

    <!-- 独立页保留所有已配置的 SKU。价格取后端活动报价，不根据原价自行计算。 -->
    <view v-else class="campaign-landing">
      <view class="campaign-hero">
        <view class="hero-copy">
          <text class="hero-title">{{ campaign.name }}</text>
          <template v-if="campaign.newcomerEnabled">
            <text class="hero-price">¥{{ formatCents(campaign.fixedPrice) }}</text>
            <text class="hero-rule">{{ t('活动商品任选一件，每人限一次。') }}</text>
          </template>
          <text v-else-if="endsAt" class="hero-rule">{{
            t('活动至{time}', { time: endsAt })
          }}</text>
        </view>
        <view v-if="heroPhoto" class="hero-media">
          <image :src="heroPhoto" mode="aspectFill" @error="onImageError(heroItem)" />
        </view>
      </view>
      <view class="offer-list" :class="{ 'offer-list--grid': data.listLayout === 'grid' }">
        <view v-for="item in campaign.products" :key="item.skuId" class="offer-row">
          <view class="offer-media">
            <image
              v-if="photo(item)"
              :src="photo(item)"
              mode="aspectFill"
              lazy-load
              @error="onImageError(item)"
            />
            <text v-else aria-hidden="true" class="campaign-placeholder">◇</text>
          </view>
          <view class="offer-copy">
            <text class="offer-name">{{ item.name }}</text>
            <text v-if="item.specName" class="offer-spec">{{ item.specName }}</text>
            <view class="offer-prices">
              <text class="offer-price">¥{{ formatCents(item.price) }}</text>
              <text
                v-if="isQuoteCents(item.originalPrice) && item.originalPrice > item.price"
                class="offer-original"
                >{{ t('原价') }} ¥{{ formatCents(item.originalPrice) }}</text
              >
            </view>
          </view>
          <button
            class="ss-reset-button offer-buy"
            hover-class="campaign-pressed"
            :aria-label="buyLabel(item)"
            :disabled="item.stock < 1 || checking || noticeOpen"
            :aria-disabled="item.stock < 1 || checking || noticeOpen"
            @tap="choose(item)"
          >
            {{ t(item.stock > 0 ? (campaign.newcomerEnabled ? '选购' : '查看商品') : '已售罄') }}
          </button>
        </view>
      </view>
    </view>
  </view>
  <s-shop-state
    v-else-if="listMode"
    :loading="status === 'loading'"
    :error="status === 'error'"
    :title="
      t(
        status === 'loading'
          ? '正在加载商品'
          : status === 'error'
          ? '活动暂时加载不出来'
          : '活动已结束或暂无可选商品',
      )
    "
    :action="status === 'error' ? t('重试') : ''"
    @action="loadCampaign"
  />
</template>

<script setup>
  import { computed, inject, onBeforeUnmount, ref, watch } from 'vue';
  import sheep from '@/sheep';
  import { getLocale, t } from '@/sheep/i18n';
  import ActivityApi from '@/sheep/api/promotion/newcomer-activity';
  import { formatCents, isQuoteCents } from '@/sheep/helper/money.mjs';
  import {
    activityIdValid,
    campaignCheckout,
    campaignPageRoute,
    campaignPreview,
    validCampaign,
  } from '@/sheep/helper/newcomer-activity.mjs';
  import { newcomerSelectionResult } from '@/sheep/helper/newcomer-selection.mjs';
  import { privateSession } from '@/sheep/helper/private-session.mjs';
  import { pageKeyValid } from '@/sheep/helper/storefront-contract.mjs';
  import { storefront, storefrontFailed } from '@/sheep/helper/storefront';
  import { showThemedModal } from '@/sheep/helper/themed-modal.mjs';
  import { showAuthModal } from '@/sheep/hooks/useModal';
  import { usePromotionAudience } from '@/sheep/hooks/usePromotionAudience';
  import { formatDate } from '@/sheep/helper/utils';

  const props = defineProps({
    data: { type: Object, required: true },
    // 页面参数属于已发布页面的运行时上下文，不从可编辑组件属性中读取。
    pageKey: { type: String, default: '' },
    activityId: { type: [Number, String], default: null },
    refreshKey: { type: Number, default: 0 },
    pageActive: { type: Boolean, default: true },
  });
  const listMode = computed(() => props.data.mode === 'list');
  const campaign = ref(null);
  const status = ref('loading');
  const setBlockVisible = inject('setDiyBlockVisible', null);
  watch(
    () => listMode.value || !!campaign.value,
    (show) => {
      setBlockVisible?.(show);
    },
    { immediate: true },
  );
  const badPhotos = ref({});
  const previews = computed(() => campaignPreview(campaign.value, props.data.previewCount));
  const shopper = sheep.$store('user');
  const { scope: promotionScope, current: isCurrentAudience } = usePromotionAudience();
  const modal = sheep.$store('modal');
  const pending = ref(null);
  const checking = ref(false);
  const noticeOpen = ref(false);
  let revision = 0;
  let campaignRead = Promise.resolve();
  let selectionRevision = 0;
  let cancelTimer;
  let disposed = false;

  function photo(item) {
    if (typeof item?.picUrl !== 'string' || badPhotos.value[item.skuId] === item.picUrl) {
      return '';
    }
    return sheep.$url.cdn(item.picUrl);
  }
  const heroItem = computed(() => campaign.value?.products.find((item) => photo(item)));
  const heroPhoto = computed(() => photo(heroItem.value));
  const endsAt = computed(() => {
    const end = campaign.value?.endTime;
    return end && !Number.isNaN(new Date(end).valueOf()) ? formatDate(end, 'YYYY-MM-DD HH:mm') : '';
  });
  function onImageError(item) {
    if (item) {
      badPhotos.value[item.skuId] = item.picUrl;
    }
  }

  function loadCampaign() {
    campaignRead = fetchCampaign();
    return campaignRead;
  }

  async function fetchCampaign() {
    const serial = ++revision;
    const scope = promotionScope.value;
    campaign.value = null;
    badPhotos.value = {};
    status.value = 'loading';
    if (
      scope.unavailable ||
      !props.pageActive ||
      (listMode.value &&
        (!pageKeyValid(props.pageKey) ||
          (props.activityId != null && !activityIdValid(props.activityId))))
    ) {
      status.value = 'empty';
      return;
    }
    try {
      const reply = listMode.value
        ? await ActivityApi.getPage(props.pageKey, props.activityId, scope.sessionEpoch)
        : await ActivityApi.getHome(scope.sessionEpoch);
      if (serial !== revision || disposed || !isCurrentAudience(scope)) {
        return;
      }
      if (reply?.code !== 0) {
        status.value = 'error';
        return;
      }
      campaign.value = validCampaign(
        reply.data,
        listMode.value ? props.pageKey : null,
        listMode.value ? props.activityId : null,
      );
      status.value = campaign.value ? 'ready' : 'empty';
    } catch {
      if (serial === revision && !disposed && isCurrentAudience(scope)) {
        status.value = 'error';
      }
    }
  }
  watch(
    () => [
      listMode.value,
      props.pageKey,
      props.activityId,
      props.refreshKey,
      props.pageActive,
      promotionScope.value,
      getLocale(),
    ],
    loadCampaign,
    { immediate: true },
  );

  function openCampaign() {
    const params = campaignPageRoute(campaign.value, storefront.value?.appKey);
    if (params) {
      sheep.$router.go('/pages/index/page', params);
    }
  }
  function isCurrentPage(choice) {
    return (
      !disposed &&
      props.pageActive &&
      listMode.value &&
      !storefrontFailed.value &&
      props.pageKey === choice.pageKey &&
      storefront.value?.appKey === choice.appKey &&
      storefront.value?.tenantId === choice.tenantId
    );
  }

  function cancelSelection() {
    selectionRevision++;
    pending.value = null;
    checking.value = false;
    noticeOpen.value = false;
    clearTimeout(cancelTimer);
  }

  watch(
    () => [
      props.pageKey,
      props.activityId,
      props.pageActive,
      listMode.value,
      storefront.value?.appKey,
      storefront.value?.tenantId,
      storefrontFailed.value,
    ],
    cancelSelection,
    { flush: 'sync' },
  );

  function showSelectionNotice(outcome) {
    const message = {
      ineligible: '已使用任选资格，或已有待付款的任选活动订单',
      audience: '当前账号不适用此活动',
      changed: '活动或商品已变更，请重新选择',
      unavailable: '活动暂时加载不出来',
    }[outcome];
    if (!message || noticeOpen.value) {
      return;
    }
    noticeOpen.value = true;
    showThemedModal({
      title: t('暂不可参与'),
      content: t(message),
      showCancel: false,
      confirmText: t('知道了'),
      complete: () => {
        noticeOpen.value = false;
      },
    });
  }

  async function confirmChoice(choice) {
    if (checking.value || noticeOpen.value || !isCurrentPage(choice) || !shopper.isLogin) {
      return;
    }
    const session = privateSession();
    const epoch = session.epoch();
    const serial = ++selectionRevision;
    checking.value = true;
    let reply;
    try {
      // 登录后先等待绑定新会话的活动查询，不能沿用游客看到的商品。
      await campaignRead;
      if (serial !== selectionRevision || !isCurrentPage(choice) || !session.valid(epoch)) {
        return;
      }
      const payload = campaignCheckout(campaign.value, choice.skuId);
      if (!payload || String(payload.newcomerActivityId) !== String(choice.activityId)) {
        showSelectionNotice('changed');
        return;
      }
      reply = await ActivityApi.checkEligibility(choice.activityId, choice.skuId, epoch);
    } catch {
      // 请求失败时仍留在活动页；由当前页面给出唯一提示。
      reply = null;
    } finally {
      if (serial === selectionRevision) {
        checking.value = false;
      }
    }
    if (
      serial !== selectionRevision ||
      !isCurrentPage(choice) ||
      !shopper.isLogin ||
      !session.valid(epoch)
    ) {
      return;
    }
    const outcome = newcomerSelectionResult(reply);
    if (outcome === 'eligible') {
      const payload = campaignCheckout(campaign.value, choice.skuId);
      if (payload && String(payload.newcomerActivityId) === String(choice.activityId)) {
        // 已通过本组件的身份、页面与单飞检查，避免首页跳转的 500ms 全局节流吞掉快速选购。
        checking.value = true;
        uni.navigateTo({
          url: '/pages/order/confirm?data=' + encodeURIComponent(JSON.stringify(payload)),
          complete: () => {
            if (serial === selectionRevision) {
              checking.value = false;
            }
          },
        });
      }
      return;
    }
    showSelectionNotice(outcome);
    if (outcome === 'changed' || outcome === 'audience') {
      await loadCampaign();
    }
  }

  function buyLabel(item) {
    return t(campaign.value?.newcomerEnabled ? '选购{product}' : '查看{product}', {
      product: [item.name, item.specName].filter(Boolean).join(' '),
    });
  }

  function choose(item) {
    if (
      checking.value ||
      noticeOpen.value ||
      !listMode.value ||
      !props.pageActive ||
      !campaign.value?.products.includes(item) ||
      item.stock < 1
    ) {
      return;
    }
    if (!campaign.value.newcomerEnabled) {
      sheep.$router.go('/pages/goods/index', { id: item.spuId });
      return;
    }
    const choice = {
      activityId: campaign.value.id,
      skuId: item.skuId,
      pageKey: props.pageKey,
      appKey: storefront.value?.appKey,
      tenantId: storefront.value?.tenantId,
    };
    if (shopper.isLogin) {
      void confirmChoice(choice);
      return;
    }
    // 只在当前页面内暂存此次选择；取消或离开即清除。
    pending.value = choice;
    showAuthModal();
  }

  watch(
    () => [shopper.isLogin, modal.auth],
    ([loggedIn, auth]) => {
      clearTimeout(cancelTimer);
      if (!pending.value || auth || !props.pageActive) {
        return;
      }
      if (!loggedIn) {
        // H5 切换登录方式时会短暂关闭弹窗；确实退出后才清除选择。
        cancelTimer = setTimeout(() => {
          if (!modal.auth && !shopper.isLogin) {
            pending.value = null;
          }
        }, 350);
        return;
      }
      const choice = pending.value;
      pending.value = null;
      void confirmChoice(choice);
    },
    // 活动快照监听先切换到登录后的会话，再恢复游客点选。
    { flush: 'post' },
  );
  onBeforeUnmount(() => {
    setBlockVisible?.(true);
    disposed = true;
    revision++;
    cancelSelection();
  });
</script>

<style lang="scss" scoped>
  .campaign {
    color: var(--ui-TC);
    width: 100%;
    min-width: 0;
  }
  .campaign-entry,
  .campaign-hero,
  .offer-row {
    box-sizing: border-box;
    background: var(--ui-BG);
  }
  .campaign-entry {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    gap: 12px;
    padding: 12px;
    border: 1px solid var(--ui-Line);
    border-radius: 16px;
    background: linear-gradient(108deg, var(--ui-BG-Main-light), transparent 60%), var(--ui-BG);
    text-align: left;
    white-space: normal;
    line-height: 1.3;
  }
  .entry-heading {
    display: flex;
    flex: 1;
    min-width: 0;
    flex-direction: column;
    align-items: flex-start;
    gap: 7px;
  }
  .entry-title,
  .hero-title,
  .offer-name {
    color: var(--ui-TC);
    font-weight: 650;
    overflow-wrap: anywhere;
  }
  .entry-title {
    text-wrap: balance;
    font-size: 17px;
    line-height: 1.25;
  }
  .entry-action {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 13px;
    color: var(--shop-accent-text);
  }
  .entry-products {
    display: flex;
    flex: 0 1 61%;
    justify-content: flex-end;
    min-width: 0;
    gap: 6px;
  }
  .entry-product {
    flex: 0 1 63px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .entry-media,
  .hero-media,
  .offer-media {
    overflow: hidden;
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--ui-BG-2);
    border-radius: 10px;
  }
  .entry-media {
    width: 100%;
    aspect-ratio: 1;
  }
  .entry-media image,
  .hero-media image,
  .offer-media image {
    position: absolute;
    width: 100%;
    height: 100%;
    inset: 0;
  }
  .campaign-placeholder {
    color: var(--ui-TC-2);
    font-size: 17px;
  }
  .entry-price {
    font-size: 13px;
    font-weight: 650;
    margin-top: 4px;
    color: var(--shop-accent-text);
  }
  .campaign-pressed {
    opacity: 0.83;
  }
  .campaign-entry--mosaic {
    display: block;
  }
  .campaign-entry--mosaic .entry-heading {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 12px;
  }
  .campaign-entry--mosaic .entry-products {
    display: grid;
    grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
    gap: 7px;
  }
  .campaign-entry--mosaic .entry-product {
    position: relative;
    min-height: 46px;
  }
  .campaign-entry--mosaic .entry-product:first-child {
    grid-row: span 2;
  }
  .campaign-entry--mosaic .entry-product:only-child {
    grid-column: 1/-1;
  }
  .campaign-entry--mosaic .entry-product:nth-child(4) {
    grid-column: 1/-1;
  }
  .campaign-entry--mosaic .entry-media {
    flex: 1;
    height: 100%;
    min-height: 52px;
    aspect-ratio: auto;
  }
  .campaign-entry--mosaic .entry-price {
    position: absolute;
    left: 7px;
    bottom: 6px;
    margin: 0;
    padding: 2px 7px;
    border-radius: 10px;
    background: var(--ui-BG);
    color: var(--shop-accent-text);
  }
  .campaign-landing {
    max-width: 1060px;
    margin: auto;
  }
  .campaign-hero {
    display: flex;
    align-items: stretch;
    min-height: 140px;
    overflow: hidden;
    gap: 12px;
    padding: 16px;
    border: 1px solid var(--ui-Line);
    border-radius: 18px;
    background: linear-gradient(115deg, var(--ui-BG-Main-light), transparent 85%), var(--ui-BG);
  }
  .hero-copy {
    display: flex;
    flex: 1;
    min-width: 0;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 6px;
  }
  .hero-title {
    font-size: 22px;
    line-height: 1.2;
  }
  .hero-price {
    font-size: 26px;
    font-weight: 700;
    color: var(--shop-accent-text);
  }
  .hero-rule {
    color: var(--ui-TC-1);
    font-size: 14px;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }
  .hero-media {
    align-self: stretch;
    flex: 0 0 29%;
  }
  .offer-list {
    display: grid;
    gap: 9px;
    margin-top: 12px;
  }
  .offer-row {
    display: grid;
    grid-template-columns: 63px minmax(0, 1fr) auto;
    align-items: center;
    gap: 11px;
    padding: 11px;
    border-radius: 14px;
    border: 1px solid var(--ui-Line);
  }
  .offer-media {
    width: 100%;
    aspect-ratio: 1;
  }
  .offer-copy {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .offer-name {
    font-size: 16px;
    line-height: 1.35;
  }
  .offer-spec,
  .offer-original {
    font-size: 13px;
    line-height: 1.3;
    color: var(--ui-TC-2);
    overflow-wrap: anywhere;
  }
  .offer-prices {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 2px 7px;
  }
  .offer-price {
    font-size: 17px;
    color: var(--shop-accent-text);
    font-weight: 650;
  }
  .offer-original {
    text-decoration: line-through;
  }
  .offer-buy {
    padding: 0 11px;
    min-height: 44px;
    border-radius: 12px;
    line-height: 1.2;
    white-space: normal;
    font-size: 14px;
    background: var(--ui-BG-Main);
    color: var(--ui-BG-Main-TC);
  }
  .offer-buy[disabled] {
    background: var(--ui-BG-2);
    color: var(--ui-TC-2);
  }
  .offer-list--grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .offer-list--grid .offer-row {
    grid-template-columns: minmax(0, 1fr);
    align-content: start;
  }
  @media (min-width: 750px) {
    .campaign-entry {
      padding: 17px 22px;
      gap: 24px;
    }
    .entry-title {
      font-size: 25px;
    }
    .entry-products {
      flex-basis: 60%;
      gap: 11px;
    }
    .entry-product {
      flex-basis: 87px;
    }
    .entry-price,
    .entry-action {
      font-size: 15px;
    }
    .campaign-entry--mosaic .entry-media {
      min-height: 95px;
    }
    .campaign-hero {
      min-height: 200px;
      padding: 24px;
    }
    .hero-copy {
      gap: 10px;
    }
    .hero-title {
      font-size: 34px;
    }
    .hero-rule {
      font-size: 16px;
    }
    .hero-media {
      flex-basis: 33%;
    }
    .offer-row {
      grid-template-columns: 90px minmax(0, 1fr) auto;
      padding: 16px;
      gap: 18px;
    }
    .offer-name {
      font-size: 19px;
    }
    .offer-buy {
      min-width: 75px;
    }
    .offer-list--grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
</style>

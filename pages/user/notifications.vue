<template>
  <s-layout :title="t('消息中心')">
    <!-- #ifdef H5 -->
    <s-web-account current="/pages/user/notifications">
      <!-- #endif -->
      <view class="inbox">
        <view class="inbox-tools">
          <text
            >{{ t('未读') }}<text v-if="unread !== null"> · {{ unread }}</text></text
          >
          <button
            class="ss-reset-button inbox-action"
            :disabled="working || !unread"
            @tap="markAll"
          >
            {{ t('全部标为已读') }}
          </button>
        </view>
        <view v-for="item in messages" :key="item.id" class="inbox-row">
          <view class="inbox-meta">
            <text v-if="!item.readStatus" class="inbox-unread">{{ t('未读') }}</text>
            <text>{{ formatDate(item.createTime, 'YYYY-MM-DD HH:mm') }}</text>
          </view>
          <text class="inbox-text">{{ contentFor(item) }}</text>
          <view class="inbox-links">
            <button
              v-if="destination(item)"
              class="ss-reset-button inbox-action"
              :disabled="working"
              @tap="open(item)"
            >
              {{ t('查看详情') }}
            </button>
            <button
              v-if="!item.readStatus"
              class="ss-reset-button inbox-action"
              :disabled="working"
              @tap="mark(item)"
            >
              {{ t('标为已读') }}
            </button>
          </view>
        </view>
        <view v-if="loading" class="inbox-empty" role="status">{{ t('加载中') }}</view>
        <view v-else-if="loadError" class="inbox-empty">
          <button class="ss-reset-button inbox-action" @tap="load(messages.length === 0)">{{
            t('重试')
          }}</button>
        </view>
        <view v-else-if="messages.length === 0" class="inbox-empty">{{ t('暂无消息') }}</view>
        <view v-else-if="hasMore" class="inbox-empty">
          <button class="ss-reset-button inbox-action" @tap="load(false)">{{
            t('加载更多')
          }}</button>
        </view>
      </view>
      <!-- #ifdef H5 -->
    </s-web-account>
    <!-- #endif -->
  </s-layout>
</template>

<script setup>
  import { ref } from 'vue';
  import { onShow, onHide } from '@dcloudio/uni-app';
  import { getLocale, t } from '@/sheep/i18n';
  import sheep from '@/sheep';
  import NotifyApi from '@/sheep/api/member/notify-message';
  import {
    destination,
    lifecycleLabel,
    mergeNotifications,
    positiveId,
  } from '@/sheep/helper/member-notify.mjs';
  import { formatDate } from '@/sheep/helper/utils';

  function contentFor(item) {
    const label = lifecycleLabel(item.templateCode);
    return label && getLocale() !== 'zh-CN'
      ? t(label)
      : item.templateContent || (label && t(label)) || '';
  }

  const messages = ref([]);
  const unread = ref(null);
  const hasMore = ref(false);
  const loading = ref(false);
  const loadError = ref(false);
  const working = ref(false);
  const size = 20;
  let page = 1;
  let generation = 0;

  async function refreshCount(current) {
    const result = await NotifyApi.unreadCount().catch(() => null);
    if (current === generation && result?.code === 0) {
      unread.value = Math.max(0, Number(result.data) || 0);
    }
  }
  async function load(reset) {
    if (!reset && loading.value) {
      return;
    }
    const current = reset ? ++generation : generation;
    if (reset) {
      page = 1;
      messages.value = [];
      unread.value = null;
      hasMore.value = false;
    }
    loading.value = true;
    loadError.value = false;
    if (reset) {
      void refreshCount(current);
    }
    try {
      const result = await NotifyApi.page(page, size);
      if (current !== generation) {
        return;
      }
      const list = result?.data?.list;
      if (result?.code !== 0 || !Array.isArray(list)) {
        throw new Error();
      }
      messages.value = mergeNotifications(messages.value, list);
      hasMore.value = list.length === size && page * size < Number(result.data.total);
      page += 1;
    } catch {
      if (current === generation) {
        loadError.value = true;
      }
    } finally {
      if (current === generation) {
        loading.value = false;
      }
    }
  }
  async function mark(item) {
    if (working.value || item?.readStatus || !positiveId(item?.id)) {
      return;
    }
    working.value = true;
    const current = generation;
    try {
      const result = await NotifyApi.read(positiveId(item.id));
      if (current !== generation) {
        return;
      }
      if (result?.code !== 0) {
        throw new Error();
      }
      messages.value = messages.value.map((row) =>
        row.id === item.id ? { ...row, readStatus: true } : row,
      );
      await refreshCount(current);
    } catch {
      if (current === generation) {
        sheep.$helper.toast(t('操作失败，请稍后再试'));
      }
    } finally {
      working.value = false;
    }
  }
  async function markAll() {
    if (working.value) {
      return;
    }
    working.value = true;
    const current = generation;
    try {
      const result = await NotifyApi.readAll();
      if (current !== generation) {
        return;
      }
      if (result?.code !== 0) {
        throw new Error();
      }
      await load(true);
    } catch {
      if (current === generation) {
        sheep.$helper.toast(t('操作失败，请稍后再试'));
      }
    } finally {
      working.value = false;
    }
  }
  function open(item) {
    const target = destination(item);
    // 查看关联业务对象时，失败或已改派的通知不应被标为已读。
    if (target) {
      sheep.$router.go(target.path, { id: target.id });
    }
  }
  onShow(() => load(true));
  onHide(() => {
    generation += 1;
  });
</script>

<style lang="scss" scoped>
  .inbox {
    margin: 12px;
    color: var(--ui-TC);
    background: var(--ui-BG);
    border: 1px solid var(--ui-Line);
    border-radius: 14px;
    overflow-wrap: anywhere;
  }
  .inbox-tools,
  .inbox-row,
  .inbox-empty {
    padding: 16px;
  }
  .inbox-tools {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
  }
  .inbox-row {
    border-top: 1px solid var(--ui-Line);
  }
  .inbox-links,
  .inbox-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }
  .inbox-meta {
    justify-content: space-between;
    color: var(--ui-TC-2);
    font-size: 14px;
  }
  .inbox-text {
    display: block;
    white-space: pre-wrap;
    line-height: 1.55;
    margin-block: 8px;
  }
  .inbox-unread {
    color: var(--shop-accent-text, var(--ui-BG-Main));
    font-weight: 650;
  }
  .inbox-empty {
    text-align: center;
  }
  .inbox-action {
    padding: 8px 14px;
    min-height: 40px;
    margin: 0;
    border-radius: 8px;
    color: var(--ui-TC);
    background: var(--ui-BG-2);
    line-height: 1.4;
    white-space: normal;
    &[disabled] {
      color: var(--ui-Disabled-TC);
    }
  }
  @media (min-width: 920px) {
    .web-storefront .inbox {
      margin: 0;
    }
    .web-storefront .inbox-tools,
    .web-storefront .inbox-row,
    .web-storefront .inbox-empty {
      padding: 20px 24px;
    }
  }
</style>

<template>
  <!-- #ifdef H5 -->
  <view ref="anchor" class="themed-dialog-anchor" aria-hidden="true" />
  <!-- #endif -->
  <su-popup
    :show="Boolean(dialog)"
    type="center"
    round="16"
    static-content
    :isMaskClick="false"
    :zIndex="10110"
    backgroundColor="var(--ui-BG)"
    @close="close"
  >
    <view
      v-if="dialog"
      ref="panel"
      class="themed-dialog"
      role="dialog"
      aria-modal="true"
      :aria-label="dialog.title || t('提示')"
    >
      <view v-if="dialog.title" class="themed-dialog__title">{{ dialog.title }}</view>
      <text v-if="dialog.content" class="themed-dialog__content">{{ dialog.content }}</text>
      <view class="themed-dialog__actions">
        <button
          v-if="dialog.showCancel !== false"
          class="ss-reset-button themed-dialog__cancel"
          tabindex="0"
          @tap="finish(false)"
          >{{ dialog.cancelText || t('取消') }}</button
        >
        <button class="ss-reset-button themed-dialog__confirm" tabindex="0" @tap="finish(true)">{{
          dialog.confirmText || t('确定')
        }}</button>
      </view>
    </view>
  </su-popup>
</template>

<script setup>
  import { onHide, onShow } from '@dcloudio/uni-app';
  import { nextTick, onMounted, onBeforeUnmount, shallowRef, ref, watch } from 'vue';
  import { t } from '@/sheep/i18n';
  import {
    activeModalPage,
    registerModalHost,
    createModalQueue,
    isActiveModalHost,
  } from '@/sheep/helper/themed-modal.mjs';

  const dialog = shallowRef(null);
  const panel = ref(null);
  const queue = createModalQueue((value) => {
    dialog.value = value;
  });
  let page = activeModalPage();
  let unregister;

  // #ifdef H5
  const anchor = ref(null);
  const routePath = () =>
    (location.hash.startsWith('#/') ? location.hash.slice(1) : location.pathname).split('?')[0];
  const route = routePath();
  function visibleHost() {
    const node = anchor.value?.$el ?? anchor.value;
    const pageRoot = node?.closest('uni-page');
    return Boolean(pageRoot?.getClientRects().length && routePath() === route);
  }
  let opener;
  const visibleActions = () => {
    const match = panel.value?.$el ?? panel.value;
    return match ? [...match.querySelectorAll('.themed-dialog__actions .ss-reset-button')] : [];
  };
  function guardKeys(event) {
    if (!dialog.value || !isActiveModalHost(queue.enqueue)) {
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    const actions = visibleActions();
    if (event.key === 'Enter' || event.key === ' ') {
      if (!actions.includes(document.activeElement)) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) {
        document.activeElement.click();
      }
      return;
    }
    if (event.key !== 'Tab') {
      return;
    }
    if (!actions.length) {
      return;
    }
    event.preventDefault();
    const current = actions.indexOf(document.activeElement);
    const next =
      current < 0
        ? event.shiftKey
          ? actions.length - 1
          : 0
        : (current + (event.shiftKey ? -1 : 1) + actions.length) % actions.length;
    actions[next].focus();
  }
  watch(dialog, async (value, previous) => {
    if (!previous && value) {
      opener = document.activeElement;
    }
    if (!value) {
      if (isActiveModalHost(queue.enqueue) && opener?.isConnected) {
        opener.focus();
      }
      opener = null;
      return;
    }
    await nextTick();
    setTimeout(() => {
      if (dialog.value === value && isActiveModalHost(queue.enqueue)) {
        visibleActions()[0]?.focus();
      }
    }, 50);
  });
  // #endif

  function registerActivePage() {
    const current = activeModalPage();
    if (current == null || (unregister && page === current)) {
      return;
    }
    unregister?.();
    page = current;
    // #ifdef H5
    unregister = registerModalHost(page, queue.enqueue, visibleHost);
    // #endif
    // #ifndef H5
    unregister = registerModalHost(page, queue.enqueue);
    // #endif
  }

  onMounted(() => {
    registerActivePage();
    // #ifdef H5
    document.addEventListener('keydown', guardKeys, true);
    // #endif
  });
  onShow(registerActivePage);
  onHide(() => queue.abandon());
  onBeforeUnmount(() => {
    // #ifdef H5
    document.removeEventListener('keydown', guardKeys, true);
    // #endif
    unregister?.();
    queue.abandon();
  });

  function finish(confirm) {
    if (!isActiveModalHost(queue.enqueue)) {
      queue.abandon();
      return;
    }
    queue.finish(confirm);
  }
  function close() {
    if (dialog.value?.showCancel !== false) {
      finish(false);
    }
  }
</script>

<style lang="scss" scoped>
  .themed-dialog-anchor {
    position: absolute;
    width: 0;
    height: 0;
    pointer-events: none;
  }
  .themed-dialog {
    width: 342px;
    max-width: calc(100vw - 32px);
    padding: 20px;
    box-sizing: border-box;
    border: 1px solid var(--ui-Line, var(--ui-Border));
    border-radius: 16px;
    background: var(--ui-BG);
    color: var(--ui-TC);
    font-size: 15px;
    line-height: 1.55;
    overflow-wrap: anywhere;
  }
  .themed-dialog__title {
    font-size: 19px;
    font-weight: 650;
    margin-bottom: 8px;
  }
  .themed-dialog__content {
    display: block;
    white-space: pre-wrap;
  }
  .themed-dialog__actions {
    margin-top: 20px;
    display: flex;
    gap: 10px;
  }
  .themed-dialog__actions .ss-reset-button {
    flex: 1 1 0;
    min-width: 0;
    min-height: 44px;
    padding: 8px 10px;
    border-radius: 9px;
    font-size: 15px;
    line-height: 1.35;
    white-space: normal;
    &:focus-visible {
      outline: 2px solid var(--shop-accent-text, var(--ui-TC));
      outline-offset: 2px;
    }
  }
  .themed-dialog__cancel {
    background: var(--ui-BG-2);
    color: var(--ui-TC);
  }
  .themed-dialog__confirm {
    background: var(--ui-BG-Main);
    color: var(--shop-action-text, var(--ui-BG-Main-TC));
  }
</style>

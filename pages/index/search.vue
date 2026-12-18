<template>
  <s-layout :title="t('搜索')">
    <view class="shop-search">
      <view class="shop-search__field">
        <text class="cicon-search" aria-hidden="true" />
        <input
          v-model="keyword"
          class="shop-search__input"
          confirm-type="search"
          :maxlength="80"
          :placeholder="t('请输入关键字')"
          placeholder-class="shop-search-placeholder"
          :aria-label="t('搜索商品')"
          :focus="true"
          @confirm="onSearch($event.detail.value)"
        />
        <button
          v-if="keyword"
          class="ss-reset-button shop-search__clear"
          :aria-label="t('清除关键词')"
          hover-class="shop-search__press"
          @tap="keyword = ''"
          >×</button
        >
      </view>
      <button
        class="ss-reset-button shop-search__submit"
        :disabled="!keyword.trim()"
        hover-class="shop-search__press"
        @tap="onSearch(keyword)"
        >{{ t('搜索') }}</button
      >
      <view v-if="history.length" class="shop-search__history">
        <view class="shop-search__heading">
          <text>{{ t('搜索历史') }}</text>
          <button
            class="ss-reset-button shop-search__remove"
            hover-class="shop-search__press"
            @tap="clearHistory"
          >
            {{ t('清除搜索历史') }}
          </button>
        </view>
        <view class="shop-search__tags">
          <button
            v-for="item in history"
            :key="item"
            class="ss-reset-button shop-search__tag"
            hover-class="shop-search__press"
            @tap="onSearch(item)"
            >{{ item }}</button
          >
        </view>
      </view>
    </view>
  </s-layout>
</template>

<script setup>
  import { showThemedModal } from '@/sheep/helper/themed-modal.mjs';
  import { ref } from 'vue';
  import { onLoad } from '@dcloudio/uni-app';
  import { t } from '@/sheep/i18n';
  import sheep from '@/sheep';

  const keyword = ref('');
  const history = ref([]);

  function onSearch(value) {
    const term = String(value || '').trim();
    if (!term) {
      return;
    }
    history.value = [term, ...history.value.filter((entry) => entry !== term)].slice(0, 10);
    try {
      uni.setStorageSync('searchHistory', history.value);
    } catch {
      /* still allow navigation */
    }
    sheep.$router.go('/pages/goods/list', { keyword: encodeURIComponent(term) });
  }

  function clearHistory() {
    showThemedModal({
      title: t('提示'),
      content: t('确认清除搜索历史吗？'),
      success: ({ confirm }) => {
        if (!confirm) {
          return;
        }
        history.value = [];
        try {
          uni.removeStorageSync('searchHistory');
        } catch {
          /* current view is cleared */
        }
      },
    });
  }

  onLoad(() => {
    try {
      const initial = uni.getStorageSync('searchHistory');
      if (Array.isArray(initial)) {
        history.value = [
          ...new Set(initial.filter((value) => typeof value === 'string' && value.trim())),
        ].slice(0, 10);
      }
    } catch {
      /* history is optional */
    }
  });
</script>

<style lang="scss" scoped>
  .shop-search {
    padding: 18rpx var(--page-gutter, 32rpx) 28rpx;
  }
  .shop-search__field {
    display: flex;
    align-items: center;
    gap: 12rpx;
    min-height: 50px;
    padding: 0 16rpx;
    border: 1px solid var(--ui-Input-Border);
    border-radius: 22rpx;
    background: var(--ui-BG);
    color: var(--shop-accent-text);
  }
  .shop-search__input {
    flex: 1;
    min-width: 0;
    min-height: 44px;
    font-size: 29rpx;
    color: var(--ui-TC);
  }
  .shop-search-placeholder {
    color: var(--ui-Placeholder);
  }
  .shop-search__clear {
    min-width: 44px;
    min-height: 44px;
    color: var(--ui-TC-2);
    font-size: 38rpx;
  }
  .shop-search__submit {
    margin-top: 14rpx;
    width: 100%;
    min-height: 44px;
    background: var(--ui-BG-Main);
    color: var(--shop-action-text);
    border-radius: 20rpx;
    font-size: 28rpx;
    font-weight: 650;
  }
  .shop-search__submit[disabled] {
    color: var(--ui-Disabled-TC) !important;
    background-color: var(--ui-BG-2) !important;
  }
  .shop-search__history {
    margin-top: 28rpx;
  }
  .shop-search__heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14rpx;
    color: var(--ui-TC);
    font-size: 31rpx;
    font-weight: 650;
  }
  .shop-search__remove {
    min-height: 44px;
    color: var(--shop-accent-text);
    font-size: 25rpx;
    white-space: normal;
    text-align: right;
    line-height: 1.25;
  }
  .shop-search__tags {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 13rpx;
  }
  .shop-search__tag {
    max-width: 100%;
    min-height: 44px;
    padding: 6rpx 20rpx;
    color: var(--ui-TC);
    border: 1px solid var(--ui-Line);
    border-radius: 18rpx;
    background: var(--ui-BG);
    font-size: 27rpx;
    line-height: 1.25;
    white-space: normal;
    overflow-wrap: anywhere;
    word-break: break-word;
  }
  .shop-search__press {
    opacity: 0.74;
  }
</style>

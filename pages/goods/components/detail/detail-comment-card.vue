<!-- 商品评论的卡片 -->
<template>
  <view class="detail-comment-card bg-white">
    <view class="card-header ss-flex ss-col-center ss-row-between">
      <view class="ss-flex ss-col-center">
        <view class="line"></view>
        <view class="title ss-m-l-20 ss-m-r-10">{{ t('评价') }}</view>
        <view v-if="state.status === 'ready'" class="des">({{ state.total }})</view>
      </view>
      <view
        class="ss-flex ss-col-center"
        @tap="sheep.$router.go('/pages/goods/comment/list', { id: goodsId })"
        v-if="state.status === 'ready' && state.commentList.length > 0"
      >
        <button class="ss-reset-button more-btn">{{ t('查看全部') }}</button>
        <text class="cicon-forward" />
      </view>
      <button
        v-else-if="state.status === 'failed'"
        class="ss-reset-button more-btn"
        @tap="getComment"
      >
        {{ t('重试') }}
      </button>
    </view>
    <!-- 评论列表 -->
    <view class="card-content">
      <view class="comment-box" v-for="item in state.commentList" :key="item.id">
        <comment-item :item="item" />
      </view>
      <s-empty
        v-if="state.status === 'ready' && state.commentList.length === 0"
        paddingTop="0"
        icon="/static/comment-empty.png"
        :text="t('期待您的第一个评价')"
      />
    </view>
  </view>
</template>

<script setup>
  import { t } from '@/sheep/i18n';
  import { reactive, watch, onBeforeUnmount } from 'vue';
  import sheep from '@/sheep';
  import CommentApi from '@/sheep/api/product/comment';
  import commentItem from './comment-item.vue';

  const emit = defineEmits(['loaded']);
  const props = defineProps({
    active: Boolean,
    goodsId: {
      type: [Number, String],
      default: 0,
    },
  });

  const state = reactive({
    status: 'idle',
    commentList: [], // 评论列表，只展示最近的 3 条
    total: 0, // 总评论数
  });

  let request = 0;
  async function getComment() {
    if (!props.active || !props.goodsId || state.status === 'loading' || state.status === 'ready') {
      return;
    }
    const current = ++request;
    state.status = 'loading';
    try {
      const response = await CommentApi.getCommentPage(props.goodsId, 1, 3, 0);
      if (current !== request) {
        return;
      }
      if (response?.code !== 0 || !Array.isArray(response.data?.list)) {
        throw new Error('comments');
      }
      state.commentList = response.data.list;
      state.total = response.data.total;
      state.status = 'ready';
    } catch {
      if (current === request) {
        state.status = 'failed';
      }
    } finally {
      if (current === request) {
        emit('loaded');
      }
    }
  }

  watch(
    () => [props.goodsId, props.active],
    ([id, active], previous) => {
      if (id !== previous?.[0]) {
        request++;
        state.status = 'idle';
        state.commentList = [];
        state.total = 0;
      }
      if (active) {
        void getComment();
      }
    },
    { immediate: true },
  );
  onBeforeUnmount(() => request++);
</script>

<style lang="scss" scoped>
  .detail-comment-card {
    margin: 0 32rpx 24rpx;
    padding: 28rpx 28rpx 0;
    border-radius: var(--lux-radius, 24rpx);
    .card-header {
      .line {
        width: 6rpx;
        height: 30rpx;
        background: linear-gradient(180deg, var(--ui-BG-Main) 0%, var(--ui-BG-Main-gradient) 100%);
        border-radius: 3rpx;
      }

      .title {
        font-size: 30rpx;
        font-weight: bold;
        line-height: normal;
        color: var(--ui-TC, #303030);
      }

      .des {
        font-size: 24rpx;
        color: var(--ui-TC-2, #777777);
      }

      .more-btn {
        font-size: 24rpx;
        color: var(--shop-accent-text, var(--ui-BG-Main));
        line-height: normal;
      }

      .cicon-forward {
        font-size: 24rpx;
        line-height: normal;
        color: var(--shop-accent-text, var(--ui-BG-Main));
        margin-top: 4rpx;
      }
    }
  }
  .comment-box {
    padding: 36rpx 0;
    border-bottom: 1px solid var(--ui-Border, #eeeeee);
    &:last-child {
      border: none;
    }
  }
</style>

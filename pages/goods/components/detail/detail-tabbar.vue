<!-- 商品详情的底部导航 -->
<template>
  <su-fixed bottom placeholder :bgStyles="{ background: 'var(--ui-BG)' }">
    <view class="ui-tabbar-box">
      <view class="ui-tabbar ss-flex ss-col-center ss-row-between">
        <view
          v-if="collectIcon"
          class="detail-tabbar-item ss-flex ss-flex-col ss-row-center ss-col-center"
          @tap="onFavorite"
        >
          <block v-if="modelValue.favorite">
            <text class="item-icon cicon-favorite" />
            <view class="item-title">{{ t('已收藏') }}</view>
          </block>
          <block v-else>
            <text class="item-icon cicon-favorite-o" />
            <view class="item-title">{{ t('收藏') }}</view>
          </block>
        </view>
        <view
          v-if="serviceIcon"
          class="detail-tabbar-item ss-flex ss-flex-col ss-row-center ss-col-center"
          @tap="onChat"
        >
          <text class="item-icon cicon-headset" />
          <view class="item-title">{{ t('客服') }}</view>
        </view>
        <view
          v-if="shareIcon"
          class="detail-tabbar-item ss-flex ss-flex-col ss-row-center ss-col-center"
          @tap="showShareModal"
        >
          <text class="item-icon cicon-share-line-o" />
          <view class="item-title">{{ t('分享') }}</view>
        </view>
        <slot></slot>
      </view>
    </view>
  </su-fixed>
</template>

<script setup>
  import { t } from '@/sheep/i18n';
  /**
   *
   * 底部导航
   *
   * @property {String} bg 			 			- 背景颜色Class
   * @property {String} ui 			 			- 自定义样式Class
   * @property {Boolean} noFixed 		 			- 是否定位
   * @property {Boolean} topRadius 		 		- 上圆角
   */
  import { reactive } from 'vue';
  import sheep from '@/sheep';
  import { showShareModal } from '@/sheep/hooks/useModal';
  import FavoriteApi from '@/sheep/api/product/favorite';

  // 数据
  const state = reactive({});

  // 接收参数
  const props = defineProps({
    modelValue: {
      type: Object,
      default() {},
    },
    bg: {
      type: String,
      default: 'bg-white',
    },
    bgStyles: {
      type: Object,
      default() {},
    },
    ui: {
      type: String,
      default: '',
    },

    noFixed: {
      type: Boolean,
      default: false,
    },
    topRadius: {
      type: Number,
      default: 0,
    },
    collectIcon: {
      type: Boolean,
      default: true,
    },
    serviceIcon: {
      type: Boolean,
      default: true,
    },
    shareIcon: {
      type: Boolean,
      default: true,
    },
  });

  async function onFavorite() {
    // 情况一：取消收藏
    if (props.modelValue.favorite) {
      const { code } = await FavoriteApi.deleteFavorite(props.modelValue.id);
      if (code !== 0) {
        return;
      }
      sheep.$helper.toast(t('取消收藏'));
      props.modelValue.favorite = false;
      // 情况二：添加收藏
    } else {
      const { code } = await FavoriteApi.createFavorite(props.modelValue.id);
      if (code !== 0) {
        return;
      }
      sheep.$helper.toast(t('收藏成功'));
      props.modelValue.favorite = true;
    }
  }

  const onChat = () => {
    sheep.$router.go('/pages/chat/index', {
      spuId: props.modelValue.id,
    });
  };
</script>

<style lang="scss" scoped>
  .ui-tabbar-box {
    border-top: 1px solid var(--ui-Line);
    background: var(--ui-BG);
  }
  .ui-tabbar {
    display: flex;
    align-items: center;
    min-height: 59px;
    padding: 5px 0;
    box-sizing: border-box;
  }
  .ui-tabbar .detail-tabbar-item {
    flex: 0 0 87rpx;
    min-width: 44px;
    min-height: 44px;
    box-sizing: border-box;
    padding: 0 4rpx;
  }
  .item-icon {
    font-size: 36rpx;
    line-height: 1;
    color: var(--shop-accent-text);
  }
  .item-title {
    font-size: 20rpx;
    line-height: 1.15;
    font-weight: 550;
    text-align: center;
    color: var(--ui-TC-2);
    margin-top: 6rpx;
    overflow-wrap: anywhere;
  }
</style>

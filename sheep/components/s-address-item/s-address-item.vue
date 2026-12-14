<!-- 地址卡片 -->
<template>
  <view
    class="address-item ss-flex ss-row-between ss-col-center"
    :class="[{ 'border-bottom': props.hasBorderBottom }]"
  >
    <view class="item-left" v-if="!isEmpty(props.item)">
      <view class="area-text ss-flex ss-col-center">
        <uni-tag
          class="ss-m-r-10"
          size="small"
          custom-style="background-color: var(--ui-BG-Main); border-color: var(--ui-BG-Main); color: var(--ui-BG-Main-TC, #fff);"
          v-if="props.item.defaultStatus"
          :text="t('默认')"
        />
        {{ props.item.areaName }}
      </view>
      <view class="address-text">
        {{ props.item.detailAddress }}
      </view>
      <view class="person-text"> {{ props.item.name }} {{ props.item.mobile }} </view>
    </view>
    <view v-else>
      <view class="address-text ss-m-b-10">{{ t('请选择收货地址') }}</view>
    </view>
    <slot>
      <button class="ss-reset-button edit-btn" :aria-label="t('编辑')" @tap.stop="onEdit">
        <text>{{ t('编辑') }}</text>
      </button>
    </slot>
  </view>
</template>

<script setup>
  import { t } from '@/sheep/i18n';
  /**
   * 基础组件 - 地址卡片
   *
   * @param {String}  icon = _icon-edit    - icon
   *
   * @event {Function()} click			 - 点击
   * @event {Function()} actionClick		 - 点击工具栏
   *
   * @slot 								 - 默认插槽
   */
  import sheep from '@/sheep';
  import { isEmpty } from '@/sheep/helper/lodash';
  const props = defineProps({
    item: {
      type: Object,
      default() {},
    },
    hasBorderBottom: {
      type: Boolean,
      defult: true,
    },
  });

  const onEdit = () => {
    sheep.$router.go('/pages/user/address/edit', {
      id: props.item.id,
    });
  };
</script>

<style lang="scss" scoped>
  .address-item {
    padding: 24rpx 30rpx;

    .item-left {
      flex: 1;
      min-width: 0;
      margin-right: 16rpx;
      word-break: normal;
      overflow-wrap: anywhere;
    }

    .area-text {
      font-size: 26rpx;
      font-weight: 400;
      color: var(--ui-TC-2, #777777);
    }

    .address-text {
      font-size: 32rpx;
      font-weight: 500;
      color: var(--ui-TC, #303030);
      line-height: 48rpx;
    }

    .person-text {
      font-size: 28rpx;
      font-weight: 400;
      color: var(--ui-TC-2, #777777);
    }
  }

  .edit-btn {
    min-width: 44px;
    min-height: 44px;
    padding-inline: 14rpx;
    font-size: 26rpx;
    font-weight: 500;
    color: var(--shop-accent-text, var(--ui-TC));
    background: var(--ui-BG-2);
    border-radius: 20rpx;
    line-height: 1.3;
  }
</style>

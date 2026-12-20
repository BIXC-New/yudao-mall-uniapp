<!-- 下单界面，收货地址 or 自提门店的选择组件 -->
<template>
  <view class="allAddress" :style="state.isPickUp ? '' : 'padding-top:10rpx;'">
    <view v-if="state.isLocal" class="local-nav">
      <view
        v-for="type in state.deliveryOptions"
        :key="type.type"
        class="local-nav-item"
        :class="{ selected: state.deliveryType === type.type }"
        @tap="switchDeliveryType(type.type)"
      >
        {{ type.name }}
      </view>
    </view>
    <view v-else class="nav flex flex-wrap">
      <view
        class="item font-color"
        :class="state.deliveryType === 1 ? 'on' : 'on2'"
        @tap="switchDeliveryType(1)"
        v-if="state.isPickUp"
      >
        <text class="delivery-label">{{ t('快递配送') }}</text>
      </view>
      <view
        class="item font-color"
        :class="state.deliveryType === 2 ? 'on' : 'on2'"
        @tap="switchDeliveryType(2)"
        v-if="state.isPickUp"
      >
        <text class="delivery-label">{{ t('到店自提') }}</text>
      </view>
    </view>
    <!-- 情况一：收货地址的选择 -->
    <view
      class="address flex flex-wrap flex-center ss-row-between"
      @tap="onSelectAddress"
      v-if="state.deliveryType === 1 || state.deliveryType === 3"
      :style="state.isPickUp ? '' : 'border-top-left-radius: 14rpx;border-top-right-radius: 14rpx;'"
    >
      <view class="addressCon" v-if="state.addressInfo.name">
        <view class="name"
          >{{ state.addressInfo.name }}
          <text class="phone">{{ state.addressInfo.mobile }}</text>
        </view>
        <view class="flex flex-wrap">
          <text class="default font-color" v-if="state.addressInfo.defaultStatus">{{
            t('[默认]')
          }}</text>
          <text class="address-copy">
            {{ state.addressInfo.areaName }} {{ state.addressInfo.detailAddress }}
          </text>
        </view>
      </view>
      <view class="addressCon" v-else>
        <view class="setaddress">{{ t('设置收货地址') }}</view>
      </view>
      <view class="iconfont">
        <view class="ss-rest-button">
          <text class="_icon-forward" />
        </view>
      </view>
    </view>
    <!-- 情况二：门店的选择 -->
    <view
      class="address flex flex-wrap flex-center ss-row-between"
      v-if="state.deliveryType === 2"
      @tap="onSelectAddress"
    >
      <view class="addressCon" v-if="state.pickUpInfo.name">
        <view class="name"
          >{{ state.pickUpInfo.name }}
          <text class="phone">{{ state.pickUpInfo.phone }}</text>
        </view>
        <view class="address-copy">
          {{ state.pickUpInfo.areaName }}{{ ', ' + state.pickUpInfo.detailAddress }}
        </view>
      </view>
      <view class="addressCon" v-else>
        <view class="setaddress">{{ t('选择自提门店') }}</view>
      </view>
      <view class="iconfont">
        <view class="ss-rest-button">
          <text class="_icon-forward" />
        </view>
      </view>
    </view>
    <view class="line">
      <image :src="sheep.$url.static('/static/img/shop/line.png')" />
    </view>
  </view>
</template>

<script setup>
  import { t } from '@/sheep/i18n';
  import { computed } from 'vue';
  import sheep from '@/sheep';
  import { isEmpty } from '@/sheep/helper/lodash';

  const props = defineProps({
    modelValue: {
      type: Object,
      default() {},
    },
    disabled: { type: Boolean, default: false },
  });
  const emits = defineEmits(['update:modelValue']);

  // computed 解决父子组件双向数据同步
  const state = computed({
    get() {
      return new Proxy(props.modelValue, {
        set(obj, name, val) {
          emits('update:modelValue', {
            ...obj,
            [name]: val,
          });
          return true;
        },
      });
    },
    set(val) {
      emits('update:modelValue', val);
    },
  });

  // 选择地址
  function onSelectAddress() {
    if (props.disabled) {
      return;
    }
    let emitName = 'SELECT_ADDRESS';
    let addressPage = '/pages/user/address/list?type=select';
    if (state.value.deliveryType === 2) {
      emitName = 'SELECT_PICK_UP_INFO';
      addressPage = '/pages/user/goods_details_store/index';
    }
    uni.$once(emitName, (e) => {
      changeConsignee(e.addressInfo);
    });
    sheep.$router.go(addressPage);
  }

  // 更改收货人地址&计算订单信息
  async function changeConsignee(addressInfo = {}) {
    if (!isEmpty(addressInfo)) {
      if (state.value.deliveryType === 1 || state.value.deliveryType === 3) {
        state.value.addressInfo = addressInfo;
      }
      if (state.value.deliveryType === 2) {
        state.value.pickUpInfo = addressInfo;
      }
    }
  }

  // 收货方式切换
  const switchDeliveryType = (type) => {
    if (!props.disabled) {
      state.value.deliveryType = type;
    }
  };
</script>

<style scoped lang="scss">
  .local-nav {
    display: flex;
    background: var(--ui-BG);
    border-radius: 14rpx 14rpx 0 0;
  }

  .local-nav-item {
    flex: 1;
    padding: 22rpx 0;
    color: var(--ui-TC-1);
    text-align: center;
    border-bottom: 4rpx solid transparent;
  }

  .local-nav-item.selected {
    color: var(--shop-accent-text, var(--ui-BG-Main));
    border-bottom-color: currentColor;
    font-weight: 600;
  }

  .allAddress {
    padding: 24rpx var(--page-gutter, 30rpx);
    box-sizing: border-box;
  }
  .allAddress .nav {
    display: flex;
    min-width: 0;
    gap: 8rpx;
  }
  .allAddress .nav .item {
    display: flex;
    justify-content: center;
    align-items: center;
    flex: 1;
    min-width: 0;
    min-height: 44px;
    padding: 8rpx;
    background: var(--ui-BG-2, #eee);
    color: var(--ui-TC-2, #555);
    font-size: 28rpx;
    text-align: center;
    border-radius: 16rpx 16rpx 0 0;
  }
  .allAddress .nav .item.on {
    background: var(--ui-BG, #fff);
    color: var(--shop-accent-text, var(--ui-BG-Main));
    font-weight: 600;
  }
  .address {
    display: flex;
    align-items: center;
    gap: 16rpx;
    padding: 28rpx;
    background: var(--ui-BG, #fff);
    box-sizing: border-box;
    border-radius: 0 0 20rpx 20rpx;
  }
  .addressCon {
    min-width: 0;
    flex: 1;
    line-height: 1.6;
    font-size: 27rpx;
    color: var(--ui-TC-2, #555);
    overflow-wrap: anywhere;
    word-break: normal;
  }
  .addressCon .name,
  .addressCon .setaddress {
    font-size: 30rpx;
    font-weight: 600;
    color: var(--ui-TC, #282828);
  }
  .addressCon .name {
    display: flex;
    flex-wrap: wrap;
    gap: 4rpx 20rpx;
    margin-bottom: 8rpx;
  }
  .addressCon .phone {
    font-size: 27rpx;
    font-weight: 400;
    color: var(--ui-TC-2, #555);
  }
  .addressCon .default {
    margin-right: 8rpx;
    color: var(--shop-accent-text);
  }
  .address .iconfont {
    font-size: 35rpx;
    color: var(--ui-TC-2, #707070);
  }
  .line {
    height: 4rpx;
    margin-inline: 20rpx;
  }
  .line image {
    display: block;
    width: 100%;
    height: 100%;
  }
</style>

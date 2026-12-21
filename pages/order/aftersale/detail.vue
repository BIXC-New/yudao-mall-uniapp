<!-- 售后详情 -->
<template>
  <s-layout :title="t('售后详情')">
    <view class="content_box" v-if="!isEmpty(state.info) && state.loading">
      <!-- 步骤条 -->
      <view class="steps-box ss-flex">
        <view class="ss-flex steps-track">
          <view class="steps-item" v-for="(item, index) in state.list" :key="index">
            <view class="ss-flex">
              <text
                class="sicon-circleclose"
                v-if="state.list.length - 1 === index && [61, 62, 63].includes(state.info.status)"
              />
              <text
                class="sicon-circlecheck"
                v-else
                :class="state.active >= index ? 'activity-color' : 'info-color'"
              />

              <view
                v-if="state.list.length - 1 !== index"
                class="line"
                :class="state.active >= index ? 'activity-bg' : 'info-bg'"
              />
            </view>
            <view
              class="steps-item-title"
              :class="state.active >= index ? 'activity-color' : 'info-color'"
            >
              {{ item.title }}
            </view>
          </view>
        </view>
      </view>

      <!-- 服务状态 -->
      <view
        class="status-box ss-flex ss-col-center ss-row-between ss-m-x-20"
        @tap="sheep.$router.go('/pages/order/aftersale/log', { id: state.id })"
      >
        <view class="">
          <view class="status-text">
            {{ formatAfterSaleStatusDescription(state.info) }}
          </view>
          <view class="status-time">
            {{ sheep.$helper.timeFormat(state.info.updateTime, 'yyyy-mm-dd hh:MM:ss') }}
          </view>
        </view>
        <text class="ss-iconfont _icon-forward status-forward" />
      </view>

      <!-- 退款金额 -->
      <view class="aftersale-money ss-flex ss-col-center ss-row-between">
        <view class="aftersale-money--title">{{ t('退款总额') }}</view>
        <view class="aftersale-money--num">￥{{ fen2yuan(state.info.refundPrice) }}</view>
      </view>
      <!-- 服务商品 -->
      <view class="order-shop">
        <s-goods-item
          :img="state.info.picUrl"
          :title="state.info.spuName"
          :titleWidth="480"
          :skuText="state.info.properties.map((property) => property.valueName).join(' ')"
          :num="state.info.count"
        />
      </view>

      <!-- 服务内容 -->
      <view class="aftersale-content">
        <view class="aftersale-item ss-flex ss-col-center">
          <view class="item-title">{{ t('服务单号：') }}</view>
          <view class="item-content ss-m-r-16">{{ state.info.no }}</view>
          <button class="ss-reset-button copy-btn" @tap="onCopy">{{ t('复制') }}</button>
        </view>
        <view class="aftersale-item ss-flex ss-col-center">
          <view class="item-title">{{ t('申请时间：') }}</view>
          <view class="item-content">
            {{ sheep.$helper.timeFormat(state.info.createTime, 'yyyy-mm-dd hh:MM:ss') }}
          </view>
        </view>
        <view class="aftersale-item ss-flex ss-col-center">
          <view class="item-title">{{ t('售后类型：') }}</view>
          <view class="item-content">{{
            state.info.way === 10 ? t('仅退款') : t('退款退货')
          }}</view>
        </view>
        <view class="aftersale-item ss-flex ss-col-center">
          <view class="item-title">{{ t('申请原因：') }}</view>
          <view class="item-content">{{ state.info.applyReason }}</view>
        </view>
        <view class="aftersale-item ss-flex ss-col-center">
          <view class="item-title">{{ t('相关描述：') }}</view>
          <view class="item-content">{{ state.info.applyDescription }}</view>
        </view>
        <view v-if="evidenceRefs.length" class="aftersale-item ss-flex ss-col-center">
          <view class="item-title">{{ t('补充凭证') }}</view>
          <button
            class="ss-reset-button copy-btn evidence-preview"
            :disabled="readingEvidence"
            @tap="previewEvidence"
            >{{ t('查看图片') }}</button
          >
        </view>
      </view>
    </view>

    <!-- 操作区 -->
    <s-empty
      v-if="isEmpty(state.info) && state.loading"
      icon="/static/order-empty.png"
      :text="t('暂无该订单售后详情')"
    />
    <su-fixed bottom placeholder bg="bg-white" v-if="!isEmpty(state.info)">
      <view class="foot_box">
        <button
          class="ss-reset-button btn"
          v-if="state.info.buttons?.includes('cancel')"
          @tap="onApply(state.info.id)"
        >
          {{ t('取消申请') }}
        </button>
        <button
          class="ss-reset-button btn"
          v-if="state.info.buttons?.includes('delivery')"
          @tap="sheep.$router.go('/pages/order/aftersale/return-delivery', { id: state.info.id })"
        >
          {{ t('填写退货') }}
        </button>
        <button
          class="ss-reset-button contcat-btn btn"
          @tap="
            sheep.$router.go(
              '/pages/chat/index',
              state.info.orderId ? { orderId: state.info.orderId } : {},
            )
          "
        >
          {{ t('联系客服') }}
        </button>
      </view>
    </su-fixed>
  </s-layout>
</template>

<script setup>
  import { showThemedModal } from '@/sheep/helper/themed-modal.mjs';
  import { t } from '@/sheep/i18n';
  import sheep from '@/sheep';
  import { onLoad, onUnload } from '@dcloudio/uni-app';
  import { computed, ref, reactive } from 'vue';
  import { EVIDENCE_LIMIT, isEvidenceRef } from '@/sheep/helper/after-sale-evidence.mjs';
  import { isEmpty } from '@/sheep/helper/lodash';
  import {
    fen2yuan,
    formatAfterSaleStatusDescription,
    handleAfterSaleButtons,
  } from '@/sheep/hooks/useGoods';
  import AfterSaleApi from '@/sheep/api/trade/afterSale';

  const state = reactive({
    id: 0, // 售后编号
    info: {}, // 收货信息
    loading: false,
    active: 0, // 在 list 的激活位置
    list: [
      {
        title: t('提交申请'),
      },
      {
        title: t('处理中'),
      },
      {
        title: t('完成'),
      },
    ], // 时间轴
  });

  const evidenceRefs = computed(() =>
    (state.info?.applyPicUrls || []).filter(isEvidenceRef).slice(0, EVIDENCE_LIMIT),
  );
  const readingEvidence = ref(false);
  let active = true;
  let previewUrls = [];
  function releasePreview() {
    // #ifdef H5
    previewUrls.forEach((url) => URL.revokeObjectURL(url));
    // #endif
    previewUrls = [];
  }
  onUnload(() => {
    active = false;
    releasePreview();
  });
  async function previewEvidence() {
    if (readingEvidence.value || !state.info.id) {
      return;
    }
    readingEvidence.value = true;
    try {
      const urls = (
        await Promise.all(
          evidenceRefs.value.map((ref) => AfterSaleApi.downloadEvidence(state.info.id, ref)),
        )
      ).filter(Boolean);
      releasePreview();
      previewUrls = urls;
      if (!active) {
        releasePreview();
        return;
      }
      if (urls.length) {
        uni.previewImage({ urls, current: urls[0] });
      } else {
        sheep.$helper.toast(t('图片暂时无法查看'));
      }
    } finally {
      readingEvidence.value = false;
    }
  }

  function onApply(id) {
    showThemedModal({
      title: t('提示'),
      content: t('确定要取消此申请吗？'),
      success: async function (res) {
        if (!res.confirm) {
          return;
        }
        const { code } = await AfterSaleApi.cancelAfterSale(id);
        if (code === 0) {
          await getDetail(id);
        }
      },
    });
  }

  // 复制
  const onCopy = () => {
    sheep.$helper.copyText(state.info.no);
  };

  async function getDetail(id) {
    state.loading = true;
    const { code, data } = await AfterSaleApi.getAfterSale(id);
    if (code !== 0) {
      state.info = null;
      return;
    }
    state.info = data;
    handleAfterSaleButtons(state.info);

    // 处理时间轴
    if ([10].includes(state.info.status)) {
      state.active = 0;
    } else if ([20, 30].includes(state.info.status)) {
      state.active = 1;
    } else if ([40, 50].includes(state.info.status)) {
      state.active = 2;
    } else if ([61, 62, 63].includes(state.info.status)) {
      state.active = 2;
    }
  }

  onLoad((options) => {
    if (!options.id) {
      sheep.$helper.toast(t('缺少订单信息，请检查'));
      return;
    }
    state.id = options.id;
    getDetail(options.id);
  });
</script>

<style lang="scss" scoped>
  .evidence-preview {
    margin-left: 8px;
    width: auto;
    max-width: 100%;
    padding-inline: 12px;
  }
  // 步骤条
  .steps-box {
    box-sizing: border-box;
    margin: 20rpx;
    padding: 28rpx 16rpx;
    background: var(--ui-BG);
    color: var(--ui-TC-1);
    border: 1px solid var(--ui-Border);
    border-radius: 20rpx;
  }
  .steps-track {
    width: 100%;
    align-items: flex-start;
  }
  .steps-item {
    flex: 1;
    min-width: 0;
    position: relative;
    text-align: center;
    > .ss-flex {
      justify-content: center;
      font-size: 34rpx;
      line-height: 40rpx;
    }
  }
  .steps-item-title {
    margin: 12rpx 8rpx 0;
    font-size: 25rpx;
    line-height: 1.4;
    word-break: normal;
    overflow-wrap: anywhere;
  }
  .activity-color {
    color: var(--shop-accent-text);
    font-weight: 600;
  }
  .info-bg {
    color: var(--ui-Border);
  }
  .activity-bg {
    color: var(--shop-accent-text);
  }
  .line {
    position: absolute;
    top: 19rpx;
    left: calc(50% + 28rpx);
    width: calc(100% - 56rpx);
    height: 3rpx;
    background: currentColor;
  }

  // 服务状态
  .status-box {
    position: relative;
    z-index: 3;
    background-color: var(--ui-BG, #fff);
    border-radius: 20rpx 20rpx 0px 0px;
    padding: 20rpx;

    .status-text {
      font-size: 28rpx;

      font-weight: 500;
      color: var(--ui-TC);
      margin-bottom: 20rpx;
    }

    .status-time {
      font-size: 24rpx;

      font-weight: 400;
      color: var(--ui-TC-2);
    }
  }

  // 退款金额
  .aftersale-money {
    background-color: var(--ui-BG, #fff);
    height: 98rpx;
    padding: 0 20rpx;
    margin: 20rpx;

    .aftersale-money--title {
      font-size: 28rpx;

      font-weight: 500;
      color: var(--ui-TC);
    }

    .aftersale-money--num {
      font-size: 28rpx;
      font-family: OPPOSANS;
      font-weight: 500;
      color: var(--shop-price, var(--shop-accent-text, var(--ui-BG-Main)));
    }
  }

  // order-shop
  .order-shop {
    padding: 20rpx;
    background-color: var(--ui-BG, #fff);
    margin: 0 20rpx 20rpx 20rpx;
  }

  // 服务内容
  .aftersale-content {
    background-color: var(--ui-BG, #fff);
    padding: 20rpx;
    margin: 0 20rpx;

    .aftersale-item {
      min-height: 72rpx;
      gap: 12rpx;
      padding: 8rpx 0;
      word-break: normal;
      overflow-wrap: anywhere;

      .copy-btn {
        background: var(--ui-BG-2, #eeeeee);
        color: var(--ui-TC, #303030);
        border-radius: 20rpx;
        padding: 8rpx 16rpx;
        min-height: 36px;
        flex: none;
        line-height: 1.35;
        font-size: 22rpx;
      }

      .item-title {
        flex: 0 0 28%;
        color: var(--ui-TC-2, #777777);
        font-size: 28rpx;
      }

      .item-content {
        flex: 1;
        min-width: 0;
        color: var(--ui-TC, #303030);
        font-size: 28rpx;
      }
    }
  }

  // 底部功能
  .foot_box {
    min-height: 56px;
    flex-wrap: wrap;
    gap: 10rpx;
    padding: 8rpx 16rpx;
    background-color: var(--ui-BG, #fff);
    display: flex;
    align-items: center;
    justify-content: flex-end;

    .btn {
      min-height: 40px;
      line-height: 1.35;
      white-space: normal;
      word-break: normal;
      background: var(--ui-BG-2, #eeeeee);
      border-radius: 30rpx;
      padding: 8rpx 24rpx;
      font-size: 26rpx;

      font-weight: 400;
      color: var(--ui-TC);
    }
  }
</style>

<!-- 售后申请 -->
<template>
  <s-layout :title="t('申请售后')">
    <!-- 售后商品 -->
    <view class="goods-box">
      <s-goods-item
        :img="state.item.picUrl"
        :title="state.item.spuName"
        :skuText="state.item.properties?.map((property) => property.valueName).join(' ')"
        :price="state.item.price"
        :num="state.item.count"
      />
    </view>

    <uni-forms ref="form" v-model="formData" :rules="rules" label-position="top">
      <!-- 售后类型 -->
      <view class="refund-item">
        <view class="item-title ss-m-b-20">{{ t('售后类型') }}</view>
        <view class="ss-flex-col">
          <radio-group @change="onRefundChange">
            <label
              class="ss-flex ss-col-center ss-p-y-10"
              v-for="(item, index) in state.wayList"
              :key="index"
            >
              <radio
                :checked="formData.way === item.value"
                color="var(--ui-BG-Main)"
                style="transform: scale(0.8)"
                :value="item.value"
              />
              <view class="item-value ss-m-l-8">{{ item.text }}</view>
            </label>
          </radio-group>
        </view>
      </view>
      <!-- 退款金额 -->
      <view class="refund-item ss-flex ss-col-center ss-row-between" @tap="state.showModal = true">
        <text class="item-title">{{ t('退款金额') }}</text>
        <view class="ss-flex refund-cause ss-col-center price-emphasis">
          <text class="ss-m-r-20">￥{{ fen2yuan(state.item.payPrice) }}</text>
        </view>
      </view>
      <!-- 申请原因 -->
      <view class="refund-item ss-flex ss-col-center ss-row-between" @tap="state.showModal = true">
        <text class="item-title">{{ t('申请原因') }}</text>
        <view class="ss-flex refund-cause ss-col-center">
          <text class="ss-m-r-20" v-if="formData.applyReason">{{ formData.applyReason }}</text>
          <text class="ss-m-r-20" v-else>{{ t('请选择申请原因~') }}</text>
          <text class="cicon-forward" style="height: 28rpx"></text>
        </view>
      </view>

      <!-- 留言 -->
      <view class="refund-item">
        <view class="item-title ss-m-b-20">{{ t('相关描述') }}</view>
        <view class="describe-box">
          <uni-easyinput
            :inputBorder="false"
            class="describe-content"
            type="textarea"
            maxlength="120"
            autoHeight
            v-model="formData.applyDescription"
            :placeholder="t('客官~请描述您遇到的问题，建议上传照片')"
          />
          <view class="upload-img">
            <view v-for="(photo, index) in evidence" :key="photo.ref" class="evidence-photo">
              <image
                class="evidence-image"
                :src="photo.localPath"
                mode="aspectFill"
                @tap="previewEvidence(index)"
              />
              <button
                class="ss-reset-button evidence-remove"
                :aria-label="t('删除')"
                :disabled="pickingEvidence || submitting"
                @tap="evidence.splice(index, 1)"
                >×</button
              >
            </view>
            <button
              v-if="evidence.length < EVIDENCE_LIMIT"
              class="ss-reset-button evidence-add"
              :aria-label="t('上传图片')"
              :disabled="pickingEvidence || submitting || !state.item.id"
              @tap="chooseEvidence"
              >+</button
            >
          </view>
        </view>
      </view>
    </uni-forms>

    <!-- 底部按钮 -->
    <su-fixed bottom placeholder>
      <view class="foot-wrap">
        <view class="foot_box ss-flex ss-col-center ss-row-between ss-p-x-30">
          <button
            class="ss-reset-button contcat-btn"
            @tap="
              sheep.$router.go('/pages/chat/index', state.orderId ? { orderId: state.orderId } : {})
            "
          >
            {{ t('联系客服') }}
          </button>
          <button
            class="ss-reset-button ui-BG-Main-Gradient sub-btn"
            :disabled="pickingEvidence || submitting || !state.item.id"
            @tap="submit"
            >{{ t('提交') }}</button
          >
        </view>
      </view>
    </su-fixed>

    <!-- 申请原因弹窗 -->
    <su-popup :show="state.showModal" round="10" :showClose="true" @close="state.showModal = false">
      <view class="modal-box page_box">
        <view class="modal-head item-title head_box ss-flex ss-row-center ss-col-center">
          {{ t('申请原因') }}
        </view>
        <view class="modal-content content_box">
          <radio-group @change="onChange">
            <label class="radio ss-flex ss-col-center" v-for="item in state.reasonList" :key="item">
              <view class="ss-flex-1 ss-p-20">{{ item }}</view>
              <radio
                :value="item"
                color="var(--ui-BG-Main)"
                :checked="item === state.currentValue"
              />
            </label>
          </radio-group>
        </view>
        <view class="modal-foot foot_box ss-flex ss-row-center ss-col-center">
          <button class="ss-reset-button close-btn ui-BG-Main-Gradient" @tap="onReason">
            {{ t('确定') }}
          </button>
        </view>
      </view>
    </su-popup>
  </s-layout>
</template>

<script setup>
  import { t } from '@/sheep/i18n';
  import sheep from '@/sheep';
  import { onLoad } from '@dcloudio/uni-app';
  import { reactive, ref } from 'vue';
  import { EVIDENCE_LIMIT } from '@/sheep/helper/after-sale-evidence.mjs';
  import OrderApi from '@/sheep/api/trade/order';
  import TradeConfigApi from '@/sheep/api/trade/config';
  import { fen2yuan } from '@/sheep/hooks/useGoods';
  import AfterSaleApi from '@/sheep/api/trade/afterSale';

  const form = ref(null);
  const state = reactive({
    orderId: 0, // 订单编号
    itemId: 0, // 订单项编号
    order: {}, // 订单
    item: {}, // 订单项
    config: {}, // 交易配置

    // 售后类型
    wayList: [
      {
        text: t('仅退款'),
        value: '10',
      },
      {
        text: t('退款退货'),
        value: '20',
      },
    ],
    reasonList: [], // 可选的申请原因数组
    showModal: false, // 是否显示申请原因弹窗
    currentValue: '', // 当前选择的售后原因
  });
  let formData = reactive({
    way: '',
    applyReason: '',
    applyDescription: '',
  });
  const rules = reactive({});

  const evidence = ref([]);
  const pickingEvidence = ref(false);
  const submitting = ref(false);

  function previewEvidence(index) {
    const urls = evidence.value.map(({ localPath }) => localPath);
    if (urls[index]) {
      uni.previewImage({ current: urls[index], urls });
    }
  }

  async function chooseEvidence() {
    const remaining = EVIDENCE_LIMIT - evidence.value.length;
    if (!remaining || pickingEvidence.value || submitting.value || !state.item.id) {
      return;
    }
    pickingEvidence.value = true;
    try {
      const paths = await new Promise((resolve) =>
        uni.chooseImage({
          count: remaining,
          success: (result) => resolve(result.tempFilePaths),
          fail: () => resolve([]),
        }),
      );
      if (!paths?.length) {
        return;
      }
      uni.showLoading({ title: t('上传中'), mask: true });
      let failed = false;
      try {
        for (const localPath of paths.slice(0, remaining)) {
          const ref = await AfterSaleApi.uploadEvidence(localPath, state.itemId).catch(() => null);
          if (!ref) {
            failed = true;
          } else {
            evidence.value.push({ localPath, ref });
          }
        }
      } finally {
        uni.hideLoading();
      }
      if (failed) {
        sheep.$helper.toast(t('上传失败'));
      }
    } finally {
      pickingEvidence.value = false;
    }
  }

  // 提交表单
  async function submit() {
    if (pickingEvidence.value || submitting.value || !state.item.id) {
      return;
    }
    if (!formData.way) {
      sheep.$helper.toast(t('请选择售后类型'));
      return;
    }
    let data = {
      orderItemId: state.itemId,
      refundPrice: state.item.payPrice,
      ...formData,
      applyPicUrls: evidence.value.map(({ ref }) => ref),
    };
    submitting.value = true;
    try {
      const { code } = (await AfterSaleApi.createAfterSale(data)) || {};
      if (code === 0) {
        uni.showToast({ title: t('申请成功') });
        sheep.$router.redirect('/pages/order/aftersale/list');
      }
    } finally {
      submitting.value = false;
    }
  }

  // 选择售后类型
  function onRefundChange(e) {
    formData.way = e.detail.value;
    // 清理理由
    state.reasonList =
      formData.way === '10'
        ? state.config.afterSaleRefundReasons || []
        : state.config.afterSaleReturnReasons || [];
    formData.applyReason = '';
    state.currentValue = '';
  }

  // 选择申请原因
  function onChange(e) {
    state.currentValue = e.detail.value;
  }

  // 确定
  function onReason() {
    formData.applyReason = state.currentValue;
    state.showModal = false;
  }

  onLoad(async (options) => {
    // 解析参数
    if (!options.orderId || !options.itemId) {
      sheep.$helper.toast(t('缺少订单信息，请检查'));
      return;
    }
    state.orderId = options.orderId;
    state.itemId = parseInt(options.itemId);

    // 读取订单信息
    const { code, data } = await OrderApi.getOrderDetail(state.orderId);
    if (code !== 0) {
      return;
    }
    state.order = data;
    state.item = data.items.find((item) => item.id === state.itemId) || {};

    // 设置选项
    if (state.order.status === 10) {
      state.wayList.splice(1, 1);
    }

    // 读取配置
    state.config = (await TradeConfigApi.getTradeConfig()).data;
  });
</script>

<style lang="scss" scoped>
  .upload-img {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }
  .evidence-photo,
  .evidence-add {
    width: 78px;
    height: 78px;
    border-radius: 9px;
  }
  .evidence-photo {
    position: relative;
    .evidence-image {
      width: 100%;
      height: 100%;
      border-radius: inherit;
    }
  }
  .evidence-add {
    background: var(--ui-BG-2);
    color: var(--ui-TC);
    font-size: 25px;
  }
  .evidence-remove {
    position: absolute;
    right: 0;
    top: 0;
    width: 30px;
    height: 30px;
    border-radius: 9px;
    color: var(--ui-TC);
    background: var(--ui-BG);
    font-size: 22px;
    line-height: 30px;
  }

  .item-title {
    font-size: 30rpx;
    font-weight: bold;
    color: var(--ui-TC);
    // margin-bottom: 20rpx;
  }

  .price-emphasis {
    color: var(--shop-price, var(--shop-accent-text, var(--ui-BG-Main)));
  }

  // 售后项目
  .refund-item {
    background-color: var(--ui-BG, #fff);
    border-bottom: 1rpx solid var(--ui-Border, #f5f5f5);
    padding: 30rpx;

    &:last-child {
      border: none;
    }

    // 留言
    .describe-box {
      width: 690rpx;
      background: var(--ui-BG-2, #f1f1f1);
      padding: 30rpx;
      box-sizing: border-box;
      border-radius: 20rpx;

      .describe-content {
        height: 200rpx;
        font-size: 24rpx;
        font-weight: 400;
        color: var(--ui-TC, #303030);
      }
    }

    // 联系方式
    .input-box {
      height: 84rpx;
      background: var(--ui-BG-2, #f1f1f1);
      border-radius: 20rpx;
    }
  }

  .goods-box {
    background: var(--ui-BG, #fff);
    padding: 20rpx;
    margin-bottom: 20rpx;
  }

  .foot-wrap {
    height: 100rpx;
    width: 100%;
  }

  .foot_box {
    height: 100rpx;
    background-color: var(--ui-BG, #fff);

    .sub-btn {
      width: 336rpx;
      line-height: 74rpx;
      border-radius: 38rpx;
      color: rgba(#fff, 0.9);
      font-size: 28rpx;
    }

    .contcat-btn {
      width: 336rpx;
      line-height: 74rpx;
      background: var(--ui-BG-2, #eeeeee);
      border-radius: 38rpx;
      font-size: 28rpx;
      font-weight: 400;
      color: var(--ui-TC);
    }
  }

  .modal-box {
    width: 750rpx;
    // height: 680rpx;
    border-radius: 30rpx 30rpx 0 0;
    background: var(--ui-BG, #fff);

    .modal-head {
      height: 100rpx;
      font-size: 30rpx;
    }

    .modal-content {
      font-size: 28rpx;
    }

    .modal-foot {
      .close-btn {
        width: 710rpx;
        line-height: 80rpx;
        border-radius: 40rpx;
        color: rgba(#fff, 0.9);
      }
    }
  }

  .success-box {
    width: 600rpx;
    padding: 90rpx 0 64rpx 0;

    .cicon-check-round {
      font-size: 96rpx;
      color: #04b750;
    }

    .success-title {
      font-weight: 500;
      color: var(--ui-TC, #303030);
      font-size: 32rpx;
    }

    .success-btn {
      width: 492rpx;
      height: 70rpx;
      background: linear-gradient(90deg, var(--ui-BG-Main-gradient), var(--ui-BG-Main));
      border-radius: 35rpx;
    }
  }
</style>

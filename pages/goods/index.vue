<template>
  <view>
    <s-layout :onShareAppMessage="shareInfo" navbar="goods">
      <!-- 标题栏 -->
      <detailNavbar v-if="!storefront" />

      <!-- 骨架屏 -->
      <detailSkeleton v-if="state.skeletonLoading" />
      <s-shop-state
        v-else-if="state.loadFailed" error
        :title="t('商品暂时加载不出来')" :action="t('重试')" @action="loadProduct()"
      />
      <!-- 下架/售罄提醒 -->
      <s-empty
        v-else-if="state.goodsInfo === null"
        :text="t('商品不存在或已下架')"
        icon="/static/soldout-empty.png"
        showAction
        :actionText="t('再逛逛')"
        actionUrl="/pages/goods/list"
      />
      <block v-else>
        <view class="detail-swiper-selector">
          <view class="product-gallery">
            <su-swiper
              v-if="gallery.length" isPreview :list="gallery" otStyle="tag"
              imageMode="aspectFit" dotCur="bg-mask-40" :seizeHeight="680"
            />
            <view v-else class="product-gallery__empty">{{ t('暂无商品图片') }}</view>
          </view>
          <view class="web-product-info">
          <view v-if="hasSettlementPromotion" class="product-offer">
            <view class="product-offer__copy">
              <text class="product-offer__label">{{ t(activeOffer.promotionType === 4 ? '限时折扣' : '会员折扣') }}</text>
              <view class="product-offer__price">
                <text>￥{{ fen2yuan(activeOffer.promotionPrice) }}</text>
                <text class="product-offer__old">￥{{ fen2yuan(activeOffer.price) }}</text>
              </view>
            </view>
            <view class="product-offer__time" v-if="activeOffer.promotionEndTime > Date.now()">
              <text>{{ t('距结束仅剩') }}</text>
              <s-count-down
                :tipText="' '" :bgColor="bgColor" :dayText="':'" :hourText="':'" :minuteText="':'"
                :secondText="' '" :datatime="activeOffer.promotionEndTime / 1000" :isDay="false"
              />
            </view>
          </view>
          <!-- 价格+标题 -->
          <view class="title-card detail-card">
            <text class="title-text">{{ state.goodsInfo.name }}</text>
            <text v-if="state.goodsInfo.introduction" class="subtitle-text">{{ state.goodsInfo.introduction }}</text>
            <view
              class="price-row ss-flex ss-row-between ss-col-center"
              v-if="!hasSettlementPromotion"
            >
              <view class="price-box ss-flex ss-col-bottom">
                <view class="price-text ss-m-r-16">
                  {{ fen2yuan(state.selectedSku.price ?? state.goodsInfo.price) }}
                </view>
                <view
                  class="origin-price-text"
                  v-if="shownMarketPrice > shownPrice"
                >
                  {{ fen2yuan(shownMarketPrice) }}
                </view>
              </view>
              <view class="sales-text">
                {{ formatSales('exact', state.goodsInfo.salesCount) }}
              </view>
            </view>
            <view v-if="state.couponInfo.length || visibleRewards.length" class="discounts-box ss-flex ss-row-between">
              <!-- 查看优惠劵的描述 -->
              <view
                class="tag ss-m-r-10"
                v-for="coupon in state.couponInfo.slice(0, 1)"
                :key="coupon.id"
                @tap="onOpenActivity"
              >
                {{ formatCouponCondition(coupon) }}
              </view>
              <!-- 查看满减送的描述 -->
              <view class="tag-content">
                <view class="tag-box ss-flex">
                  <!-- 最多打印 3 条，所以需要扣除优惠劵已打印的 -->
                  <view
                    v-for="item in visibleRewards"
                    :key="item"
                    class="tag ss-m-r-10"
                    @tap="onOpenActivity"
                  >
                    <text>{{ item }}</text>
                  </view>
                </view>
              </view>
              <!-- 领取优惠劵的按钮 -->
              <view
                class="get-coupon-box ss-flex ss-col-center ss-m-l-20"
                @tap="onOpenActivity"
                v-if="state.couponInfo.length"
              >
                <view class="discounts-title ss-m-r-8">{{ t('领券') }}</view>
                <text class="cicon-forward"></text>
              </view>
            </view>
            <view v-if="state.goodsInfo.deliveryTypes?.includes(3)" class="local-delivery">
              <text>{{ t('支持同城配送') }}</text>
              <button class="ss-reset-button local-delivery__action" @tap.stop="checkLocalDelivery">{{ t('检查当前位置') }}</button>
            </view>
          </view>

          <button
            v-if="state.goodsInfo.stock > 0"
            class="ss-reset-button detail-card product-option"
            hover-class="product-press" @tap="openSku('choose')"
          >
            <view class="product-option__text">
              <text class="product-option__label">{{ t('规格与数量') }}</text>
              <text class="product-option__hint">{{ selectedOptionLabel }}</text>
            </view>
            <text class="cicon-forward" aria-hidden="true" />
          </button>

          <!-- #ifdef H5 -->
          <view v-if="storefront" class="web-buy-actions buy-box">
            <template v-if="state.goodsInfo.stock > 0">
              <button class="ss-reset-button add-btn" hover-class="product-press" @tap="openSku('cart')">{{ t('加入购物车') }}</button>
              <button class="ss-reset-button buy-btn" hover-class="product-press" @tap="openSku('buy')">{{ t('立即购买') }}</button>
            </template>
            <button v-else class="ss-reset-button disabled-btn" disabled>{{ t('已售罄') }}</button>
          </view>
          <!-- #endif -->
          </view>
          <!-- SKU picker stays mounted so switching buy/cart retains a valid selection. -->
          <s-select-sku
            :goodsInfo="state.goodsInfo"
            :show="state.showSelectSku"
            :intent="state.purchaseIntent"
            :busy="state.adding"
            @addCart="onAddCart"
            @buy="onBuy"
            @change="onSkuChange"
            @close="state.showSelectSku = false"
          />
        </view>

        <detail-activity-tip
          v-if="state.activityList.length > 0"
          :activity-list="state.activityList"
        />

        <!-- 评价 -->
        <detail-comment-card class="detail-comment-selector" :goodsId="state.goodsId" />
        <!-- 详情 -->
        <detail-content-card
          class="detail-content-selector"
          :content="state.goodsInfo.description"
        />

        <!-- 详情 tabbar -->
        <detail-tabbar class="web-compact-actions" v-model="state.goodsInfo">
          <view class="buy-box" v-if="state.goodsInfo.stock > 0">
            <button
              class="ss-reset-button add-btn"
              hover-class="product-press" @tap="openSku('cart')"
            >
              {{ t('加入购物车') }}
            </button>
            <button
              class="ss-reset-button buy-btn"
              hover-class="product-press" @tap="openSku('buy')"
            >
              {{ t('立即购买') }}
            </button>
          </view>
          <view class="buy-box" v-else>
            <button class="ss-reset-button disabled-btn" disabled> {{ t('已售罄') }} </button>
          </view>
        </detail-tabbar>

        <!-- 满减送/限时折扣活动弹窗 -->
        <s-activity-pop
          v-model="state"
          :show="state.showActivityModel"
          @close="state.showActivityModel = false"
          @get="onTakeCoupon"
        />
      </block>
    </s-layout>
  </view>
</template>

<script setup>
  import { localizeServerMessage, t } from '@/sheep/i18n';
  import { reactive, computed } from 'vue';
  import { onLoad, onPageScroll } from '@dcloudio/uni-app';
  import sheep from '@/sheep';
  import { previewLocalDelivery } from '@/sheep/api/trade/delivery';
  import CouponApi from '@/sheep/api/promotion/coupon';
  import ActivityApi from '@/sheep/api/promotion/activity';
  import FavoriteApi from '@/sheep/api/product/favorite';
  import RewardActivityApi from '@/sheep/api/promotion/rewardActivity';
  import {
    formatSales,
    formatGoodsSwiper,
    fen2yuan,
    formatCouponCondition,
    getRewardActivityRuleItemDescriptions,
  } from '@/sheep/hooks/useGoods';
  import detailNavbar from './components/detail/detail-navbar.vue';
  import detailTabbar from './components/detail/detail-tabbar.vue';
  import detailSkeleton from './components/detail/detail-skeleton.vue';
  import detailCommentCard from './components/detail/detail-comment-card.vue';
  import detailContentCard from './components/detail/detail-content-card.vue';
  import detailActivityTip from './components/detail/detail-activity-tip.vue';
  import { isEmpty } from '@/sheep/helper/lodash';
  import { isWebStorefront, onWebLocaleRefresh } from '@/sheep/helper/use-web-storefront';
  import SpuApi from '@/sheep/api/product/spu';

  const storefront = isWebStorefront();

  onPageScroll(() => {});
  import OrderApi from '@/sheep/api/trade/order';
  import { SharePageEnum } from '@/sheep/helper/const';

  const bgColor = {
    bgColor: 'var(--shop-promo-bg)',
    Color: 'var(--shop-promo-text)',
    width: '44rpx',
    timeTxtwidth: '16rpx',
    isDay: true,
  };
  const isLogin = computed(() => sheep.$store('user').isLogin);
  const activeOffer = computed(() => state.selectedSku.id ? state.selectedSku : state.settlementSku);
  const gallery = computed(() => formatGoodsSwiper(state.goodsInfo?.sliderPicUrls?.some(Boolean)
    ? state.goodsInfo.sliderPicUrls : [state.goodsInfo?.picUrl]));
  const shownPrice = computed(() => state.selectedSku.price ?? state.goodsInfo?.price);
  const shownMarketPrice = computed(() => state.selectedSku.marketPrice ?? state.goodsInfo?.marketPrice);
  const selectedOptionLabel = computed(() => {
    const sku = state.selectedSku;
    if (!sku.id) return t('请选择商品规格');
    return sku.properties?.map(({ valueName }) => valueName).filter(Boolean).join(' · ') || t('默认规格');
  });
  const visibleRewards = computed(() => getRewardActivityRuleItemDescriptions(state.rewardActivity)
    .slice(0, state.couponInfo.length ? 2 : 3));
  const hasSettlementPromotion = computed(() => {
    const sku = activeOffer.value;
    return Boolean(
      sku?.id &&
        [4, 6].includes(sku.promotionType) &&
        Number.isFinite(sku.promotionPrice) &&
        sku.promotionPrice > 0 &&
        sku.promotionPrice < sku.price,
    );
  });
  let state = reactive({
    goodsId: 0,
    loadFailed: false,
    purchaseIntent: 'choose',
    adding: false,
    skeletonLoading: true, // SPU 加载中
    goodsInfo: {}, // SPU 信息
    showSelectSku: false, // 是否展示 SKU 选择弹窗
    selectedSku: {}, // 选中的 SKU
    settlementSku: {}, // 结算的 SKU：由于 selectedSku 不进行默认选中，所以初始使用结算价格最低的 SKU 作为基础展示
    showModel: false, // 是否展示 Coupon 优惠劵的弹窗
    couponInfo: [], // 可领取的 Coupon 优惠劵的列表
    showActivityModel: false, // 【满减送/限时折扣】是否展示 Activity 营销活动的弹窗
    rewardActivity: {}, // 【满减送】活动
    activityList: [], // 【秒杀/拼团/砍价】可参与的 Activity 营销活动的列表
  });

  function checkLocalDelivery() {
    uni.getLocation({
      type: 'gcj02',
      success: async ({ latitude, longitude }) => {
        const { code, data } = await previewLocalDelivery(state.goodsInfo.id, latitude, longitude);
        if (code === 0) sheep.$helper.toast(localizeServerMessage(data, '请在结算时确认配送范围'));
      },
      fail: () => sheep.$helper.toast(t('无法获取当前位置，可在结算时手动选择收货地址')),
    });
  }

  function openSku(intent) {
    state.purchaseIntent = intent;
    state.showSelectSku = true;
  }

  function onSkuChange(sku) {
    state.selectedSku = sku;
  }

  async function onAddCart(sku) {
    if (!sku.id || state.adding) return;
    state.adding = true;
    try {
      const added = await sheep.$store('cart').add(sku);
      if (added) state.showSelectSku = false;
    } finally {
      state.adding = false;
    }
  }

  // 立即购买
  function onBuy(e) {
    if (!e.id) {
      sheep.$helper.toast(t('请选择商品规格'));
      return;
    }
    state.showSelectSku = false;
    sheep.$router.go('/pages/order/confirm', {
      data: JSON.stringify({
        items: [
          {
            skuId: e.id,
            count: e.goods_num,
            categoryId: state.goodsInfo.categoryId,
          },
        ],
      }),
    });
  }

  // 打开营销弹窗
  function onOpenActivity() {
    state.showActivityModel = true;
  }

  // 立即领取优惠劵
  async function onTakeCoupon(id) {
    const { code } = await CouponApi.takeCoupon(id);
    if (code !== 0) {
      return;
    }
    uni.showToast({
      title: t('领取成功'),
    });
    setTimeout(() => {
      getCoupon();
    }, 1000);
  }

  const shareInfo = computed(() => {
    if (isEmpty(state.goodsInfo)) return {};
    return sheep.$platform.share.getShareInfo(
      {
        title: state.goodsInfo.name,
        image: sheep.$url.cdn(state.goodsInfo.picUrl),
        desc: state.goodsInfo.introduction,
        params: {
          page: SharePageEnum.GOODS.value,
          query: state.goodsInfo.id,
        },
      },
      {
        type: 'goods', // 商品海报
        title: state.goodsInfo.name, // 商品名称
        image: sheep.$url.cdn(state.goodsInfo.picUrl), // 商品主图
        price: fen2yuan(state.goodsInfo.price), // 商品价格
        original_price: fen2yuan(state.goodsInfo.marketPrice), // 商品原价
      },
    );
  });

  async function getCoupon() {
    const { code, data } = await CouponApi.getCouponTemplateList(state.goodsId, 2, 10);
    if (code === 0) state.couponInfo = Array.isArray(data) ? data : [];
  }

  async function getSettlementByIds(ids) {
    let { data, code } = await OrderApi.getSettlementProduct(ids);
    if (code !== 0 || data?.length !== 1) {
      return;
    }
    data = data[0];

    // 补充 SKU 的价格信息
    (state.goodsInfo.skus || []).forEach((sku) => {
      (data.skus || []).forEach((item) => {
        if (sku.id === item.id) {
          sku.promotionType = item.promotionType;
          sku.promotionPrice = item.promotionPrice;
          sku.promotionId = item.promotionId;
          sku.promotionEndTime = item.promotionEndTime;
        }
      });
    });

    // 选择有 promotionPrice 且最小的
    state.settlementSku = (state.goodsInfo.skus || [])
      .filter(
        (sku) =>
          sku.stock > 0 &&
          [4, 6].includes(sku.promotionType) &&
          Number.isFinite(sku.promotionPrice) &&
          sku.promotionPrice > 0 &&
          sku.promotionPrice < sku.price,
      )
      .reduce((prev, curr) => (prev.promotionPrice < curr.promotionPrice ? prev : curr), []);

    // 设置满减送活动
    if (data.rewardActivity) {
      state.rewardActivity = data.rewardActivity;
      //获取活动时间
      getActivityTime(state.rewardActivity.id);
    }
  }

  //获取活动时间
  async function getActivityTime(id) {
    const { code, data } = await RewardActivityApi.getRewardActivity(id);
    if (code === 0) {
      // console.log('获取到的活动 数据', data)
      state.rewardActivity.startTime = data.startTime;
      state.rewardActivity.endTime = data.endTime;
    }
  }

  let productRequest = 0;
  async function loadProduct(quiet = false) {
    const request = ++productRequest;
    if (!quiet) { state.skeletonLoading = true; state.loadFailed = false; }
    try {
      const res = await SpuApi.getSpuDetail(state.goodsId);
      if (request !== productRequest) return;
      if (!res || res.code === 401 || res.code === 403) throw new Error('catalog');
      if (res.code !== 0 || !res.data) {
        if (!quiet) state.goodsInfo = null;
        return;
      }
      state.goodsInfo = res.data;
      void getSettlementByIds(state.goodsId).catch(() => {});
      if (isLogin.value) {
        FavoriteApi.isFavoriteExists(state.goodsId, 'goods').then((result) => {
          if (request === productRequest && state.goodsInfo && result?.code === 0) state.goodsInfo.favorite = result.data;
        }).catch(() => {});
      }
    } catch {
      if (!quiet && request === productRequest) state.loadFailed = true;
    } finally {
      if (request === productRequest) state.skeletonLoading = false;
    }
  }

  onWebLocaleRefresh(() => state.goodsId && loadProduct(Boolean(state.goodsInfo?.id)));

  onLoad((options) => {
    if (!options.id) {
      state.goodsInfo = null;
      state.skeletonLoading = false;
      return;
    }
    state.goodsId = options.id;
    void loadProduct();
    void getCoupon().catch(() => {});
    ActivityApi.getActivityListBySpuId(state.goodsId).then((res) => {
      if (res?.code === 0) state.activityList = res.data || [];
    }).catch(() => {});
  });
</script>

<style lang="scss" scoped>
  .product-gallery {
    margin: 16rpx var(--page-gutter, 32rpx); overflow: hidden; box-sizing: border-box;
    border-radius: 26rpx; border: 1px solid var(--ui-Line); background: var(--ui-BG-2);
  }
  .product-gallery__empty {
    display: flex; min-height: 330rpx; align-items: center; justify-content: center;
    color: var(--ui-TC-2); font-size: 27rpx;
  }
  .detail-card, .product-offer {
    margin: 16rpx var(--page-gutter, 32rpx); box-sizing: border-box; border: 1px solid var(--ui-Line);
    background: var(--ui-BG); color: var(--ui-TC); border-radius: 25rpx;
  }
  .title-card { padding: 24rpx 26rpx; }
  .title-text {
    display: block; font-size: 35rpx; line-height: 1.31; font-weight: 700;
    overflow-wrap: anywhere; word-break: break-word;
  }
  .subtitle-text { display: block; color: var(--ui-TC-2); font-size: 27rpx; line-height: 1.45; margin-top: 10rpx; overflow-wrap: anywhere; }
  .price-row { flex-wrap: wrap; gap: 8rpx; margin-top: 17rpx; }
  .price-box { flex-wrap: wrap; }
  .price-text { color: var(--shop-price); font-size: 43rpx; line-height: 1.16; font-weight: 650; }
  .price-text::before, .origin-price-text::before { content: '￥'; font-size: 25rpx; }
  .origin-price-text { color: var(--ui-TC-2); text-decoration: line-through; font-size: 26rpx; }
  .sales-text, .local-delivery { color: var(--ui-TC-2); font-size: 25rpx; }
  .discounts-box { margin-top: 18rpx; align-items: center; flex-wrap: wrap; gap: 10rpx; }
  .discounts-box .tag-content { flex: 1; min-width: 0; }
  .discounts-box .tag-box { flex-wrap: wrap; row-gap: 8rpx; }
  .discounts-box .tag {
    padding: 6rpx 11rpx; font-size: 23rpx; font-weight: 650; border-radius: 10rpx;
    background: var(--shop-promo-bg); color: var(--shop-promo-text);
  }
  .discounts-title, .discounts-box .cicon-forward, .local-delivery__action { color: var(--shop-accent-text); }
  .get-coupon-box { min-height: 44px; }
  .local-delivery { display: flex; align-items: center; flex-wrap: wrap; gap: 10rpx; margin-top: 10rpx; }
  .local-delivery__action { min-height: 44px; padding: 0 10rpx; font-size: 25rpx; }
  .product-option {
    width: calc(100% - 2 * var(--page-gutter, 32rpx)); padding: 18rpx 24rpx; min-height: 56px;
    display: flex; text-align: left; gap: 16rpx; align-items: center; justify-content: space-between;
    color: var(--ui-TC); line-height: 1.35;
  }
  .product-option__text { min-width: 0; }
  .product-option__label { display: block; font-size: 28rpx; font-weight: 700; }
  .product-option__hint {
    display: block; margin-top: 6rpx; color: var(--ui-TC-2); font-size: 24rpx;
    overflow-wrap: anywhere; word-break: break-word;
  }
  .product-option .cicon-forward { color: var(--shop-accent-text); font-size: 26rpx; }
  .buy-box {
    display: flex; flex: 1; align-items: stretch; gap: 9rpx; min-width: 0; margin-right: 16rpx;
  }
  .buy-box button {
    flex: 1; min-width: 0; min-height: 44px; box-sizing: border-box;
    padding: 5rpx 7rpx; font-size: 25rpx; font-weight: 700;
    border-radius: 18rpx; white-space: normal; line-height: 1.18;
  }
  .add-btn { border: 1px solid var(--ui-Line); background: var(--ui-BG-2); color: var(--ui-TC); }
  .buy-btn { background: var(--ui-BG-Main); color: var(--shop-action-text); }
  .disabled-btn {
    background-color: var(--ui-BG-2) !important; color: var(--ui-Disabled-TC) !important;
  }
  .product-press { opacity: .72; }
  .product-offer {
    padding: 17rpx 23rpx; display: flex; justify-content: space-between; align-items: center;
    gap: 13rpx; flex-wrap: wrap; background: var(--shop-promo-bg); color: var(--shop-promo-text);
  }
  .product-offer__label { display: block; font-size: 24rpx; font-weight: 650; }
  .product-offer__price { display: flex; gap: 11rpx; flex-wrap: wrap; align-items: baseline; margin-top: 5rpx; font-size: 38rpx; font-weight: 700; }
  .product-offer__old { font-size: 25rpx; font-weight: 500; text-decoration: line-through; }
  .product-offer__time { font-size: 23rpx; }


</style>

<style lang="scss">
  /* #ifdef H5 */

  .web-buy-actions { display: none; }
  @media (min-width: 920px) {
    .web-storefront .detail-swiper-selector {
      display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 25px; align-items: start;
    }
    .web-storefront .product-gallery { margin: 0; }
    .web-storefront .product-gallery uni-swiper { height: min(42vw, 560px) !important; }
    .web-storefront .web-product-info { display: flex; flex-direction: column; gap: 15px; }
    .web-storefront .web-product-info .detail-card,
    .web-storefront .web-product-info .product-offer { margin: 0; width: 100%; }
    .web-storefront .title-card { padding: 22px; }
    .web-storefront .title-text { font-size: 29px; }
    .web-storefront .subtitle-text { font-size: 16px; }
    .web-storefront .web-buy-actions { display: flex; margin: 0; gap: 12px; }
    .web-storefront .web-buy-actions button { min-height: 48px; font-size: 16px; }
    .web-storefront .web-compact-actions { display: none; }
  }
  /* #endif */
</style>

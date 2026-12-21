<template>
  <view>
    <s-layout :onShareAppMessage="shareInfo" navbar="goods">
      <!-- 标题栏 -->
      <detailNavbar
        v-if="!storefront"
        :active="sections.active"
        :opacity="sections.opacity"
        @select="goToSection"
      />

      <!-- 骨架屏 -->
      <detailSkeleton v-if="state.skeletonLoading" />
      <s-shop-state
        v-else-if="state.loadFailed"
        error
        :title="t('商品暂时加载不出来')"
        :action="t('重试')"
        @action="loadProduct()"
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
          <!-- #ifdef H5 -->
          <view v-if="desktopPhotos" class="web-photos">
            <view v-if="gallery.length > 1" class="web-photos__rail">
              <button
                v-for="(photo, index) in gallery"
                :key="index"
                class="ss-reset-button web-photos__thumb"
                :class="{ 'is-current': index === photoIndex }"
                :aria-label="state.goodsInfo.name + ' ' + (index + 1)"
                :aria-pressed="index === photoIndex"
                @tap="photoIndex = index"
              >
                <image mode="aspectFit" :src="photo.src" />
              </button>
            </view>
            <button
              class="ss-reset-button web-photos__main"
              :aria-label="state.goodsInfo.name"
              @tap="previewPhoto"
            >
              <image mode="aspectFit" :src="gallery[photoIndex]?.src" />
            </button>
          </view>
          <!-- #endif -->
          <view v-if="!desktopPhotos" class="product-gallery">
            <su-swiper
              v-if="gallery.length"
              isPreview
              :list="gallery"
              otStyle="tag"
              imageMode="aspectFit"
              dotCur="bg-mask-40"
              :seizeHeight="680"
            />
            <view v-else class="product-gallery__empty">{{ t('暂无商品图片') }}</view>
          </view>
          <view class="web-product-info">
            <view v-if="hasSettlementPromotion" class="product-offer">
              <view class="product-offer__copy">
                <text class="product-offer__label">{{
                  t(activeOffer.promotionType === 4 ? '限时折扣' : '会员折扣')
                }}</text>
                <view class="product-offer__price">
                  <text>￥{{ fen2yuan(activeOffer.promotionPrice) }}</text>
                  <text class="product-offer__old">￥{{ fen2yuan(activeOffer.price) }}</text>
                </view>
              </view>
              <view class="product-offer__time" v-if="activeOffer.promotionEndTime > Date.now()">
                <text>{{ t('距结束仅剩') }}</text>
                <s-count-down
                  :tipText="' '"
                  :bgColor="bgColor"
                  :dayText="':'"
                  :hourText="':'"
                  :minuteText="':'"
                  :secondText="' '"
                  :datatime="activeOffer.promotionEndTime / 1000"
                  :isDay="false"
                />
              </view>
            </view>
            <!-- 价格+标题 -->
            <view class="title-card detail-card">
              <text class="title-text">{{ state.goodsInfo.name }}</text>
              <text v-if="state.goodsInfo.introduction" class="subtitle-text">{{
                state.goodsInfo.introduction
              }}</text>
              <view
                class="price-row ss-flex ss-row-between ss-col-center"
                v-if="!hasSettlementPromotion"
              >
                <view class="price-box ss-flex ss-col-bottom">
                  <view class="price-text ss-m-r-16">
                    {{ fen2yuan(state.selectedSku.price ?? state.goodsInfo.price) }}
                  </view>
                  <view class="origin-price-text" v-if="shownMarketPrice > shownPrice">
                    {{ fen2yuan(shownMarketPrice) }}
                  </view>
                </view>
                <view class="sales-text">
                  {{ formatSales('exact', state.goodsInfo.salesCount) }}
                </view>
              </view>
              <view
                v-if="state.couponInfo.length || visibleRewards.length"
                class="discounts-box ss-flex ss-row-between"
              >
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
                <button
                  class="ss-reset-button local-delivery__action"
                  @tap.stop="checkLocalDelivery"
                  >{{ t('检查当前位置') }}</button
                >
              </view>
            </view>

            <button
              v-if="state.goodsInfo.stock > 0"
              class="ss-reset-button detail-card product-option"
              hover-class="product-press"
              @tap="openSku('choose')"
            >
              <view class="product-option__text">
                <text class="product-option__label">{{ t('规格与数量') }}</text>
                <text class="product-option__hint">{{ selectedOptionLabel }}</text>
              </view>
              <text class="cicon-forward" aria-hidden="true" />
            </button>

            <!-- #ifdef H5 -->
            <view v-if="storefront" class="web-buy-actions buy-box">
              <button
                class="ss-reset-button web-service-btn"
                hover-class="product-press"
                @tap="sheep.$router.go('/pages/chat/index', { spuId: state.goodsInfo.id })"
              >
                <text class="cicon-headset" aria-hidden="true" /> {{ t('联系客服') }}
              </button>
              <template v-if="state.goodsInfo.stock > 0">
                <button
                  class="ss-reset-button add-btn"
                  hover-class="product-press"
                  @tap="onCartAction"
                >
                  {{ t(inCart ? '去结算' : '加入购物车') }}
                </button>
                <button
                  class="ss-reset-button buy-btn"
                  hover-class="product-press"
                  @tap="openSku('buy')"
                  >{{ t('立即购买') }}</button
                >
              </template>
              <button v-else class="ss-reset-button disabled-btn" disabled>{{
                t('已售罄')
              }}</button>
            </view>
            <!-- #endif -->
          </view>
          <!-- 保留规格面板实例，切换购买和加购时不丢失已选 SKU。 -->
          <s-select-sku
            :goodsInfo="state.goodsInfo"
            :show="state.showSelectSku"
            :intent="state.purchaseIntent"
            :busy="state.adding"
            :in-cart="inCart"
            @go-cart="goToCart"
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

        <!-- 详情 -->
        <view id="goods-detail">
          <detail-content-card
            class="detail-content-selector"
            :content="state.goodsInfo.description"
            @ready="refreshSections"
          />
        </view>
        <!-- 评价：保留定位锚点，进入可视区或主动选择时才请求评价。 -->
        <view id="goods-reviews">
          <detail-comment-card
            class="detail-comment-selector"
            :goodsId="state.goodsId"
            :active="sections.reviewsVisible"
            @loaded="refreshSections"
          />
        </view>

        <!-- 详情 tabbar -->
        <detail-tabbar class="web-compact-actions" v-model="state.goodsInfo">
          <view class="buy-box" v-if="state.goodsInfo.stock > 0">
            <button class="ss-reset-button add-btn" hover-class="product-press" @tap="onCartAction">
              {{ t(inCart ? '去结算' : '加入购物车') }}
            </button>
            <button
              class="ss-reset-button buy-btn"
              hover-class="product-press"
              @tap="openSku('buy')"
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
  import { reactive, computed, ref, onUnmounted, watch } from 'vue';
  import { onLoad, onPageScroll, onShow } from '@dcloudio/uni-app';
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
  import OrderApi from '@/sheep/api/trade/order';
  import { SharePageEnum } from '@/sheep/helper/const';
  import detailNavbar from './components/detail/detail-navbar.vue';
  import { useProductSections } from './components/detail/use-product-sections';
  import detailTabbar from './components/detail/detail-tabbar.vue';
  import detailSkeleton from './components/detail/detail-skeleton.vue';
  import detailCommentCard from './components/detail/detail-comment-card.vue';
  import detailContentCard from './components/detail/detail-content-card.vue';
  import detailActivityTip from './components/detail/detail-activity-tip.vue';
  import { isEmpty } from '@/sheep/helper/lodash';
  import { isWebStorefront, onWebLocaleRefresh } from '@/sheep/helper/use-web-storefront';
  import SpuApi from '@/sheep/api/product/spu';
  import { usePromotionAudience } from '@/sheep/hooks/usePromotionAudience';
  const { scope: promotionScope, current: isCurrentAudience } = usePromotionAudience();

  const storefront = isWebStorefront();

  const bgColor = {
    bgColor: 'var(--shop-promo-bg)',
    Color: 'var(--shop-promo-text)',
    width: '44rpx',
    timeTxtwidth: '16rpx',
    isDay: true,
  };
  const cart = sheep.$store('cart');
  const isLogin = computed(() => sheep.$store('user').isLogin);
  const inCart = computed(
    () => isLogin.value && cart.containsProduct(state.goodsInfo?.id, state.selectedSku.id),
  );
  const activeOffer = computed(() =>
    state.selectedSku.id ? state.selectedSku : state.settlementSku,
  );
  const gallery = computed(() =>
    formatGoodsSwiper(
      state.goodsInfo?.sliderPicUrls?.some(Boolean)
        ? state.goodsInfo.sliderPicUrls
        : [state.goodsInfo?.picUrl],
    ),
  );
  const shownPrice = computed(() => state.selectedSku.price ?? state.goodsInfo?.price);
  const shownMarketPrice = computed(
    () => state.selectedSku.marketPrice ?? state.goodsInfo?.marketPrice,
  );
  const selectedOptionLabel = computed(() => {
    const sku = state.selectedSku;
    if (!sku.id) {
      return t('请选择商品规格');
    }
    return (
      sku.properties
        ?.map(({ valueName }) => valueName)
        .filter(Boolean)
        .join(' · ') || t('默认规格')
    );
  });
  const visibleRewards = computed(() =>
    getRewardActivityRuleItemDescriptions(state.rewardActivity).slice(
      0,
      state.couponInfo.length ? 2 : 3,
    ),
  );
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

  const { sections, refreshSections, goToSection, syncScroll } = useProductSections(
    () => !state.skeletonLoading && state.goodsInfo?.id,
  );
  onPageScroll(syncScroll);

  const desktopPhotos = ref(false);
  // #ifdef H5
  const photoIndex = ref(0);
  if (storefront) {
    const screen = window.matchMedia('(min-width: 920px)');
    // 图文与视频混排时沿用原播放器。
    const syncGallery = () => {
      desktopPhotos.value =
        screen.matches &&
        gallery.value.length > 0 &&
        gallery.value.every((item) => item.type === 'image');
      if (photoIndex.value >= gallery.value.length) {
        photoIndex.value = 0;
      }
    };
    watch(gallery, syncGallery, { immediate: true });
    screen.addEventListener('change', syncGallery);
    onUnmounted(() => screen.removeEventListener('change', syncGallery));
  }
  function previewPhoto() {
    uni.previewImage({ current: photoIndex.value, urls: gallery.value.map((item) => item.src) });
  }
  // #endif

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

  function goToCart() {
    state.showSelectSku = false;
    sheep.$router.go('/pages/index/cart');
  }

  function onCartAction() {
    if (inCart.value) {
      goToCart();
    } else {
      openSku('cart');
    }
  }

  function onSkuChange(sku) {
    state.selectedSku = sku;
  }

  async function onAddCart(sku) {
    if (!sku.id || state.adding) {
      return;
    }
    state.adding = true;
    try {
      const added = await cart.add(sku, state.goodsInfo.id);
      if (added) {
        state.showSelectSku = false;
      }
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
    if (code === 0) {
      state.couponInfo = Array.isArray(data) ? data : [];
    }
  }

  const promotionFields = ['promotionType', 'promotionPrice', 'promotionId', 'promotionEndTime'];
  let quoteRevision = 0;
  const shouldApplyOffer = (revision, detail, scope) =>
    revision === quoteRevision && detail === state.goodsInfo && isCurrentAudience(scope);

  function applySkuOffer(sku, offer) {
    for (const key of promotionFields) {
      if (offer?.[key] != null) {
        sku[key] = offer[key];
      } else {
        delete sku[key];
      }
    }
  }

  async function getSettlementByIds(detail, scope, revision) {
    const reply = await OrderApi.getSettlementProduct(state.goodsId, scope.sessionEpoch);
    if (
      !shouldApplyOffer(revision, detail, scope) ||
      reply?.code !== 0 ||
      reply.data?.length !== 1
    ) {
      return;
    }
    const data = reply.data[0];

    // 保留用户选中的规格，只替换当前会话适用的服务端报价。
    const offers = new Map((data.skus || []).map((item) => [String(item.id), item]));
    for (const sku of detail.skus || []) {
      applySkuOffer(sku, offers.get(String(sku.id)));
    }
    applySkuOffer(state.selectedSku, offers.get(String(state.selectedSku.id)));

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
      void getActivityTime(state.rewardActivity.id, detail, scope, revision).catch(() => {});
    }
  }

  //获取活动时间
  async function getActivityTime(id, detail, scope, revision) {
    const { code, data } = await RewardActivityApi.getRewardActivity(id);
    if (code === 0 && data && shouldApplyOffer(revision, detail, scope)) {
      // console.log('获取到的活动 数据', data)
      state.rewardActivity.startTime = data.startTime;
      state.rewardActivity.endTime = data.endTime;
    }
  }

  watch(
    [() => state.goodsInfo, promotionScope],
    ([detail, scope]) => {
      const revision = ++quoteRevision;
      state.showActivityModel = false;
      state.settlementSku = {};
      state.rewardActivity = {};
      applySkuOffer(state.selectedSku);
      for (const sku of detail?.skus || []) {
        applySkuOffer(sku);
      }
      if (detail?.id && state.goodsId && !scope.unavailable) {
        void getSettlementByIds(detail, scope, revision).catch(() => {});
      }
    },
    { flush: 'sync' },
  );
  onUnmounted(() => {
    quoteRevision++;
  });

  let productRequest = 0;
  async function loadProduct(quiet = false) {
    const request = ++productRequest;
    if (!quiet) {
      state.skeletonLoading = true;
      state.loadFailed = false;
    }
    try {
      const res = await SpuApi.getSpuDetail(state.goodsId);
      if (request !== productRequest) {
        return;
      }
      if (!res || res.code === 401 || res.code === 403) {
        throw new Error('catalog');
      }
      if (res.code !== 0 || !res.data) {
        if (!quiet) {
          state.goodsInfo = null;
        }
        return;
      }
      state.goodsInfo = res.data;
      if (isLogin.value) {
        FavoriteApi.isFavoriteExists(state.goodsId, 'goods')
          .then((result) => {
            if (request === productRequest && state.goodsInfo && result?.code === 0) {
              state.goodsInfo.favorite = result.data;
            }
          })
          .catch(() => {});
      }
    } catch {
      if (!quiet && request === productRequest) {
        state.loadFailed = true;
      }
    } finally {
      if (request === productRequest) {
        state.skeletonLoading = false;
      }
    }
  }

  onWebLocaleRefresh(() => state.goodsId && loadProduct(Boolean(state.goodsInfo?.id)));

  onShow(() => {
    if (isLogin.value) {
      void cart.getList().catch(() => {});
    }
  });

  onLoad((options) => {
    if (!options.id) {
      state.goodsInfo = null;
      state.skeletonLoading = false;
      return;
    }
    state.goodsId = options.id;
    void loadProduct();
    void getCoupon().catch(() => {});
    ActivityApi.getActivityListBySpuId(state.goodsId)
      .then((res) => {
        if (res?.code === 0) {
          state.activityList = res.data || [];
        }
      })
      .catch(() => {});
  });
</script>

<style lang="scss" scoped>
  .product-gallery {
    margin: 16rpx var(--page-gutter, 32rpx);
    overflow: hidden;
    box-sizing: border-box;
    border-radius: 26rpx;
    border: 1px solid var(--ui-Line);
    background: var(--ui-BG-2);
  }
  .product-gallery__empty {
    display: flex;
    min-height: 330rpx;
    align-items: center;
    justify-content: center;
    color: var(--ui-TC-2);
    font-size: 27rpx;
  }
  .detail-card,
  .product-offer {
    margin: 16rpx var(--page-gutter, 32rpx);
    box-sizing: border-box;
    border: 1px solid var(--ui-Line);
    background: var(--ui-BG);
    color: var(--ui-TC);
    border-radius: 25rpx;
  }
  .title-card {
    padding: 24rpx 26rpx;
  }
  .title-text {
    display: block;
    font-size: 35rpx;
    line-height: 1.31;
    font-weight: 700;
    overflow-wrap: anywhere;
    word-break: break-word;
  }
  .subtitle-text {
    display: block;
    color: var(--ui-TC-2);
    font-size: 27rpx;
    line-height: 1.45;
    margin-top: 10rpx;
    overflow-wrap: anywhere;
  }
  .price-row {
    flex-wrap: wrap;
    gap: 8rpx;
    margin-top: 17rpx;
  }
  .price-box {
    flex-wrap: wrap;
  }
  .price-text {
    color: var(--shop-price);
    font-size: 43rpx;
    line-height: 1.16;
    font-weight: 650;
  }
  .price-text::before,
  .origin-price-text::before {
    content: '￥';
    font-size: 25rpx;
  }
  .origin-price-text {
    color: var(--ui-TC-2);
    text-decoration: line-through;
    font-size: 26rpx;
  }
  .sales-text,
  .local-delivery {
    color: var(--ui-TC-2);
    font-size: 25rpx;
  }
  .discounts-box {
    margin-top: 18rpx;
    align-items: center;
    flex-wrap: wrap;
    gap: 10rpx;
  }
  .discounts-box .tag-content {
    flex: 1;
    min-width: 0;
  }
  .discounts-box .tag-box {
    flex-wrap: wrap;
    row-gap: 8rpx;
  }
  .discounts-box .tag {
    padding: 6rpx 11rpx;
    font-size: 23rpx;
    font-weight: 650;
    border-radius: 10rpx;
    background: var(--shop-promo-bg);
    color: var(--shop-promo-text);
  }
  .discounts-title,
  .discounts-box .cicon-forward,
  .local-delivery__action {
    color: var(--shop-accent-text);
  }
  .get-coupon-box {
    min-height: 44px;
  }
  .local-delivery {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10rpx;
    margin-top: 10rpx;
  }
  .local-delivery__action {
    min-height: 44px;
    padding: 0 10rpx;
    font-size: 25rpx;
  }
  .product-option {
    width: calc(100% - 2 * var(--page-gutter, 32rpx));
    padding: 18rpx 24rpx;
    min-height: 56px;
    display: flex;
    text-align: left;
    gap: 16rpx;
    align-items: center;
    justify-content: space-between;
    color: var(--ui-TC);
    line-height: 1.35;
  }
  .product-option__text {
    min-width: 0;
  }
  .product-option__label {
    display: block;
    font-size: 28rpx;
    font-weight: 700;
  }
  .product-option__hint {
    display: block;
    margin-top: 6rpx;
    color: var(--ui-TC-2);
    font-size: 24rpx;
    overflow-wrap: anywhere;
    word-break: break-word;
  }
  .product-option .cicon-forward {
    color: var(--shop-accent-text);
    font-size: 26rpx;
  }
  .buy-box {
    display: flex;
    flex: 1;
    align-items: stretch;
    gap: 9rpx;
    min-width: 0;
    margin-right: 16rpx;
  }
  .buy-box button {
    flex: 1;
    min-width: 0;
    min-height: 44px;
    box-sizing: border-box;
    padding: 5rpx 7rpx;
    font-size: 25rpx;
    font-weight: 700;
    border-radius: 18rpx;
    white-space: normal;
    line-height: 1.18;
  }
  .add-btn {
    border: 1px solid var(--ui-Line);
    background: var(--ui-BG-2);
    color: var(--ui-TC);
  }
  .buy-btn {
    background: var(--ui-BG-Main);
    color: var(--shop-action-text);
  }
  .disabled-btn {
    background-color: var(--ui-BG-2) !important;
    color: var(--ui-Disabled-TC) !important;
  }
  .product-press {
    opacity: 0.72;
  }
  .product-offer {
    padding: 17rpx 23rpx;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 13rpx;
    flex-wrap: wrap;
    background: var(--shop-promo-bg);
    color: var(--shop-promo-text);
  }
  .product-offer__label {
    display: block;
    font-size: 24rpx;
    font-weight: 650;
  }
  .product-offer__price {
    display: flex;
    gap: 11rpx;
    flex-wrap: wrap;
    align-items: baseline;
    margin-top: 5rpx;
    font-size: 38rpx;
    font-weight: 700;
  }
  .product-offer__old {
    font-size: 25rpx;
    font-weight: 500;
    text-decoration: line-through;
  }
  .product-offer__time {
    font-size: 23rpx;
  }
</style>

<style lang="scss">
  /* #ifdef H5 */

  .web-buy-actions {
    display: none;
  }
  @media (min-width: 920px) {
    .web-storefront .detail-swiper-selector {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      gap: clamp(24px, 3vw, 48px);
      align-items: start;
      padding-bottom: 24px;
      border-bottom: 1px solid var(--ui-Line);
      .web-photos {
        display: flex;
        min-width: 0;
        gap: 16px;
      }
      .web-photos__rail {
        display: flex;
        flex-direction: column;
        gap: 12px;
        width: 68px;
        align-self: stretch;
        contain: size;
        overflow-y: auto;
        scrollbar-width: thin;
      }
      .web-photos__main,
      .web-photos__thumb,
      .product-gallery {
        margin: 0;
        padding: 0;
        border: 1px solid var(--ui-Line);
        border-radius: 12px;
        box-sizing: border-box;
        background: var(--ui-BG-2);
        overflow: hidden;
      }
      .web-photos__main {
        min-width: 0;
        flex: 1;
        aspect-ratio: 1;
        cursor: zoom-in;
        position: relative;
      }
      .web-photos__thumb {
        width: 100%;
        aspect-ratio: 1;
        flex-shrink: 0;
        cursor: pointer;
        position: relative;
      }
      .web-photos__thumb:is(.is-current, :hover) {
        outline: 2px solid var(--shop-accent-text);
        outline-offset: -3px;
      }
      .web-photos uni-image {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
      }
      .product-gallery uni-swiper {
        height: min(42vw, 560px) !important;
      }
      .web-product-info {
        display: flex;
        flex-direction: column;
        gap: 16px;
        min-width: 0;
      }
      .web-product-info .detail-card,
      .product-offer {
        margin: 0;
        width: 100%;
        border-radius: 10px;
      }
      .product-offer {
        order: 1;
        padding: 16px;
      }
      .product-offer__price {
        font-size: 28px;
      }
      .product-offer__old,
      .product-offer__label,
      .product-offer__time {
        font-size: 15px;
      }
      .web-product-info .title-card.detail-card {
        background: transparent !important;
        border: none;
        border-radius: 0;
        padding: 0 !important;
      }
      .title-text {
        font-size: clamp(26px, 2.2vw, 34px);
        line-height: 1.3;
        text-wrap: balance;
      }
      .subtitle-text {
        margin-top: 12px;
        font-size: 16px;
        line-height: 1.6;
      }
      .price-row {
        margin-top: 24px;
        padding-block: 16px;
        border-block: 1px solid var(--ui-Line);
      }
      .price-text {
        font-size: 32px;
      }
      .price-text::before,
      .origin-price-text::before,
      .origin-price-text {
        font-size: 18px;
      }
      .sales-text,
      .local-delivery,
      .local-delivery__action,
      .discounts-title,
      .discounts-box .tag {
        font-size: 15px;
      }
      .discounts-box .tag,
      .get-coupon-box,
      button:not([disabled], .web-photos__main) {
        cursor: pointer;
      }
      .product-option {
        order: 2;
        padding: 16px;
        background: var(--ui-BG);
      }
      .product-option__text {
        display: flex;
        align-items: baseline;
        gap: 16px;
        flex-wrap: wrap;
      }
      .product-option__label,
      .product-option .cicon-forward {
        font-size: 16px;
      }
      .product-option__hint {
        margin: 0;
        font-size: 15px;
      }
      .web-buy-actions {
        order: 3;
        display: flex;
        margin: 0;
        gap: 16px;
        flex: none;
      }
      .web-buy-actions button {
        min-height: 50px;
        font-size: 16px;
        border-radius: 10px;
        padding: 12px;
      }
      .web-buy-actions .web-service-btn {
        color: var(--shop-accent-text);
        background: var(--ui-BG);
        border: 1px solid var(--ui-Line);
      }
      .web-buy-actions button:not([disabled]):hover,
      .product-option:hover {
        box-shadow: 0 0 0 2px var(--shop-accent-text);
      }
    }
    .web-storefront .page-body {
      .web-compact-actions {
        display: none;
      }
      .detail-comment-selector .card-content .empty-box {
        align-items: flex-start;
        .empty-icon {
          display: none;
        }
        .empty-text {
          margin: 0;
          font-size: 15px;
          color: var(--ui-TC-2);
        }
      }
      .detail-comment-card.detail-comment-selector,
      .detail-content-card.detail-content-selector {
        margin: 24px 0 !important;
        padding: 24px !important;
        border-radius: 12px;
        color: var(--ui-TC);
        background: var(--ui-BG) !important;
        .card-header {
          margin: 0 0 16px;
          padding: 0;
        }
        .card-header .line {
          display: none;
        }
        .card-header .title {
          margin-left: 0;
          font-size: 20px;
          font-weight: 650;
        }
        .card-content {
          max-width: 920px;
          margin-inline: auto;
          overflow-wrap: anywhere;
        }
        .card-content img {
          max-width: 100%;
          height: auto;
        }
      }
    }
  }
  /* #endif */
</style>

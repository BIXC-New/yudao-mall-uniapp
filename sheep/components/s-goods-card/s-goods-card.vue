<!-- 装修商品组件：商品卡片 -->
<template>
  <!-- 商品卡片 -->
  <view>
    <view
      v-if="!hideEmpty && loaded && !state.goodsList.length"
      class="ss-p-30 ui-TC-2"
      style="text-align: center"
      >{{ t('好物正在准备中，试试搜索或浏览分类') }}</view
    >
    <s-desktop-products v-if="desktop" :items="state.goodsList" :config="data">
      <template #cart>
        <view
          v-if="btnBuy.type"
          class="pc-buy"
          :class="{ 'pc-buy--image': btnBuy.type === 'img' }"
          :style="[buyStyle]"
          >{{ btnBuy.type === 'text' ? btnBuy.text : '' }}</view
        >
      </template>
    </s-desktop-products>
    <template v-else>
      <!-- 布局1. 单列大图（上图，下内容）-->
      <view
        v-if="layoutType === LayoutTypeEnum.ONE_COL_BIG_IMG && state.goodsList.length"
        class="goods-sl-box"
      >
        <view
          class="goods-box"
          v-for="item in state.goodsList"
          :key="item.id"
          :style="[{ marginBottom: data.space * 2 + 'rpx' }]"
        >
          <s-goods-column
            class=""
            size="sl"
            :goodsFields="data.fields"
            :tagStyle="data.badge"
            :data="item"
            :titleColor="data.fields?.name?.color"
            :subTitleColor="data.fields?.introduction?.color"
            :topRadius="data.borderRadiusTop"
            :bottomRadius="data.borderRadiusBottom"
            @click="sheep.$router.go('/pages/goods/index', { id: item.id })"
          >
            <!-- 购买按钮 -->
            <template v-slot:cart>
              <button class="ss-reset-button cart-btn" :style="[buyStyle]">
                {{ btnBuy.type === 'text' ? btnBuy.text : '' }}
              </button>
            </template>
          </s-goods-column>
        </view>
      </view>

      <!-- 布局2. 双列（每一列：上图，下内容）-->
      <view
        v-if="layoutType === LayoutTypeEnum.TWO_COL && state.goodsList.length"
        class="goods-md-wrap ss-flex ss-flex-wrap ss-col-top"
      >
        <view class="goods-list-box">
          <view
            class="left-list"
            :style="[{ paddingRight: data.space + 'rpx', marginBottom: data.space + 'px' }]"
            v-for="item in leftGoodsList"
            :key="item.id"
          >
            <s-goods-column
              class="goods-md-box"
              size="md"
              :goodsFields="data.fields"
              :tagStyle="data.badge"
              :data="item"
              :titleColor="data.fields?.name?.color"
              :subTitleColor="data.fields?.introduction?.color"
              :topRadius="data.borderRadiusTop"
              :bottomRadius="data.borderRadiusBottom"
              :titleWidth="330 - marginLeft - marginRight"
              @click="sheep.$router.go('/pages/goods/index', { id: item.id })"
            >
              <!-- 购买按钮 -->
              <template v-slot:cart>
                <button class="ss-reset-button cart-btn" :style="[buyStyle]">
                  {{ btnBuy.type === 'text' ? btnBuy.text : '' }}
                </button>
              </template>
            </s-goods-column>
          </view>
        </view>
        <view class="goods-list-box">
          <view
            class="right-list"
            :style="[{ paddingLeft: data.space + 'rpx', marginBottom: data.space + 'px' }]"
            v-for="item in rightGoodsList"
            :key="item.id"
          >
            <s-goods-column
              class="goods-md-box"
              size="md"
              :goodsFields="data.fields"
              :tagStyle="data.badge"
              :data="item"
              :titleColor="data.fields?.name?.color"
              :subTitleColor="data.fields?.introduction?.color"
              :topRadius="data.borderRadiusTop"
              :bottomRadius="data.borderRadiusBottom"
              :titleWidth="330 - marginLeft - marginRight"
              @click="sheep.$router.go('/pages/goods/index', { id: item.id })"
            >
              <!-- 购买按钮 -->
              <template v-slot:cart>
                <button class="ss-reset-button cart-btn" :style="[buyStyle]">
                  {{ btnBuy.type === 'text' ? btnBuy.text : '' }}
                </button>
              </template>
            </s-goods-column>
          </view>
        </view>
      </view>

      <!-- 布局3. 单列小图（左图，右内容） -->
      <view
        v-if="layoutType === LayoutTypeEnum.ONE_COL_SMALL_IMG && state.goodsList.length"
        class="goods-lg-box"
      >
        <view
          class="goods-box"
          :style="[{ marginBottom: data.space + 'px' }]"
          v-for="item in state.goodsList"
          :key="item.id"
        >
          <s-goods-column
            class="goods-card"
            size="lg"
            :goodsFields="data.fields"
            :data="item"
            :tagStyle="data.badge"
            :titleColor="data.fields?.name?.color"
            :subTitleColor="data.fields?.introduction?.color"
            :topRadius="data.borderRadiusTop"
            :bottomRadius="data.borderRadiusBottom"
            @tap="sheep.$router.go('/pages/goods/index', { id: item.id })"
          >
            <!-- 购买按钮 -->
            <template v-slot:cart>
              <button class="ss-reset-button cart-btn" :style="[buyStyle]">
                {{ btnBuy.type === 'text' ? btnBuy.text : '' }}
              </button>
            </template>
          </s-goods-column>
        </view>
      </view>
    </template>
  </view>
</template>

<script setup>
  import { useWebDesktop } from '@/sheep/helper/use-web-storefront';
  const desktop = useWebDesktop();
  import { getLocale, t } from '@/sheep/i18n';
  /**
   * 商品卡片
   */
  import { computed, reactive, ref, watch, onBeforeUnmount } from 'vue';
  import sheep from '@/sheep';
  import SpuApi from '@/sheep/api/product/spu';
  import OrderApi from '@/sheep/api/trade/order';
  import { appendSettlementProduct } from '@/sheep/hooks/useGoods';
  import { usePromotionAudience } from '@/sheep/hooks/usePromotionAudience';
  const { scope: promotionScope, current: isCurrentAudience } = usePromotionAudience();

  // 布局类型
  const LayoutTypeEnum = {
    // 单列大图
    ONE_COL_BIG_IMG: 'oneColBigImg',
    // 双列
    TWO_COL: 'twoCol',
    // 单列小图
    ONE_COL_SMALL_IMG: 'oneColSmallImg',
  };

  const state = reactive({
    goodsList: [],
  });
  const emit = defineEmits(['catalog-status']);
  const loaded = ref(false);
  const props = defineProps({
    hideEmpty: Boolean,
    data: {
      type: Object,
      default: () => ({}),
    },
    styles: {
      type: Object,
      default: () => ({}),
    },
  });

  const layoutType = computed(() =>
    Object.values(LayoutTypeEnum).includes(props.data?.layoutType)
      ? props.data.layoutType
      : LayoutTypeEnum.TWO_COL,
  );
  const btnBuy = computed(() => props.data?.btnBuy || {});
  const marginLeft = computed(() => Number(props.styles?.marginLeft) || 0);
  const marginRight = computed(() => Number(props.styles?.marginRight) || 0);
  const leftGoodsList = computed(() => state.goodsList.filter((_, index) => index % 2 === 0));
  const rightGoodsList = computed(() => state.goodsList.filter((_, index) => index % 2 === 1));

  // 购买按钮样式
  const buyStyle = computed(() => {
    if (btnBuy.value.type === 'text') {
      // 文字按钮：线性渐变背景颜色
      return {
        background: `linear-gradient(to right, ${btnBuy.value.bgBeginColor}, ${btnBuy.value.bgEndColor})`,
      };
    }
    if (btnBuy.value.type === 'img') {
      // 图片按钮
      return {
        width: '54rpx',
        height: '54rpx',
        background: `url(${sheep.$url.cdn(btnBuy.value.imgUrl)}) no-repeat`,
        backgroundSize: '100% 100%',
      };
    }
  });

  const ids = computed(() =>
    Array.isArray(props.data?.spuIds) ? props.data.spuIds.join(',') : '',
  );
  let requestId = 0;
  onBeforeUnmount(() => {
    requestId++;
  });
  watch(
    [ids, getLocale, promotionScope],
    async ([spuIds, locale, scope]) => {
      const request = ++requestId;
      state.goodsList = [];
      loaded.value = false;
      if (!spuIds) {
        loaded.value = true;
        emit('catalog-status', 'empty');
        return;
      }
      emit('catalog-status', 'loading');
      try {
        const result = await SpuApi.getSpuListByIds(spuIds);
        if (request !== requestId || !isCurrentAudience(scope)) {
          return;
        }
        if (result?.code !== 0 || !Array.isArray(result.data)) {
          throw new Error('catalog');
        }
        state.goodsList = result.data;
        loaded.value = true;
        emit('catalog-status', state.goodsList.length ? 'ready' : 'empty');
        if (state.goodsList.length) {
          // 优惠价是附加信息，不阻塞基础商品展示。
          const offers = await OrderApi.getSettlementProduct(
            state.goodsList.map((item) => item.id).join(','),
            scope.sessionEpoch,
          );
          if (
            request === requestId &&
            isCurrentAudience(scope) &&
            offers?.code === 0 &&
            Array.isArray(offers.data)
          ) {
            appendSettlementProduct(state.goodsList, offers.data);
          }
        }
      } catch {
        if (request === requestId && !state.goodsList.length) {
          loaded.value = true;
          emit('catalog-status', 'error');
        }
      }
    },
    { immediate: true },
  );
</script>

<style lang="scss" scoped>
  .pc-buy {
    margin: 0 16px 16px;
    padding: 10px;
    border-radius: 7px;
    font-size: 15px;
    text-align: center;
    color: var(--shop-action-text);
    background: var(--ui-BG-Main);
    overflow-wrap: anywhere;
    &--image {
      padding: 0;
      margin-left: auto;
    }
  }
  .goods-md-wrap {
    width: 100%;
  }

  .goods-list-box {
    width: 50%;
    box-sizing: border-box;

    .left-list {
      &:nth-last-child(1) {
        margin-bottom: 0 !important;
      }
    }

    .right-list {
      &:nth-last-child(1) {
        margin-bottom: 0 !important;
      }
    }
  }

  .goods-box {
    &:nth-last-of-type(1) {
      margin-bottom: 0 !important;
    }
  }

  .goods-md-box,
  .goods-sl-box,
  .goods-lg-box {
    position: relative;

    .cart-btn {
      position: absolute;
      bottom: 18rpx;
      right: 20rpx;
      z-index: 11;
      height: 50rpx;
      line-height: 50rpx;
      padding: 0 20rpx;
      border-radius: 25rpx;
      font-size: 24rpx;
      color: #fff;
    }
  }
</style>

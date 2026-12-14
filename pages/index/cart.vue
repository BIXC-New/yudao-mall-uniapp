<template>
  <s-layout navbar="tab" :bgStyle="{ color: '#fff' }" tabbar="/pages/index/cart" :title="t('购物车')">
    <s-empty
      v-if="state.list.length === 0"
      icon="/static/cart-empty.png"
      :text="t('购物车空空如也,快去逛逛吧~')"
    />

    <!-- 头部 -->
    <view v-if="state.list.length" class="cart-box ss-flex ss-flex-col ss-row-between">
      <su-fixed placeholder>
        <view class="cart-header ss-flex ss-col-center ss-row-between">
          <text class="cart-item-count">
            {{ t('共 {count} 件商品', { count: state.list.length }) }}
          </text>
          <button class="ss-reset-button cart-edit" @tap="onChangeEditMode(!state.editMode)">
            {{ state.editMode ? t('取消') : t('编辑') }}
          </button>
        </view>
      </su-fixed>
      <!-- 内容 -->
      <view class="cart-content ss-flex-1 ss-p-x-30 ss-m-b-40">
        <!-- #ifdef H5 -->
        <aside v-if="storefront" class="web-cart-summary">
          <h2>{{ t('订单概览') }}</h2>
          <button class="ss-reset-button web-cart-summary__select" :aria-pressed="state.isAllSelected"
            @tap="onSelectAll">{{ t(state.isAllSelected ? '取消全选' : '全选') }}</button>
          <div class="web-cart-summary__row"><span>{{ t('合计：') }}</span>
            <strong>￥{{ fen2yuan(state.totalPriceSelected) }}</strong></div>
          <button v-if="!state.editMode" class="ss-reset-button web-cart-summary__action"
            :disabled="checking || !state.selectedIds?.length" @tap="onConfirm">{{ t('去结算') }}</button>
          <button v-else class="ss-reset-button web-cart-summary__action"
            :disabled="!state.selectedIds?.length" @tap="onDelete">{{ t('删除') }}</button>
        </aside>
        <!-- #endif -->
        <view v-for="item in state.list" :key="item.id" class="goods-box ss-r-10 ss-m-b-14">
          <view class="ss-flex ss-col-center">
            <label class="check-box ss-flex ss-col-center ss-p-l-10" @tap="onSelectSingle(item.id)">
              <radio
                :checked="state.selectedIds.includes(item.id)"
                color="var(--ui-BG-Main)"
                style="transform: scale(0.8)"
                @tap.stop="onSelectSingle(item.id)"
              />
            </label>
            <view v-if="item.spu?.status !== 1 && !state.editMode" class="down-box">
              {{ t('该商品已下架') }}
            </view>
            <view v-else-if="item.spu?.stock <= 0 && !state.editMode" class="down-box">
              {{ t('该商品无库存') }}
            </view>
            <s-goods-item
              :img="item.spu?.picUrl || item.sku?.picUrl || item.goods?.image"
              :price="item.sku?.price"
              :skuText="item.sku?.properties?.map(({ valueName }) => valueName).join(' ')"
              :title="item.spu?.name || t('该商品已下架')"
              :titleWidth="400"
              priceColor="var(--shop-price, var(--shop-accent-text))"
            >
              <template v-if="!state.editMode && item.sku" v-slot:tool>
                <su-number-box
                  v-model="item.count"
                  :max="item.sku.stock"
                  :min="storefront ? 1 : 0"
                  :step="1"
                  @change="onNumberChange($event, item)"
                />
              </template>
            </s-goods-item>
          </view>
        </view>
      </view>
      <!-- 底部 -->
      <su-fixed v-if="state.list.length > 0" class="web-cart-mobile-footer" :isInset="false" :val="48" bottom placeholder>
        <view class="cart-footer ss-flex ss-col-center ss-row-between ss-p-x-30 border-bottom">
          <view class="footer-left ss-flex ss-col-center">
            <label class="check-box ss-flex ss-col-center ss-p-r-30" @tap="onSelectAll">
              <radio
                :checked="state.isAllSelected"
                color="var(--ui-BG-Main)"
                style="transform: scale(0.8)"
                @tap.stop="onSelectAll"
              />
              <view class="ss-m-l-8"> {{ t('全选') }}</view>
            </label>
            <text>{{ t('合计：') }}</text>
            <view class="text-price price-text">
              {{ fen2yuan(state.totalPriceSelected) }}
            </view>
          </view>
          <view class="footer-right">
            <button
              v-if="state.editMode"
              class="ss-reset-button ui-BG-Main-Gradient pay-btn ui-Shadow-Main"
              @tap="onDelete"
            >
              {{ t('删除') }}
            </button>
            <button
              v-else
              class="ss-reset-button ui-BG-Main-Gradient pay-btn ui-Shadow-Main"
              @tap="onConfirm"
            >
              {{ t('去结算') }}
              {{ state.selectedIds?.length ? `(${state.selectedIds.length})` : '' }}
            </button>
          </view>
        </view>
      </su-fixed>
    </view>
  </s-layout>
</template>

<script setup>
  import { t } from '@/sheep/i18n';
  import sheep from '@/sheep';
  import { onShow } from '@dcloudio/uni-app';
  import SpuApi from '@/sheep/api/product/spu';
  import { computed, reactive, ref } from 'vue';
  import { isWebStorefront, onWebLocaleRefresh } from '@/sheep/helper/use-web-storefront';
  import { fen2yuan } from '@/sheep/hooks/useGoods';
  import { isEmpty } from '@/sheep/helper/utils';

  // 隐藏原生tabBar
  uni.hideTabBar({
    fail: () => {},
  });

  const storefront = isWebStorefront();
  const checking = ref(false);
  const cart = sheep.$store('cart');

  const state = reactive({
    editMode: computed(() => cart.editMode),
    list: computed(() => cart.list),
    selectedList: [],
    selectedIds: computed(() => cart.selectedIds),
    isAllSelected: computed(() => cart.isAllSelected),
    totalPriceSelected: computed(() => cart.totalPriceSelected),
  });

  // 单选选中
  function onSelectSingle(id) {
    cart.selectSingle(id);
  }

  // 编辑、取消
  function onChangeEditMode(flag) {
    cart.onChangeEditMode(flag);
  }

  // 全选
  function onSelectAll() {
    cart.selectAll(!state.isAllSelected);
  }

  // 结算
  async function onConfirm() {
    if (checking.value) return;
    const items = [];
    state.selectedList = state.list.filter((item) => state.selectedIds.includes(item.id));
    state.selectedList.map((item) => {
      // 此处前端做出修改
      items.push({
        skuId: item.sku.id,
        count: item.count,
        cartId: item.id,
        categoryId: item.spu.categoryId,
      });
    });
    if (isEmpty(items)) {
      sheep.$helper.toast(t('请先选择商品'));
      return;
    }
    checking.value = true;
    try {
      await validateDeliveryType(state.selectedList.map((item) => item.spu).map((spu) => spu.id));
      sheep.$router.go('/pages/order/confirm', { data: JSON.stringify({ items }) });
    } catch {
      // Existing validation handles user feedback; do not continue to checkout.
    } finally {
      checking.value = false;
    }
  }

  /**
   * 校验配送方式冲突
   *
   * @param {string[]} spuIds - 商品ID数组
   * @returns {Promise<void>}
   * @throws {Error} 当配送方式冲突或获取商品信息失败时抛出错误
   */
  async function validateDeliveryType(spuIds) {
    // 获取商品信息
    const { data: spuList } = await SpuApi.getSpuListByIds(spuIds.join(','));
    if (isEmpty(spuList)) {
      sheep.$helper.toast(t('未找到商品信息'));
      throw new Error('未找到商品信息');
    }
    // 获取所有商品的配送方式列表
    const deliveryTypesList = spuList.map((item) => item.deliveryTypes);
    // 检查配送方式冲突
    const hasConflict = checkDeliveryConflicts(deliveryTypesList);
    if (hasConflict) {
      sheep.$helper.toast(t('选中商品支持的配送方式冲突，不允许提交'));
      throw new Error('选中商品支持的配送方式冲突，不允许提交');
    }
  }

  function checkDeliveryConflicts(deliveryTypesList) {
    const [first = [], ...rest] = deliveryTypesList;
    return !(first || []).some((type) => rest.every((types) => types?.includes(type)));
  }

  function onNumberChange(e, cartItem) {
    if (e === 0) {
      cart.delete(cartItem.id);
      return;
    }
    if (cartItem.goods_num === e) return;
    cartItem.goods_num = e;
    cart.update({
      goods_id: cartItem.id,
      goods_num: e,
      goods_sku_price_id: cartItem.goods_sku_price_id,
    });
  }

  async function onDelete() {
    cart.delete(state.selectedIds);
  }

  function getCartList() {
    return cart.getList();
  }

  onWebLocaleRefresh(getCartList);

  onShow(() => {
    getCartList();
  });
</script>

<style lang="scss" scoped>
  .cart-box {
    width: 100%;

    .cart-header {
      min-height: 84rpx;
      padding: 0 var(--page-gutter, 32rpx);
      background-color: var(--ui-BG-1, #f6f6f6);
      box-sizing: border-box;
    }

    .cart-item-count {
      color: var(--ui-TC-2, #666);
      font-size: 26rpx;
    }

    .cart-edit {
      min-width: 88rpx;
      height: 56rpx;
      padding: 0 20rpx;
      border: 1px solid var(--ui-Border, #ddd);
      border-radius: 28rpx;
      color: var(--shop-accent-text, var(--ui-TC));
      font-size: 26rpx;
      line-height: 1.2;
    }

    .cart-footer {
      height: 100rpx;
      background-color: var(--ui-BG, #fff);

      .pay-btn {
        width: 180rpx;
        height: 70rpx;
        font-size: 28rpx;
        line-height: 28rpx;
        font-weight: 500;
        border-radius: 40rpx;
      }
    }

    .cart-content {
      .goods-box {
        background-color: var(--ui-BG, #fff);
        position: relative;
      }
      // 下架商品
      .down-box {
        position: absolute;
        left: 0;
        top: 0;
        width: 100%;
        height: 100%;
        background: rgba(#fff, 0.8);
        z-index: 2;
        display: flex;
        justify-content: center;
        align-items: center;
        color: var(--ui-TC-2, #999);
        font-size: 32rpx;
      }
    }
  }


</style>

<style lang="scss">
  /* #ifdef H5 */

  .web-cart-summary { display: none; }
  @media (min-width: 920px) {
    .web-storefront .web-cart-mobile-footer { display: none; }
    .web-storefront .cart-header { position: relative; }
    .web-storefront .cart-content {
      padding-inline: 0; display: grid; grid-template-columns: minmax(0,1fr) minmax(235px,320px);
      gap: 13px 26px; align-items: start;
    }
    .web-storefront .cart-content .goods-box {
      grid-column: 1; margin: 0; border: 1px solid var(--ui-Line);
      border-radius: 14px; background: var(--ui-BG); padding: 8px;
    }
    .web-storefront .web-cart-summary {
      display: block; position: sticky; top: 15px; grid-column: 2; grid-row: 1 / span 20;
      border: 1px solid var(--ui-Line); background: var(--ui-BG); padding: 20px; border-radius: 16px;
    }
    .web-storefront .web-cart-summary h2 { margin: 0 0 19px; font-size: 19px; }
    .web-storefront .web-cart-summary__select {
      color: var(--shop-accent-text); min-height: 44px; padding-inline: 9px;
      margin: 0 0 12px; border: 1px solid var(--ui-Line); border-radius: 8px;
    }
    .web-storefront .web-cart-summary__row { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding-bottom: 19px; color: var(--ui-TC-2); }
    .web-storefront .web-cart-summary__row strong { color: var(--shop-price); font-size: 21px; }
    .web-storefront .web-cart-summary__action {
      width: 100%; min-height: 46px; background: var(--ui-BG-Main); color: var(--shop-action-text);
      font-size: 15px; font-weight: 650; border-radius: 10px;
    }
    .web-storefront .web-cart-summary__action[disabled] {
      background: var(--ui-BG-2) !important; color: var(--ui-Disabled-TC) !important;
    }
  }
  /* #endif */
</style>

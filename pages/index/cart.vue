<template>
  <s-layout
    navbar="tab"
    :bgStyle="{ color: '#fff' }"
    tabbar="/pages/index/cart"
    :title="t('购物车')"
  >
    <s-empty
      v-if="state.list.length === 0"
      icon="/static/cart-empty.png"
      :text="t('购物车空空如也,快去逛逛吧~')"
      showAction
      :actionText="t('再逛逛')"
      actionUrl="/pages/goods/list"
    />

    <!-- 头部 -->
    <view v-if="state.list.length" class="cart-box ss-flex ss-flex-col ss-row-between">
      <view class="cart-heading">
        <view class="cart-header ss-flex ss-col-center ss-row-between">
          <text class="cart-item-count">
            {{ t('共 {count} 件商品', { count: state.list.length }) }}
          </text>
          <button class="ss-reset-button cart-edit" @tap="onChangeEditMode(!state.editMode)">
            {{ state.editMode ? t('取消') : t('编辑') }}
          </button>
        </view>
      </view>
      <!-- 内容 -->
      <view class="cart-content ss-flex-1 ss-p-x-30 ss-m-b-40">
        <!-- #ifdef H5 -->
        <aside v-if="storefront" class="web-cart-summary">
          <h2>{{ t('订单概览') }}</h2>
          <button
            class="ss-reset-button web-cart-summary__select"
            :aria-pressed="state.isAllSelected"
            @tap="onSelectAll"
            >{{ t(state.isAllSelected ? '取消全选' : '全选') }}</button
          >
          <div v-if="!state.editMode" class="web-cart-summary__row"
            ><span>{{ t('合计：') }}</span>
            <strong>{{
              state.totalPriceSelected == null ? '—' : '￥' + fen2yuan(state.totalPriceSelected)
            }}</strong></div
          >
          <button
            v-if="!state.editMode"
            class="ss-reset-button web-cart-summary__action"
            :disabled="checking || !state.selectedIds?.length"
            @tap="onConfirm"
            >{{ t('去结算') }}</button
          >
          <button
            v-else
            class="ss-reset-button web-cart-summary__action"
            :disabled="!state.selectedIds?.length"
            @tap="onDelete"
            >{{ t('删除') }}</button
          >
        </aside>
        <!-- #endif -->
        <!-- #ifdef H5 -->
        <view class="web-cart-table">
          <!-- #endif -->
          <!-- #ifdef H5 -->
          <view v-if="storefront" class="web-cart-table__head">
            <text>{{ t('商品') }}</text>
            <text>{{ t('单价') }}</text>
            <text>{{ t('购买数量') }}</text>
          </view>
          <!-- #endif -->
          <view v-for="item in state.list" :key="item.id" class="goods-box ss-r-10 ss-m-b-14">
            <view class="cart-line ss-flex ss-col-center">
              <label class="check-box ss-flex ss-col-center ss-p-l-10" @tap="onSelectProduct(item)">
                <radio
                  :checked="state.selectedIds.includes(item.id)"
                  :disabled="!canSelectProduct(item)"
                  color="var(--ui-BG-Main)"
                  style="transform: scale(0.8)"
                  @tap.stop="onSelectProduct(item)"
                />
              </label>
              <view v-if="item.spu?.status !== 1 && !state.editMode" class="down-box">
                {{ t('该商品已下架') }}
              </view>
              <s-goods-item
                :img="item.spu?.picUrl || item.sku?.picUrl || item.goods?.image"
                :price="item.sku?.price"
                :skuText="item.sku?.properties?.map(({ valueName }) => valueName).join(' ')"
                :title="item.spu?.name || t('该商品已下架')"
                :titleWidth="400"
                :clickable="!!productUrl(item)"
                @product-tap="openCartProduct(item)"
                priceColor="var(--shop-price, var(--shop-accent-text))"
              >
                <template v-if="productUrl(item)" #product-image>
                  <!-- #ifdef H5 -->
                  <a
                    v-if="storefront"
                    class="cart-product-link cart-product-link--image"
                    :aria-label="item.spu.name"
                    :href="productUrl(item)"
                    @click.stop="followProductLink($event, item)"
                  >
                    <image
                      class="cart-product-image"
                      :src="
                        sheep.$url.cdn(item.spu?.picUrl || item.sku?.picUrl || item.goods?.image)
                      "
                      mode="aspectFill"
                    />
                  </a>
                  <!-- #endif -->
                  <navigator
                    v-if="!storefront"
                    class="cart-product-link cart-product-link--image"
                    :url="productUrl(item)"
                    @tap.stop
                  >
                    <image
                      class="cart-product-image"
                      :src="
                        sheep.$url.cdn(item.spu?.picUrl || item.sku?.picUrl || item.goods?.image)
                      "
                      mode="aspectFill"
                    />
                  </navigator>
                </template>
                <template v-if="productUrl(item)" #product-title>
                  <!-- #ifdef H5 -->
                  <a
                    v-if="storefront"
                    class="cart-product-link cart-product-link--title"
                    :href="productUrl(item)"
                    @click.stop="followProductLink($event, item)"
                  >
                    {{ item.spu.name }}
                  </a>
                  <!-- #endif -->
                  <navigator
                    v-if="!storefront"
                    class="cart-product-link cart-product-link--title"
                    :url="productUrl(item)"
                    @tap.stop
                  >
                    {{ item.spu.name }}
                  </navigator>
                </template>
                <template
                  v-if="!state.editMode && item.spu?.status === 1 && item.spu.stock <= 0"
                  #tool
                >
                  <text class="cart-stock-note">{{ t('该商品无库存') }}</text>
                </template>
                <template v-else-if="!state.editMode && item.sku" #tool>
                  <su-number-box
                    v-model="item.count"
                    :max="item.sku.stock"
                    :min="1"
                    request-zero
                    :disabled="removalPending"
                    @request-zero="confirmRemoveItem(item)"
                    :step="1"
                    @change="onNumberChange($event, item)"
                  />
                </template>
                <!-- #ifdef H5 -->
                <template v-else-if="storefront" v-slot:tool>
                  <text class="web-cart-qty">{{ item.count }}</text>
                </template>
                <!-- #endif -->
              </s-goods-item>
            </view>
          </view>
          <!-- #ifdef H5 -->
        </view>
        <!-- #endif -->
      </view>
      <!-- 底部 -->
      <su-fixed
        v-if="state.list.length > 0"
        class="web-cart-mobile-footer"
        :isInset="false"
        :val="48"
        bottom
        placeholder
      >
        <view class="cart-footer ss-flex ss-col-center ss-row-between ss-p-x-30 border-bottom">
          <view class="footer-left ss-flex ss-col-center ss-row-between">
            <label class="check-box ss-flex ss-col-center ss-p-r-30" @tap="onSelectAll">
              <radio
                :checked="state.isAllSelected"
                color="var(--ui-BG-Main)"
                style="transform: scale(0.8)"
                @tap.stop="onSelectAll"
              />
              <view class="ss-m-l-8"> {{ t('全选') }}</view>
            </label>
            <view v-if="!state.editMode" class="cart-sum">
              <text>{{ t('合计：') }}</text>
              <text class="text-price price-text">{{ fen2yuan(state.totalPriceSelected) }}</text>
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
    <su-popup
      :show="removeItemId !== null"
      type="center"
      round="16"
      backgroundColor="var(--ui-BG)"
      @close="cancelRemoveItem"
    >
      <view
        class="cart-remove-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-remove-title"
        aria-describedby="cart-remove-description"
      >
        <view id="cart-remove-title" class="cart-remove-dialog__title">{{ t('删除') }}</view>
        <view id="cart-remove-description">{{ t('从购物车移除此商品？') }}</view>
        <view class="cart-remove-dialog__actions">
          <button class="ss-reset-button cart-remove-dialog__cancel" @tap="cancelRemoveItem">{{
            t('取消')
          }}</button>
          <button class="ss-reset-button cart-remove-dialog__confirm" @tap="removeItem">{{
            t('删除')
          }}</button>
        </view>
      </view>
    </su-popup>
  </s-layout>
</template>

<script setup>
  import { t } from '@/sheep/i18n';
  import sheep from '@/sheep';
  import { onHide, onShow } from '@dcloudio/uni-app';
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
  const removeItemId = ref(null);
  const removingItem = ref(false);
  const removalPending = computed(() => removeItemId.value !== null || removingItem.value);
  const cart = sheep.$store('cart');

  function productUrl(item) {
    const id = String(item.spu?.id ?? '');
    // 库存只影响结算，上架商品即使售罄仍可查看详情。
    if (state.editMode || item.spu?.status !== 1 || !/^[1-9]\d*$/.test(id)) {
      return '';
    }
    return `/pages/goods/index?id=${id}`;
  }

  function openCartProduct(item) {
    const url = productUrl(item);
    if (url) {
      sheep.$router.go(url);
    }
  }

  // #ifdef H5
  function followProductLink(event, item) {
    if (!productUrl(item)) {
      event.preventDefault();
      return;
    }
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    openCartProduct(item);
  }
  // #endif

  const state = reactive({
    editMode: computed(() => cart.editMode),
    list: computed(() => cart.list),
    selectedList: [],
    selectedIds: computed(() => cart.selectedIds),
    isAllSelected: computed(() => cart.isAllSelected),
    totalPriceSelected: computed(() => cart.totalPriceSelected),
  });

  // 售罄商品仍可查看，但不能勾选结算。
  function canSelectProduct(item) {
    return state.editMode || cart.newList.some((row) => row.id === item.id);
  }

  function onSelectProduct(item) {
    if (canSelectProduct(item)) {
      cart.selectSingle(item.id);
    }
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
    if (checking.value) {
      return;
    }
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
      // 校验逻辑已提示原因，此处终止结算。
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

  function confirmRemoveItem(item) {
    if (state.editMode || removalPending.value) {
      return;
    }
    removeItemId.value = item.id;
    // #ifdef H5
    requestAnimationFrame(() => {
      if (removeItemId.value === item.id) {
        document.querySelector('.cart-remove-dialog__cancel')?.focus();
      }
    });
    // #endif
  }

  function cancelRemoveItem() {
    removeItemId.value = null;
  }

  async function removeItem() {
    const id = removeItemId.value;
    if (id === null || removingItem.value) {
      return;
    }
    removingItem.value = true;
    cancelRemoveItem();
    try {
      await cart.delete(id);
    } catch {
      // 删除失败时保留原购物车内容。
    } finally {
      removingItem.value = false;
    }
  }

  // #ifdef H5
  function handleRemoveDialogKey(event) {
    if (removeItemId.value === null || event.key !== 'Escape') {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    cancelRemoveItem();
  }

  onShow(() => window.addEventListener('keydown', handleRemoveDialogKey, true));
  // #endif
  onHide(() => {
    cancelRemoveItem();
    // #ifdef H5
    window.removeEventListener('keydown', handleRemoveDialogKey, true);
    // #endif
  });

  function onNumberChange(e, cartItem) {
    if (removalPending.value || !Number.isInteger(e) || e < 1) {
      return;
    }
    if (Number(cartItem.count) === e) {
      return;
    }
    cart.update({
      goods_id: cartItem.id,
      goods_num: e,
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
  .cart-remove-dialog {
    width: 330px;
    max-width: calc(100vw - 32px);
    box-sizing: border-box;
    padding: 20px;
    border: 1px solid var(--ui-Line);
    border-radius: 16px;
    background: var(--ui-BG);
    color: var(--ui-TC);
    font-size: 15px;
    line-height: 1.5;
    overflow-wrap: anywhere;
    &__title {
      font-size: 19px;
      font-weight: 650;
      margin-bottom: 8px;
    }
    &__actions {
      display: flex;
      gap: 10px;
      margin-top: 20px;
      .ss-reset-button {
        flex: 1 1 0;
        min-width: 0;
        min-height: 44px;
        padding: 8px 10px;
        border-radius: 9px;
        font-size: 15px;
        line-height: 1.35;
        white-space: normal;
        &:focus-visible {
          outline: 2px solid var(--shop-accent-text, var(--ui-BG-Main));
          outline-offset: 2px;
        }
      }
    }
    &__cancel {
      background: var(--ui-BG-2);
      color: var(--ui-TC);
    }
    &__confirm {
      background: var(--ui-BG-Main);
      color: var(--shop-action-text, var(--ui-BG-Main-TC));
    }
  }

  .cart-product-link {
    display: block;
    color: inherit;
    text-decoration: none;
    &:focus-visible {
      outline: 2px solid var(--shop-accent-text, var(--ui-BG-Main));
      outline-offset: -2px;
    }
    &--image {
      width: 100%;
      height: 100%;
    }
    &--title:hover {
      text-decoration: underline;
    }
  }

  .cart-product-image {
    display: block;
    width: 100%;
    height: 100%;
  }
  .cart-stock-note {
    color: var(--ui-TC-2);
    overflow-wrap: anywhere;
  }

  .cart-box {
    width: 100%;

    box-sizing: border-box;
    min-width: 0;
    .cart-content,
    .cart-heading {
      width: 100%;
    }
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
      min-height: 36px;
      padding: 0 20rpx;
      border: 1px solid var(--ui-Border, #ddd);
      border-radius: 28rpx;
      color: var(--shop-accent-text, var(--ui-TC));
      font-size: 26rpx;
      line-height: 1.2;
    }

    .cart-footer {
      box-sizing: border-box;
      min-height: 110rpx;
      gap: 16rpx;
      padding-top: 12rpx;
      padding-bottom: 12rpx;
      border-top: 1px solid var(--ui-Line);
      .footer-left {
        flex: 1;
        min-width: 0;
        gap: 8rpx;
      }
      .footer-right {
        flex-shrink: 0;
      }
      .check-box {
        min-height: 40px;
        padding-right: 0;
      }
      .cart-sum {
        text-align: right;
        font-size: 26rpx;
      }
      .price-text {
        white-space: nowrap;
        font-size: 31rpx;
        font-weight: 650;
        font-variant-numeric: tabular-nums;
      }
      background-color: var(--ui-BG, #fff);

      .pay-btn {
        box-sizing: border-box;
        min-width: 180rpx;
        min-height: 44px;
        padding: 12rpx 24rpx;
        white-space: normal;
        font-size: 28rpx;
        line-height: 28rpx;
        font-weight: 500;
        border-radius: 40rpx;
      }
    }

    @media (max-width: 520px) {
      .cart-footer {
        flex-wrap: wrap;
        gap: 0;
      }
      .cart-footer .footer-left,
      .cart-footer .footer-right,
      .cart-footer .pay-btn {
        flex: 0 0 100%;
        width: 100%;
      }
    }

    .cart-content {
      box-sizing: border-box;
      min-width: 0;
      padding-top: 20rpx;
      .cart-line {
        min-width: 0;
      }
      .check-box {
        flex-shrink: 0;
        min-height: 44px;
      }

      .goods-box {
        background-color: var(--ui-BG, #fff);
        position: relative;
        border: 1px solid var(--ui-Line);
        overflow: hidden;
      }
      // 下架商品
      .down-box {
        position: absolute;
        left: 0;
        top: 0;
        width: 100%;
        height: 100%;
        background: var(--ui-BG, #fff);
        opacity: 0.93;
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

  .web-cart-summary {
    display: none;
  }
  @media (min-width: 920px) {
    .web-storefront .web-cart-mobile-footer {
      display: none;
    }
    .web-storefront .cart-header {
      position: relative;
    }
    .web-storefront .cart-content {
      padding-inline: 0;
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(235px, 320px);
      gap: 13px 26px;
      align-items: start;
    }
    .web-storefront .cart-content .goods-box {
      grid-column: 1;
      margin: 0;
      border: 1px solid var(--ui-Line);
      border-radius: 14px;
      background: var(--ui-BG);
      padding: 8px;
    }
    .web-storefront .web-cart-summary {
      display: block;
      position: sticky;
      top: 15px;
      grid-column: 2;
      grid-row: 1;
      border: 1px solid var(--ui-Line);
      background: var(--ui-BG);
      padding: 20px;
      border-radius: 16px;
    }
    .web-storefront .web-cart-summary h2 {
      margin: 0 0 19px;
      font-size: 19px;
    }
    .web-storefront .web-cart-summary__select {
      color: var(--shop-accent-text);
      min-height: 44px;
      padding-inline: 9px;
      margin: 0 0 12px;
      border: 1px solid var(--ui-Line);
      border-radius: 8px;
    }
    .web-storefront .web-cart-summary__row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding-bottom: 19px;
      color: var(--ui-TC-2);
    }
    .web-storefront .web-cart-summary__row strong {
      color: var(--shop-price);
      font-size: 21px;
    }
    .web-storefront .web-cart-summary__action {
      width: 100%;
      min-height: 46px;
      background: var(--ui-BG-Main);
      color: var(--shop-action-text);
      font-size: 15px;
      font-weight: 650;
      border-radius: 10px;
    }
    .web-storefront .web-cart-summary__action[disabled] {
      background: var(--ui-BG-2) !important;
      color: var(--ui-Disabled-TC) !important;
    }
  }

  .web-cart-table__head,
  .web-cart-qty {
    display: none;
  }
  @media (min-width: 920px) {
    .web-storefront .page-body .web-cart-table {
      --quantity-width: 140px;
      --price-width: clamp(90px, 10vw, 144px);
      --row-inset: clamp(14px, 1.6vw, 24px);
      min-width: 0;
      color: var(--ui-TC);
      background: var(--ui-BG);
      border: 1px solid var(--ui-Line);
      border-radius: 14px;
      overflow: hidden;

      .web-cart-table__head,
      :deep(.ss-order-card-warp) {
        display: grid !important;
        grid-template-columns: minmax(0, 1fr) var(--price-width) var(--quantity-width);
        align-items: center;
        gap: 8px;
        padding: 16px var(--row-inset) !important;
        margin: 0 !important;
        background: transparent !important;
      }
      .web-cart-table__head {
        font-size: 14px;
        font-weight: 600;
        background: var(--ui-BG-2) !important;
        text-align: center;
        > :first-child {
          text-align: left;
        }
      }
      :deep(.ss-order-card-warp) {
        grid-template-columns: clamp(72px, 7vw, 96px) minmax(0, 1fr) var(--price-width) var(
            --quantity-width
          );
        grid-template-rows: auto auto;
        .box-right,
        .line-meta,
        .line-price {
          display: contents !important;
        }
        .groupon-box,
        .box-right > :last-child {
          display: none;
        }
        .img-box {
          grid-area: 1 / 1 / 3 / 2;
          margin: 0;
          &,
          .order-img {
            width: 100% !important;
            height: auto !important;
            aspect-ratio: 1;
          }
        }
        .title-text,
        .spec-text {
          grid-column: 2;
          margin: 0 0 0 6px;
          overflow-wrap: anywhere;
        }
        .title-text {
          grid-row: 1;
          align-self: end;
          font-size: 16px;
          line-height: 1.4;
        }
        .title-text:not(:has(+ .spec-text)) {
          grid-row: 1 / 3;
          align-self: center;
        }
        .spec-text {
          grid-row: 2;
          align-self: start;
          font-size: 14px;
        }
        .price-text,
        .tool-box {
          grid-row: 1 / 3;
          justify-self: center;
          font-size: 16px;
          font-variant-numeric: tabular-nums;
          margin: 0;
        }
        .price-text {
          grid-column: 3;
        }
        .tool-box {
          grid-column: 4;
        }
      }
    }

    .web-storefront .page-main .page-body .cart-box {
      --rail: clamp(268px, 28vw, 360px);
      .cart-header {
        min-height: 44px;
        background: transparent !important;
      }
      .cart-item-count,
      .cart-edit,
      .web-cart-summary__select {
        font-size: 15px;
        line-height: 1.4;
      }
      .cart-edit,
      .web-cart-summary__select {
        min-width: 72px;
        padding: 8px 16px;
      }
      .cart-content {
        padding-top: 16px;
      }
      .cart-line :deep(.uni-numbox__value) {
        width: 46px;
        font-size: 16px;
      }
      .cart-heading {
        width: calc(100% - var(--rail) - 24px) !important;
      }
      .cart-content {
        grid-template-columns: minmax(0, 1fr) var(--rail) !important;
      }
      .web-cart-table {
        grid-column: 1;
        grid-row: 1;
      }
      .web-cart-table .goods-box {
        border: 0;
        border-top: 1px solid var(--ui-Line);
        border-radius: 0;
        padding: 0;
        margin: 0;
        &:hover {
          background: var(--ui-BG-1);
        }
      }
      .cart-line .check-box {
        padding: 0 0 0 var(--row-inset);
        cursor: pointer;
      }
      .cart-line :deep(.ss-order-card-warp) {
        padding-left: 8px !important;
      }
      .web-cart-qty {
        display: inline;
      }
      .cart-line :deep(.img-box) {
        margin-right: 0 !important;
      }
      .web-cart-summary__row {
        border-top: 1px solid var(--ui-Line);
        padding-top: 20px;
        font-size: 16px;
      }
    }
  }
  /* #endif */
</style>

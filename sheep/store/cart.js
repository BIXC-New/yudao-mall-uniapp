import { privateSession } from '@/sheep/helper/private-session.mjs';
import { defineStore } from 'pinia';
import CartApi from '@/sheep/api/trade/cart';

let listRequest = 0;

const cart = defineStore('cart', {
  state: () => ({
    list: [], // 购物车列表（invalidList + validList）
    confirmedAdds: [], // 已加购但尚未被列表确认的购物项，不计入金额和勾选状态
    selectedIds: [], // 已选列表
    isAllSelected: false, // 是否全选
    totalPriceSelected: null, // 服务端计算的已选商品小计（分）
    newList: [], // 除去已下架的购物车列表（validList）
    editMode: false, // 是否是编辑模式
  }),
  getters: {
    // 未选规格时按商品判断；选中规格后仅看该 SKU，不受购物车勾选状态影响。
    containsProduct: (state) => (spuId, skuId) => {
      if (!spuId) {
        return false;
      }
      const matches = (spu, sku) =>
        String(spuId) === String(spu) && (skuId == null || String(skuId) === String(sku));
      return (
        state.list.some((item) => item.count > 0 && matches(item.spu?.id, item.sku?.id)) ||
        state.confirmedAdds.some((item) => matches(item.spuId, item.skuId))
      );
    },
  },
  actions: {
    // 获取购物车列表
    async getList() {
      const stamp = privateSession().epoch();
      const request = ++listRequest;
      this.totalPriceSelected = null;
      const { data, code } = await CartApi.getCartList();
      if (request === listRequest && privateSession().valid(stamp) && code === 0) {
        this.confirmedAdds = [];
        this.setList(
          [...data.validList, ...data.invalidList],
          data.validList,
          data.selectedTotalPrice,
        );
      }
    },

    setList(list, validList, selectedTotalPrice) {
      this.list = list;
      this.newList = validList;
      // 计算各种关联属性
      this.selectedIds = [];
      this.isAllSelected = true;
      const validTotal =
        (Number.isSafeInteger(selectedTotalPrice) && selectedTotalPrice >= 0) ||
        (typeof selectedTotalPrice === 'string' && /^(0|[1-9]\d*)$/.test(selectedTotalPrice));
      this.totalPriceSelected = !this.editMode && validTotal ? selectedTotalPrice : null;
      (this.editMode ? this.list : this.newList).forEach((item) => {
        if (item.selected) {
          this.selectedIds.push(item.id);
        } else {
          this.isAllSelected = false;
        }
      });
    },

    onChangeEditMode(flag) {
      this.editMode = flag;
      this.selectedIds = [];
      this.getList();
    },

    // 添加购物车
    async add(goodsInfo, spuId) {
      const stamp = privateSession().epoch();
      // 添加购物项
      const result = await CartApi.addCart({
        skuId: goodsInfo.id,
        count: goodsInfo.goods_num,
      });
      if (result?.code !== 0 || !privateSession().valid(stamp)) {
        return false;
      }
      // 加购已由服务端确认。即使随后列表请求失败，也不再引导重复加购。
      if (spuId && !this.confirmedAdds.some((item) => item.id === result.data)) {
        this.confirmedAdds.push({ id: result.data, spuId, skuId: goodsInfo.id });
      }
      // 购物车修改成功后尽力刷新数量；刷新失败不回滚购物车操作。
      await this.getList().catch(() => {});
      return privateSession().valid(stamp);
    },

    // 更新购物车
    async update(goodsInfo) {
      listRequest++;
      this.totalPriceSelected = null;
      const { code } = await CartApi.updateCartCount({
        id: goodsInfo.goods_id,
        count: goodsInfo.goods_num,
      });
      if (code === 0) {
        await this.getList();
      }
    },

    // 移除购物车
    async delete(ids) {
      listRequest++;
      this.totalPriceSelected = null;
      const stamp = privateSession().epoch();
      let idsTemp = '';
      if (Array.isArray(ids)) {
        idsTemp = ids.join(',');
      } else {
        idsTemp = ids;
      }
      const { code } = await CartApi.deleteCart(idsTemp);
      if (code === 0 && privateSession().valid(stamp)) {
        const removed = new Set(String(idsTemp).split(','));
        const keep = (item) => !removed.has(String(item.id));
        this.confirmedAdds = this.confirmedAdds.filter(keep);
        this.setList(this.list.filter(keep), this.newList.filter(keep));
        await this.getList();
      }
    },

    // 单选购物车商品
    async selectSingle(goodsId) {
      listRequest++;
      this.totalPriceSelected = null;
      const { code } = await CartApi.updateCartSelected({
        ids: [goodsId],
        selected: !this.selectedIds.includes(goodsId), // 取反
      });
      if (code === 0) {
        await this.getList();
      }
    },

    // 全选购物车商品
    async selectAll(flag) {
      listRequest++;
      this.totalPriceSelected = null;
      const { code } = await CartApi.updateCartSelected({
        ids: this.list.map((item) => item.id),
        selected: flag,
      });
      if (code === 0) {
        await this.getList();
      }
    },

    // 清空购物车。注意，仅用于用户退出时，重置数据
    emptyList() {
      this.confirmedAdds = [];
      this.list = [];
      this.newList = [];
      this.editMode = false;
      this.selectedIds = [];
      this.isAllSelected = false;
      this.totalPriceSelected = null;
    },
  },
  // 私有数据重新向已认证的服务端查询，不从共享存储恢复。
  persist: { enabled: false },
});

export default cart;

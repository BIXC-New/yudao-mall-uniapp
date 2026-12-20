import request from '@/sheep/request';
import { buildSettlementQuery } from './settlement-query.mjs';

const OrderApi = {
  // 计算订单信息
  settlementOrder: (data, { quiet = false } = {}) => {
    const queryString = buildSettlementQuery(data);
    return request({
      url: `/trade/order/settlement?${queryString}`,
      method: 'GET',
      custom: {
        showError: !quiet,
        showLoading: true,
      },
    });
  },
  // 获得商品结算信息
  getSettlementProduct: (spuIds, sessionEpoch) => {
    return request({
      url: '/trade/order/settlement-product',
      method: 'GET',
      params: { spuIds },
      custom: {
        sessionEpoch,
        showLoading: false,
        showError: false,
      },
    });
  },
  getStorefrontPaymentChannels: (payOrderId) =>
    request({
      url: '/trade/order/payment-channels',
      method: 'GET',
      params: payOrderId == null ? {} : { payOrderId },
      custom: { auth: true, showLoading: false, showError: false },
    }),
  // 创建订单
  createOrder: (data, { quiet = false } = {}) => {
    return request({
      url: `/trade/order/create`,
      method: 'POST',
      data,
      custom: { showError: !quiet },
    });
  },
  // 获得订单详细：sync 是可选参数
  getOrderDetail: (id, sync, quiet = false) => {
    return request({
      url: `/trade/order/get-detail`,
      method: 'GET',
      params: {
        id,
        sync: sync === 'local' ? true : sync,
        ...(sync === true && { syncChannel: true }),
      },
      custom: {
        showLoading: false,
        ...(quiet && { showError: false }),
      },
    });
  },
  // 订单列表
  getOrderPage: (params) => {
    return request({
      url: '/trade/order/page',
      method: 'GET',
      params,
      custom: {
        showLoading: false,
      },
    });
  },
  // 确认收货
  receiveOrder: (id) => {
    return request({
      url: `/trade/order/receive`,
      method: 'PUT',
      params: {
        id,
      },
    });
  },
  // 取消订单
  cancelOrder: (id) => {
    return request({
      url: `/trade/order/cancel`,
      method: 'DELETE',
      params: {
        id,
      },
    });
  },
  // 删除订单
  deleteOrder: (id) => {
    return request({
      url: `/trade/order/delete`,
      method: 'DELETE',
      params: {
        id,
      },
    });
  },
  // 获得交易订单的物流轨迹
  getOrderExpressTrackList: (id) => {
    return request({
      url: `/trade/order/get-express-track-list`,
      method: 'GET',
      params: {
        id,
      },
    });
  },
  // 获得交易订单数量
  getOrderCount: () => {
    return request({
      url: '/trade/order/get-count',
      method: 'GET',
      custom: {
        showLoading: false,
        auth: true,
      },
    });
  },
  // 创建单个评论
  createOrderItemComment: (data) => {
    return request({
      url: `/trade/order/item/create-comment`,
      method: 'POST',
      data,
    });
  },
};

export default OrderApi;

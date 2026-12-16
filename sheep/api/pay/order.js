import request from '@/sheep/request';

const PayOrderApi = {
  // 获得支付订单
  getOrder: (id, sync, no, quiet = false) => {
    const params = {};
    if (id) params.id = id;
    if (no) params.no = no;
    if (sync !== undefined) params.sync = sync;
    return request({
      url: '/pay/order/get',
      method: 'GET',
      params,
      ...(quiet && { custom: { showLoading: false, showError: false } }),
    });
  },
  // 提交支付订单
  submitOrder: (data) => {
    return request({
      url: '/pay/order/submit',
      method: 'POST',
      // Scoped payment codes are single-use; never queue them for automatic token refresh.
      ...(data?.weixinCode && { custom: { credential: true, auth: true } }),
      data,
    });
  },
};

export default PayOrderApi;

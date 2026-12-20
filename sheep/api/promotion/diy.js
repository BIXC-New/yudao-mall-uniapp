import { APP_PAGE } from '@/sheep/helper/storefront-contract.mjs';
import request from '@/sheep/request';

const DiyApi = {
  getStorefrontPage: (params) =>
    request({
      url: APP_PAGE,
      method: 'GET',
      params,
      custom: { isToken: false, showError: false, showLoading: false },
    }),
  // 兼容旧地址，响应只包含当前租户默认商城应用的发布快照。
  getDefaultAppDecoration: () => {
    return request({
      url: '/promotion/diy-template/used',
      method: 'GET',
      custom: {
        showError: false,
        showLoading: false,
      },
    });
  },
};

export default DiyApi;

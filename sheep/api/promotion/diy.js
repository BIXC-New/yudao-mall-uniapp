import { APP_PAGE } from '@/sheep/helper/storefront-contract.mjs';
import request from '@/sheep/request';

const DiyApi = {
  getStorefrontPage: (appKey, pageKey) =>
    request({
      url: APP_PAGE,
      method: 'GET',
      params: { appKey, pageKey },
      custom: { isToken: false, showError: false, showLoading: false },
    }),
  getUsedDiyTemplate: () => {
    return request({
      url: '/promotion/diy-template/used',
      method: 'GET',
      custom: {
        showError: false,
        showLoading: false,
      },
    });
  },
  getDiyTemplate: (id) => {
    return request({
      url: '/promotion/diy-template/get',
      method: 'GET',
      params: {
        id
      },
      custom: {
        showError: false,
        showLoading: false,
      },
    });
  },
  getDiyPage: (id) => {
    return request({
      url: '/promotion/diy-page/get',
      method: 'GET',
      params: {
        id
      }
    });
  },
};

export default DiyApi;

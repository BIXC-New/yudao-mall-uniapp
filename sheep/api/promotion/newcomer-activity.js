import request from '@/sheep/request';

const publicGet = (url, params) =>
  request({
    url,
    method: 'GET',
    params,
    custom: { isToken: false, showLoading: false, showError: false },
  });

export default {
  checkEligibility: (activityId, skuId, sessionEpoch) =>
    request({
      url: '/trade/order/newcomer-eligibility',
      method: 'GET',
      params: { activityId, skuId },
      custom: { auth: true, sessionEpoch, showLoading: false, showError: false },
    }),
  getHome: () => publicGet('/promotion/discount-activity/newcomer-home'),
  getPage: (pageKey, activityId) =>
    publicGet('/promotion/discount-activity/newcomer-page', {
      pageKey,
      ...(activityId != null ? { activityId } : {}),
    }),
};

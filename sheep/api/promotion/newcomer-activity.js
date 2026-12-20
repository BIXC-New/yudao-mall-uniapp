import request from '@/sheep/request';

const publicGet = (url, params, sessionEpoch) =>
  request({
    url,
    method: 'GET',
    params,
    // 已登录时传当前会话用于服务端匹配活动人群，游客仍可匿名浏览。
    custom: { sessionEpoch, auth: false, showLoading: false, showError: false },
  });

export default {
  checkEligibility: (activityId, skuId, sessionEpoch) =>
    request({
      url: '/trade/order/newcomer-eligibility',
      method: 'GET',
      params: { activityId, skuId },
      custom: { auth: true, sessionEpoch, showLoading: false, showError: false },
    }),
  getHome: (sessionEpoch) =>
    publicGet('/promotion/discount-activity/activity-home', undefined, sessionEpoch),
  getPage: (pageKey, activityId, sessionEpoch) =>
    publicGet(
      '/promotion/discount-activity/activity-page',
      { pageKey, ...(activityId != null ? { activityId } : {}) },
      sessionEpoch,
    ),
};

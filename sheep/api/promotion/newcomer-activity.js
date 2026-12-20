import request from '@/sheep/request';

const publicGet = (url, params) =>
  request({
    url,
    method: 'GET',
    params,
    custom: { isToken: false, showLoading: false, showError: false },
  });

export default {
  getHome: () => publicGet('/promotion/discount-activity/newcomer-home'),
  getPage: (pageKey, activityId) =>
    publicGet('/promotion/discount-activity/newcomer-page', {
      pageKey,
      ...(activityId != null ? { activityId } : {}),
    }),
};

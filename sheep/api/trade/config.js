import request from '@/sheep/request';

const TradeConfigApi = {
  getMallLanguage: () =>
    request({
      url: '/trade/config/mall-language',
      method: 'GET',
      timeout: 3000,
      custom: {
        showLoading: false,
        showError: false,
        isToken: false,
        skipMallLocale: true,
      },
    }),
  // 获得交易配置
  getTradeConfig: () => {
    return request({
      url: `/trade/config/get`,
      method: 'GET',
      custom: {
        showLoading: false,
      },
    });
  },
};

export default TradeConfigApi;

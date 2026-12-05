import request from '@/sheep/request';

export const previewLocalDelivery = (spuId, latitude, longitude) =>
  request({
    url: '/trade/delivery/local/preview',
    method: 'POST',
    data: { spuId, latitude, longitude },
    custom: { auth: true },
  });

const DeliveryApi = {
  // 获得快递公司列表
  getDeliveryExpressList: () => {
    return request({
      url: `/trade/delivery/express/list`,
      method: 'get',
    });
  },
  // 获得自提门店列表
  getDeliveryPickUpStoreList: (params) => {
    return request({
      url: `/trade/delivery/pick-up-store/list`,
      method: 'GET',
      params,
    });
  },
  // 获得自提门店
  getDeliveryPickUpStore: (id) => {
    return request({
      url: `/trade/delivery/pick-up-store/get`,
      method: 'GET',
      params: {
        id,
      },
    });
  },
};

export default DeliveryApi;

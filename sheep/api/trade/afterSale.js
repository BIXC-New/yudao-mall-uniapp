import request, { getAccessToken, getTenantId } from '@/sheep/request';
import { apiAllowed, baseUrl, apiPath, sslVerify } from '@/sheep/config';
import { getLocaleHeaders } from '@/sheep/i18n';
import { evidenceContentPath, uploadEvidence } from '@/sheep/helper/after-sale-evidence.mjs';

const AfterSaleApi = {
  uploadEvidence: (filePath, orderItemId) => {
    const token = getAccessToken();
    if (!apiAllowed || !token) {
      return Promise.resolve(null);
    }
    return uploadEvidence((options) => uni.uploadFile(options), {
      url: baseUrl + apiPath + '/trade/after-sale/evidence/upload',
      header: {
        ...getLocaleHeaders(),
        'tenant-id': getTenantId(),
        Authorization: `Bearer ${token}`,
      },
      orderItemId,
      filePath,
    });
  },
  async downloadEvidence(afterSaleId, ref) {
    const path = evidenceContentPath(afterSaleId, ref);
    const token = getAccessToken();
    if (!path || !apiAllowed || !token) {
      return null;
    }
    const tenant = getTenantId();
    const url = baseUrl + apiPath + path;
    const header = { 'tenant-id': tenant, Authorization: `Bearer ${token}` };
    const sameSession = () => token === getAccessToken() && tenant === getTenantId();
    try {
      // #ifdef H5
      const response = await fetch(url, {
        headers: header,
        cache: 'no-store',
        redirect: 'error',
        credentials: 'omit',
      });
      if (
        !response.ok ||
        !['image/jpeg', 'image/png'].includes(response.headers.get('content-type')?.split(';')[0])
      ) {
        return null;
      }
      const blob = await response.blob();
      return sameSession() ? URL.createObjectURL(blob) : null;
      // #endif
      // #ifndef H5
      return await new Promise((resolve) =>
        uni.downloadFile({
          url,
          header,
          sslVerify,
          success: (result) =>
            resolve(result.statusCode === 200 && sameSession() ? result.tempFilePath : null),
          fail: () => resolve(null),
        }),
      );
      // #endif
    } catch {
      return null;
    }
  },
  // 获得售后分页
  getAfterSalePage: (params) => {
    return request({
      url: `/trade/after-sale/page`,
      method: 'GET',
      params,
      custom: {
        showLoading: false,
      },
    });
  },
  // 创建售后
  createAfterSale: (data) => {
    return request({
      url: `/trade/after-sale/create`,
      method: 'POST',
      data,
    });
  },
  // 获得售后
  getAfterSale: (id) => {
    return request({
      url: `/trade/after-sale/get`,
      method: 'GET',
      params: {
        id,
      },
    });
  },
  // 取消售后
  cancelAfterSale: (id) => {
    return request({
      url: `/trade/after-sale/cancel`,
      method: 'DELETE',
      params: {
        id,
      },
    });
  },
  // 获得售后日志列表
  getAfterSaleLogList: (afterSaleId) => {
    return request({
      url: `/trade/after-sale-log/list`,
      method: 'GET',
      params: {
        afterSaleId,
      },
    });
  },
  // 退回货物
  deliveryAfterSale: (data) => {
    return request({
      url: `/trade/after-sale/delivery`,
      method: 'PUT',
      data,
    });
  },
};

export default AfterSaleApi;

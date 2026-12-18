import { t } from '@/sheep/i18n';
import { apiAllowed, baseUrl, apiPath } from '@/sheep/config';
import { getAccessToken, getTenantId, prepareStorefront } from '@/sheep/request';
import { storefrontFailed, storefrontHeaders } from '@/sheep/helper/storefront';
import { getLocaleHeaders, localizeServerMessage } from '@/sheep/i18n';

const FileApi = {
  // 上传文件
  uploadFile: async (file, directory = '') => {
    await prepareStorefront();
    if (!apiAllowed || storefrontFailed.value) {
      uni.showToast({ title: t('请使用安全连接'), icon: 'none' });
      return Promise.resolve(false);
    }
    uni.showLoading({
      title: t('上传中'),
    });
    const token = getAccessToken();
    return new Promise((resolve) => {
      uni.uploadFile({
        url: baseUrl + apiPath + '/infra/file/upload',
        filePath: file,
        name: 'file',
        header: {
          Accept: '*/*',
          ...getLocaleHeaders(),
          'tenant-id': getTenantId(),
          ...storefrontHeaders(),
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        formData: {
          directory,
        },
        success: (uploadFileRes) => {
          let result;
          try {
            result = JSON.parse(uploadFileRes.data);
          } catch {
            /* invalid upload response */
          }
          if (
            uploadFileRes.statusCode !== 200 ||
            !result ||
            result.error === 1 ||
            result.code !== 0
          ) {
            uni.showToast({
              icon: 'none',
              title: localizeServerMessage(result?.msg, t('上传失败')),
            });
            return resolve(false);
          }
          return resolve(result);
        },
        fail: () => resolve(false),
        complete: () => {
          uni.hideLoading();
        },
      });
    });
  },
};

export default FileApi;

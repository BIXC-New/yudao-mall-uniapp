import { t } from '@/sheep/i18n';
import request from '@/sheep/request';
import passwordRequest from './password';

const UserApi = {
  agePolicy: () => request({ url: '/member/auth/age-policy', method: 'GET',
    custom: { showLoading: false, showError: false, isToken: false } }),
  ageStatus: () => request({ url: '/member/user/age-status', method: 'GET',
    custom: { auth: true, showLoading: false, showError: false } }),
  completeAge: ({ birthday, sex }) => request({
    url: '/member/user/complete-age-profile', method: 'PUT', data: { birthday, sex },
    custom: { auth: true, credential: true, showError: false },
  }),
  // 获得基本信息
  getUserInfo: () => {
    return request({
      url: '/member/user/get',
      method: 'GET',
      custom: {
        showLoading: false,
        auth: true,
      },
    });
  },
  // 修改基本信息
  updateUser: (data) => {
    return request({
      url: '/member/user/update',
      method: 'PUT',
      data,
      custom: {
        auth: true,
        showSuccess: true,
        successMsg: t('更新成功')
      },
    });
  },
  // 修改用户手机
  updateUserMobile: (data) => {
    return request({
      url: '/member/user/update-mobile',
      method: 'PUT',
      data,
      custom: {
        loadingMsg: t('验证中'),
        showSuccess: true,
        successMsg: t('修改成功')
      },
    });
  },
  // 基于微信小程序的授权码，修改用户手机
  updateUserMobileByWeixin: (code) => {
    return request({
      url: '/member/user/update-mobile-by-weixin',
      method: 'PUT',
      data: {
        code
      },
      custom: {
        showSuccess: true,
        loadingMsg: t('获取中'),
        successMsg: t('修改成功')
      },
    });
  },
  // 修改密码
  updateUserPassword: (data) => {
    return passwordRequest({
      url: '/member/user/update-password',
      data,
      custom: {
        loadingMsg: t('验证中'),
        showSuccess: true,
        successMsg: t('修改成功')
      },
    });
  },
  // 重置密码
  resetUserPassword: (data) => {
    return passwordRequest({
      url: '/member/user/reset-password',
      data,
      custom: {
        loadingMsg: t('验证中'),
        showSuccess: true,
        successMsg: t('修改成功')
      }
    });
  },

};

export default UserApi;

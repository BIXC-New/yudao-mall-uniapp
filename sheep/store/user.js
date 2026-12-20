import { privateSession } from '@/sheep/helper/private-session.mjs';
import { browserCookieAuth } from '@/sheep/config';
import { defineStore } from 'pinia';
import $share from '@/sheep/platform/share';
import { clone, cloneDeep } from '@/sheep/helper/lodash';
import modal from './modal';
import cart from './cart';
import app from './app';
import { showAuthModal } from '@/sheep/hooks/useModal';
import UserApi from '@/sheep/api/member/user';
import PayWalletApi from '@/sheep/api/pay/wallet';
import OrderApi from '@/sheep/api/trade/order';
import CouponApi from '@/sheep/api/promotion/coupon';

// 默认用户信息
const defaultUserInfo = {
  avatar: '', // 头像
  nickname: '', // 昵称
  gender: 0, // 性别
  mobile: '', // 手机号
  point: 0, // 积分
};

// 默认钱包信息
const defaultUserWallet = {
  balance: 0, // 余额
};

// 默认订单、优惠券等其他资产信息
const defaultNumData = {
  unusedCouponCount: 0,
  orderCount: {
    allCount: 0,
    unpaidCount: 0,
    undeliveredCount: 0,
    deliveredCount: 0,
    uncommentedCount: 0,
    afterSaleCount: 0,
  },
};

const user = defineStore('user', {
  state: () => {
    uni.removeStorageSync('user-store');
    uni.removeStorageSync('cart-store');
    if (browserCookieAuth) {
      uni.removeStorageSync('refresh-token');
    }
    return {
      userInfo: clone(defaultUserInfo), // 用户信息
      userWallet: clone(defaultUserWallet), // 用户钱包信息
      isLogin: !!privateSession().token(), // 登录状态
      sessionEpoch: privateSession().epoch(), // 用于清理只适用于上一会话的优惠展示
      numData: cloneDeep(defaultNumData), // 用户其他数据
      lastUpdateTime: 0, // 上次更新时间
    };
  },

  actions: {
    // 获取用户信息
    async getInfo(includeBirthdayStatus = false) {
      const stamp = privateSession().epoch();
      const { code, data } = await UserApi.getUserInfo();
      if (!privateSession().valid(stamp) || code !== 0 || !data) {
        return;
      }
      const { birthday, ...profile } = data;
      this.userInfo = profile;
      return includeBirthdayStatus ? { ...profile, birthdayRegistered: birthday != null } : profile;
    },

    // 获得用户钱包
    async getWallet() {
      const stamp = privateSession().epoch();
      const { code, data } = await PayWalletApi.getPayWallet();
      if (!privateSession().valid(stamp) || code !== 0) {
        return;
      }
      this.userWallet = data;
    },

    // 获取订单、优惠券等其他资产信息
    getNumData() {
      const stamp = privateSession().epoch();
      OrderApi.getOrderCount().then((res) => {
        if (privateSession().valid(stamp) && res.code === 0) {
          this.numData.orderCount = res.data;
        }
      });
      CouponApi.getUnusedCouponCount().then((res) => {
        if (privateSession().valid(stamp) && res.code === 0) {
          this.numData.unusedCouponCount = res.data;
        }
      });
    },

    // 设置 token
    setToken(token = '', refreshToken = '', rotation = false) {
      if (!rotation) {
        this.clearPrivateData();
      }
      privateSession().replace(token, browserCookieAuth ? '' : refreshToken, rotation);
      this.isLogin = !!token;
      this.sessionEpoch = privateSession().epoch();
      if (!token) {
        modal().wechatProfilePending = false;
      } else if (!rotation) {
        this.loginAfter();
      }
      return this.isLogin;
    },

    detachIfChanged() {
      if (!privateSession().detach()) {
        return;
      }
      this.isLogin = false;
      this.sessionEpoch = privateSession().epoch();
      modal().wechatProfilePending = false;
      this.clearPrivateData();
    },

    // 更新用户相关信息 (手动限流，5 秒之内不刷新)
    async updateUserData() {
      if (!this.isLogin) {
        this.resetUserData();
        return;
      }
      // 防抖，5 秒之内不刷新
      const nowTime = new Date().getTime();
      if (this.lastUpdateTime + 5000 > nowTime) {
        return;
      }
      this.lastUpdateTime = nowTime;

      // 获取最新信息
      const stamp = privateSession().epoch();
      const profile = await this.getInfo();
      if (!privateSession().valid(stamp)) {
        return;
      }
      this.getWallet();
      this.getNumData();
      return profile;
    },

    // 重置用户默认数据
    resetUserData() {
      // 清空 token
      this.setToken();
    },

    clearPrivateData() {
      this.lastUpdateTime = 0;
      app().shareInfo = {};
      // 清空用户相关的缓存
      this.userInfo = clone(defaultUserInfo);
      this.userWallet = clone(defaultUserWallet);
      this.numData = cloneDeep(defaultNumData);
      // 清空购物车的缓存
      cart().emptyList();
    },

    // 登录后，加载各种信息
    async loginAfter() {
      const token = privateSession().token();
      if (!token || !this.isLogin) {
        return;
      }
      const gate = modal();
      this.lastUpdateTime = 0;
      const profile = await this.updateUserData();
      if (token !== privateSession().token()) {
        return;
      }

      // 加载购物车
      cart().getList();
      // 登录后设置全局分享参数
      $share.getShareInfo();

      // 提醒绑定手机号
      if (app().platform.bind_mobile && !this.userInfo.mobile) {
        showAuthModal('changeMobile');
      }
      // #ifdef MP-WEIXIN
      else if (gate.wechatProfilePending && profile && (!profile.avatar || !profile.nickname)) {
        showAuthModal('mpAuthorization');
      }
      gate.wechatProfilePending = false;
      // #endif

      // 绑定推广员
      $share.bindBrokerageUser();
    },

    // 登出系统
    async logout() {
      this.resetUserData();
      return !this.isLogin;
    },
  },
  // 私有数据重新向已认证的服务端查询，不从共享存储恢复。
  persist: { enabled: false },
});

export default user;

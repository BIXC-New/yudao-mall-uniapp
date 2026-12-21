import { showThemedModal } from '@/sheep/helper/themed-modal.mjs';
import { currentStorefrontLocator, storefront, storefrontFailed } from '@/sheep/helper/storefront';
import { getAccessToken, prepareStorefront } from '@/sheep/request';
import { payStorefrontWeixin } from '@/sheep/helper/storefront-wx-pay.mjs';
import {
  payStorefrontAlipay,
  paymentTitle,
  supportedChannels,
} from '@/sheep/helper/storefront-payment.mjs';
import { t } from '@/sheep/i18n';
import sheep from '@/sheep';
import { isWebStorefront } from '@/sheep/helper/use-web-storefront';
import { webAlipayChannel, isAlipayRedirect } from '@/sheep/helper/web-storefront.mjs';
// #ifdef H5
import $wxsdk from '@/sheep/libs/sdk-h5-weixin';
// #endif
import { isHttpsDestination } from '@/sheep/helper/safe-navigation.mjs';
import { getRootUrl } from '@/sheep/helper';
import PayOrderApi from '@/sheep/api/pay/order';

/**
 * 支付
 *
 * @param {String} payment = ['wechat','alipay','wallet','mock']  	- 支付方式
 * @param {String} orderType = ['goods','recharge','groupon']  	- 订单类型
 * @param {String} id					- 订单号
 */

export default class SheepPay {
  constructor(payment, orderType, id, scoped = false) {
    this.scoped = scoped;
    this.payment = payment;
    this.id = id;
    this.orderType = orderType;
    this.completion = this.payAction().catch(() => this.payResult('fail'));
  }

  async payAction() {
    await prepareStorefront();
    if (storefrontFailed.value) {
      return this.payResult('fail');
    }
    this.scoped ||= !!storefront.value;
    if (this.scoped) {
      if (this.orderType === 'recharge') {
        return this.payResult('fail');
      }
      if (this.payment === 'wallet') {
        return this.walletPay();
      }
      // #ifdef MP-WEIXIN
      if (this.payment === 'wx_lite' && sheep.$platform.name === 'WechatMiniProgram') {
        return this.storefrontWeixinPay();
      }
      // #endif
      if (
        supportedChannels(sheep.$platform.name, isPaymentDesktop()).includes(this.payment) &&
        this.payment.startsWith('alipay_')
      ) {
        return this.storefrontAlipay();
      }
      return this.payResult('fail');
    }
    const payAction = {
      WechatOfficialAccount: {
        wechat: () => this.wechatOfficialAccountPay(),
        alipay: () => this.redirectPay(),
        wallet: () => this.walletPay(),
        mock: () => this.mockPay(),
      },
      WechatMiniProgram: {
        wechat: () => this.wechatMiniProgramPay(),
        alipay: () => this.copyPayLink(),
        wallet: () => this.walletPay(),
        mock: () => this.mockPay(),
      },
      App: {
        wechat: () => this.wechatAppPay(),
        alipay: () => this.alipay(),
        wallet: () => this.walletPay(),
        mock: () => this.mockPay(),
      },
      H5: {
        wechat: () => this.wechatWapPay(),
        alipay: () => this.redirectPay(),
        alipay_pc: () => this.alipayPcPay(),
        wallet: () => this.walletPay(),
        mock: () => this.mockPay(),
      },
    };
    const platform = sheep.$platform.name;
    const handlers = Object.prototype.hasOwnProperty.call(payAction, platform)
      ? payAction[platform]
      : undefined;
    const action =
      handlers && Object.prototype.hasOwnProperty.call(handlers, this.payment)
        ? handlers[this.payment]
        : undefined;
    return action ? action() : this.payResult('fail');
  }

  // 预支付
  async prepay(channel, returnUrl, displayMode) {
    if (this.scoped && (channel !== 'wallet' || this.orderType === 'recharge')) {
      this.payResult('fail');
      return {};
    }
    const data = {
      id: this.id,
      channelCode: channel,
      ...(!this.scoped && { channelExtras: {} }),
      ...(returnUrl && { returnUrl }),
      ...(displayMode && { displayMode }),
    };
    if (['wx_pub', 'wx_lite'].includes(channel)) {
      const openid = await sheep.$platform.useProvider('wechat').getOpenid(true);
      if (!openid) {
        this.bindWeixin();
        return {};
      }
      data.channelExtras.openid = openid;
    }

    const response = await PayOrderApi.submitOrder(data);
    if (response?.code === 0) return response;
    if (
      ['wx_pub', 'wx_lite'].includes(channel) &&
      /无效的openid|下单账号与支付账号不一致/.test(response?.msg || '')
    ) {
      this.bindWeixin();
    } else {
      this.payResult('fail');
    }
    return response || {};
  }

  // #ifdef H5
  // 微信公众号 JSSDK 支付
  async wechatOfficialAccountPay() {
    let { code, data } = await this.prepay('wx_pub');
    if (code !== 0) {
      return;
    }
    const payConfig = JSON.parse(data.displayContent);
    return new Promise((resolve) => {
      $wxsdk.wxpay(payConfig, {
        success: () => resolve(this.payResult('success')),
        cancel: () => resolve(this.payResult('cancel')),
        fail: () => resolve(this.payResult('fail')),
      });
    });
  }

  // 浏览器支付归来后，只使用服务端查单结论。
  async wechatWapPay() {
    const returnUrl = this.getResultUrl();
    const { code, data } = await this.prepay('wx_wap', returnUrl);
    if (code !== 0) return;
    if (data?.displayMode !== 'url' || !isHttpsDestination(data.displayContent)) {
      return this.payResult('fail');
    }
    const gateway = new URL(data.displayContent);
    gateway.searchParams.set('redirect_url', returnUrl);
    location.assign(gateway.href);
  }

  async redirectPay() {
    const web = isWebStorefront();
    const { code, data } = await this.prepay(
      'alipay_wap',
      this.getResultUrl(),
      web ? 'url' : undefined,
    );
    if (code !== 0) return;
    return this.redirectToValidatedAlipay(data);
  }

  async alipayPcPay() {
    if (!isWebStorefront()) {
      return this.payResult('fail');
    }
    const { code, data } = await this.prepay('alipay_pc', this.getResultUrl(), 'url');
    if (code !== 0) {
      return;
    }
    return this.redirectToValidatedAlipay(data);
  }

  redirectToValidatedAlipay(data) {
    // 使用支付服务商的跳转链接，不向商城注入其返回的表单或 HTML。
    if (data?.displayMode !== 'url' || !isAlipayRedirect(data?.displayContent)) {
      return this.payResult('fail');
    }
    location.assign(data.displayContent);
  }

  getResultUrl() {
    return `${getRootUrl()}pages/pay/result?id=${encodeURIComponent(
      this.id,
    )}&orderType=${encodeURIComponent(this.orderType)}`;
  }

  // #endif

  async storefrontAlipay() {
    const app = storefront.value;
    const token = getAccessToken();
    const result = await payStorefrontAlipay({
      id: this.id,
      channel: this.payment,
      isCurrent: () =>
        !!token &&
        token === getAccessToken() &&
        app === storefront.value &&
        !storefrontFailed.value,
      submit: PayOrderApi.submitOrder,
      // #ifdef H5
      openWeb: (url) => window.location.assign(url),
      // #endif
      // #ifdef APP-PLUS
      invoke: (options) => uni.requestPayment(options),
      // #endif
    });
    if (result !== 'redirect') {
      return this.payResult(result);
    }
  }

  // #ifdef MP-WEIXIN
  async storefrontWeixinPay() {
    const app = storefront.value;
    const token = getAccessToken();
    const result = await payStorefrontWeixin({
      id: this.id,
      appId: currentStorefrontLocator().miniAppId,
      isCurrent: () =>
        !!token &&
        token === getAccessToken() &&
        app === storefront.value &&
        !storefrontFailed.value,
      login: () => uni.login({ provider: 'weixin' }),
      submit: PayOrderApi.submitOrder,
      invoke: (config) => uni.requestPayment(config),
    });
    return this.payResult(result);
  }
  // #endif

  // 微信小程序支付
  async wechatMiniProgramPay() {
    let { code, data } = await this.prepay('wx_lite');
    if (code !== 0) {
      return;
    }
    // 调用微信小程序支付
    const payConfig = JSON.parse(data.displayContent);
    return new Promise((resolve) => {
      uni.requestPayment({
        provider: 'wxpay',
        timeStamp: payConfig.timeStamp,
        nonceStr: payConfig.nonceStr,
        package: payConfig.packageValue,
        signType: payConfig.signType,
        paySign: payConfig.paySign,
        success: () => resolve(this.payResult('success')),
        fail: (err) =>
          resolve(this.payResult(/cancel/i.test(err?.errMsg || '') ? 'cancel' : 'fail')),
      });
    });
  }

  // 余额支付
  async walletPay() {
    const { code } = await this.prepay('wallet');
    if (code === 0) this.payResult('success');
  }

  // 模拟支付
  async mockPay() {
    const { code } = await this.prepay('mock');
    if (code === 0) this.payResult('success');
  }

  // 支付宝复制链接支付（通过支付宝 wap 支付实现）
  async copyPayLink() {
    let { code, data } = await this.prepay('alipay_wap');
    if (code !== 0) {
      return;
    }
    // 引入 showModal 点击确认：复制链接；
    showThemedModal({
      title: t('支付宝支付'),
      content: t('复制链接到外部浏览器'),
      confirmText: t('复制链接'),
      success: (res) => {
        if (res.confirm) {
          sheep.$helper.copyText(data.displayContent);
        }
      },
    });
  }

  // 支付宝支付（App）
  async alipay() {
    const { code, data } = await this.prepay('alipay_app');
    if (code !== 0) {
      return;
    }

    // TODO @芋艿：【可优化】如果是沙箱支付，EnvUtils.setEnv(EnvUtils.EnvEnum.SANDBOX)，相关 https://t.zsxq.com/yjyJQ
    return new Promise((resolve) => {
      uni.requestPayment({
        provider: 'alipay',
        orderInfo: data.displayContent,
        success: () => resolve(this.payResult('success')),
        fail: (err) =>
          resolve(this.payResult(/cancel/i.test(err?.errMsg || '') ? 'cancel' : 'fail')),
      });
    });
  }

  // 微信支付（App）
  async wechatAppPay() {
    // 获取预支付信息
    const { code, data } = await this.prepay('wx_app');
    if (code !== 0) {
      sheep.$helper.toast(t('获取支付信息失败'));
      return;
    }

    // App 微信支付与小程序的参数结构不同：Android、iOS 必须通过 orderInfo 传递，且键名需全小写
    // 后端微信支付 V2、V3 返回的字段命名不一致，因此在此统一转换
    // 参考：https://uniapp.dcloud.net.cn/api/plugins/payment.html#%E5%BE%AE%E4%BF%A1app%E6%94%AF%E4%BB%98
    const payConfig = JSON.parse(data.displayContent);
    const orderInfo = {
      appid: payConfig.appid || payConfig.appId,
      partnerid: payConfig.partnerid || payConfig.partnerId,
      prepayid: payConfig.prepayid || payConfig.prepayId,
      package: payConfig.package || payConfig.packageValue || 'Sign=WXPay',
      noncestr: payConfig.noncestr || payConfig.nonceStr,
      timestamp: Number(payConfig.timestamp || payConfig.timeStamp),
      sign: payConfig.sign,
    };
    // 调用微信支付
    return new Promise((resolve) => {
      uni.requestPayment({
        provider: 'wxpay',
        orderInfo,
        success: () => resolve(this.payResult('success')),
        fail: (err) =>
          resolve(this.payResult(/cancel/i.test(err?.errMsg || '') ? 'cancel' : 'fail')),
      });
    });
  }

  // 支付结果跳转,success:成功，fail:失败
  payResult(resultType) {
    if (this.resultOpened) return;
    this.resultOpened = true;
    goPayResult(this.id, this.orderType, resultType);
  }

  // 引导绑定微信
  bindWeixin() {
    goBindWeixin();
  }
}

// 网页版和 HBuilderX 原生 H5 均依据当前视口选择支付宝网页产品。
export function isPaymentDesktop() {
  // #ifdef H5
  return (
    typeof window !== 'undefined' && window.matchMedia?.('(min-width: 920px)').matches === true
  );
  // #endif
  // #ifndef H5
  return false;
  // #endif
}

export function getPayMethods(channels, scoped = !!storefront.value) {
  const payMethods = [
    {
      icon: '/static/img/shop/pay/wechat.png',
      title: t('微信支付'),
      value: 'wechat',
      disabled: true,
    },
    {
      icon: '/static/img/shop/pay/alipay.png',
      title: t('支付宝支付'),
      value: 'alipay',
      disabled: true,
    },
    {
      icon: '/static/img/shop/pay/wallet.png',
      title: t('余额支付'),
      value: 'wallet',
      disabled: true,
    },
    {
      icon: '/static/img/shop/pay/apple.png',
      title: 'Apple Pay',
      value: 'apple',
      disabled: true,
    },
    {
      icon: '/static/img/shop/pay/wallet.png',
      title: t('模拟支付'),
      value: 'mock',
      disabled: true,
    },
  ];
  const platform = sheep.$platform.name;
  if (scoped) {
    return supportedChannels(platform, isPaymentDesktop())
      .filter((code) => channels.includes(code))
      .map((code) => ({
        icon: payMethods[code === 'wallet' ? 2 : code === 'wx_lite' ? 0 : 1].icon,
        title: t(paymentTitle(code)),
        value: code,
        disabled: false,
      }));
  }

  // 1. 处理【微信支付】
  const wechatMethod = payMethods[0];
  if (
    (platform === 'WechatOfficialAccount' && channels.includes('wx_pub')) ||
    (platform === 'WechatMiniProgram' && channels.includes('wx_lite')) ||
    (platform === 'App' && channels.includes('wx_app'))
  ) {
    wechatMethod.disabled = false;
  }

  // 2. 处理【支付宝支付】
  const alipayMethod = payMethods[1];
  if (platform === 'H5' && isWebStorefront()) {
    const desktop =
      typeof window !== 'undefined' && window.matchMedia('(min-width: 920px)').matches;
    const channel = webAlipayChannel(channels, desktop);
    if (channel) {
      alipayMethod.disabled = false;
      if (channel === 'alipay_pc') {
        alipayMethod.value = 'alipay_pc';
      }
    }
  } else if (
    (platform === 'H5' && channels.includes('alipay_wap')) ||
    (platform === 'WechatOfficialAccount' && channels.includes('alipay_wap')) ||
    (platform === 'WechatMiniProgram' && channels.includes('alipay_wap')) ||
    (platform === 'App' && channels.includes('alipay_app'))
  ) {
    alipayMethod.disabled = false;
  }
  // 3. 处理【余额支付】
  const walletMethod = payMethods[2];
  if (channels.includes('wallet')) {
    walletMethod.disabled = false;
  }
  // 4. 处理【苹果支付】TODO 芋艿：未来接入
  // 5. 处理【模拟支付】
  const mockMethod = payMethods[4];
  if (channels.includes('mock')) {
    mockMethod.disabled = false;
  }
  return isWebStorefront()
    ? payMethods.filter((method) => !method.disabled && method.value !== 'mock')
    : payMethods;
}

// 支付结果跳转,success:成功，fail:失败
export function goPayResult(id, orderType, resultType) {
  sheep.$router.redirect('/pages/pay/result', {
    id,
    orderType,
    payState: resultType,
  });
}

export function goBindWeixin() {
  showThemedModal({
    title: t('微信支付'),
    content: t('请先绑定微信再使用微信支付'),
    success: function (res) {
      if (res.confirm) {
        sheep.$platform.useProvider('wechat').bind();
      }
    },
  });
}

// 获取微信支付渠道码
export function getWeixinPayChannelCode() {
  if (storefront.value) {
    return '';
  }
  const platform = sheep.$platform.name;
  switch (platform) {
    case 'WechatOfficialAccount':
      return 'wx_pub';
    case 'WechatMiniProgram':
      return 'wx_lite';
    case 'App':
      return 'wx_app';
    case 'H5':
      return 'wx_wap';
    default:
      return '';
  }
}

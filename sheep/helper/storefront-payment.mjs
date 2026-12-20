import { isAlipayRedirect } from './web-storefront.mjs';

const ALIPAY_WEB = ['alipay_pc', 'alipay_wap'];
const titles = {
  wallet: '余额支付',
  wx_lite: '微信支付',
  alipay_pc: '支付宝支付',
  alipay_wap: '支付宝支付',
  alipay_app: '支付宝支付',
};

export const paymentTitle = (code) => titles[code];

export function supportedChannels(platform, desktop = false) {
  switch (platform) {
    case 'WechatMiniProgram':
      return ['wx_lite', 'wallet'];
    case 'H5':
      return [desktop ? 'alipay_pc' : 'alipay_wap', 'wallet'];
    case 'App':
      return ['alipay_app', 'wallet'];
    default:
      return ['wallet'];
  }
}

// 请求失败或旧响应缺少明确的范围时不得退回公共支付应用。
export function paymentPolicy(response, platform, desktop, explicit = false) {
  const value = response?.data;
  if (
    response?.code !== 0 ||
    typeof value?.scoped !== 'boolean' ||
    !Array.isArray(value.channelCodes) ||
    (explicit && !value.scoped)
  ) {
    return null;
  }
  return {
    scoped: value.scoped,
    channelCodes: value.scoped
      ? supportedChannels(platform, desktop).filter((code) => value.channelCodes.includes(code))
      : [],
  };
}

// 切换优惠券、积分或渠道时重新计算；只有一个可用渠道时才自动选中。
export function checkoutChoice(policy, balance, price, previous) {
  if (price === 0) {
    return { codes: [], code: '', ready: true };
  }
  if (!policy || !Number.isSafeInteger(price) || price < 0) {
    return { codes: [], code: '', ready: false };
  }
  if (!policy.scoped) {
    return { codes: [], code: '', ready: true };
  }
  const codes = policy.channelCodes.filter(
    (code) => code !== 'wallet' || (Number.isSafeInteger(balance) && balance >= price),
  );
  const code = codes.includes(previous) ? previous : codes.length === 1 ? codes[0] : '';
  return { codes, code, ready: !!code };
}

export function scopedSubmitAllowed(data) {
  if (!data?.id) {
    return false;
  }
  const only = (...keys) =>
    Object.keys(data).every((key) => ['id', 'channelCode', ...keys].includes(key));
  switch (data.channelCode) {
    case 'wallet':
    case 'alipay_app':
      return only();
    case 'wx_lite':
      return typeof data.weixinCode === 'string' && !!data.weixinCode.trim() && only('weixinCode');
    case 'alipay_pc':
    case 'alipay_wap':
      return data.displayMode === 'url' && only('displayMode');
    default:
      return false;
  }
}

// 仅发送支付单号和已锁定的渠道；域名、回跳地址和身份由服务端决定。
export async function payStorefrontAlipay({ id, channel, isCurrent, submit, openWeb, invoke }) {
  const online = ALIPAY_WEB.includes(channel);
  try {
    if (!id || (!online && channel !== 'alipay_app') || !isCurrent()) {
      return 'fail';
    }
    const response = await submit({
      id,
      channelCode: channel,
      ...(online && { displayMode: 'url' }),
    });
    if (response?.code !== 0 || !isCurrent()) {
      return 'fail';
    }
    const order = response.data;
    if ([10, 20, 30].includes(order?.status)) {
      return 'pending';
    }
    if (order?.status !== 0 || typeof order.displayContent !== 'string') {
      return 'fail';
    }
    if (online) {
      if (
        order.displayMode !== 'url' ||
        !isAlipayRedirect(order.displayContent) ||
        new URL(order.displayContent).pathname !== '/gateway.do'
      ) {
        return 'fail';
      }
      openWeb(order.displayContent);
      return 'redirect';
    }
    if (order.displayMode !== 'app' || !order.displayContent.trim()) {
      return 'fail';
    }
    return await new Promise((resolve) =>
      invoke({
        provider: 'alipay',
        orderInfo: order.displayContent,
        success: () => resolve('pending'),
        fail: (error) => resolve(/cancel/i.test(error?.errMsg || '') ? 'cancel' : 'fail'),
      }),
    );
  } catch {
    return 'fail';
  }
}

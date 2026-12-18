// 每次支付使用一个登录码并绑定当前应用的一个订单，不在设备端获取或持久化 openid。
function signedPayment(data, appId) {
  if (data?.displayMode !== 'app' || typeof data.displayContent !== 'string') {
    return null;
  }
  const config = JSON.parse(data.displayContent);
  if (!config || config.appId !== appId) {
    return null;
  }
  const { timeStamp, nonceStr, signType, paySign } = config;
  const prepay = config.packageValue ?? config.package;
  if (
    ![timeStamp, nonceStr, signType, paySign, prepay].every(
      (value) => typeof value === 'string' && value.trim() !== '',
    )
  ) {
    return null;
  }
  if (!/^\d+$/.test(timeStamp) || !/^prepay_id=\S+$/.test(prepay)) {
    return null;
  }
  if (signType !== 'RSA') {
    return null;
  }
  return { provider: 'wxpay', timeStamp, nonceStr, package: prepay, signType, paySign };
}

// 原生支付结果仅用于选择提示语，最终状态由结果页向服务端查询。
export async function payStorefrontWeixin({ id, appId, isCurrent, login, submit, invoke }) {
  try {
    if (!id || !appId || !isCurrent()) {
      return 'fail';
    }
    const { code } = await login();
    if (typeof code !== 'string' || !code.trim() || !isCurrent()) {
      return 'fail';
    }
    const response = await submit({ id, channelCode: 'wx_lite', weixinCode: code });
    if (response?.code !== 0 || !isCurrent()) {
      return 'fail';
    }
    // 已处理或关闭的支付单只允许查询，不能重新发起支付。
    if ([10, 20, 30].includes(response.data?.status)) {
      return 'pending';
    }
    if (response.data?.status !== 0) {
      return 'fail';
    }
    const payment = signedPayment(response.data, appId);
    if (!payment) {
      return 'fail';
    }
    return await new Promise((resolve) => {
      invoke({
        ...payment,
        success: () => resolve('pending'),
        fail: (error) => resolve(/cancel/i.test(error?.errMsg || '') ? 'cancel' : 'fail'),
      });
    });
  } catch {
    return 'fail';
  }
}

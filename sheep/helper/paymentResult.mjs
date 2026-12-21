// 渠道返跳参数只用于提示，支付结论来自查询接口。
export function getPaymentResult(response) {
  if (response?.code !== 0) return 'unavailable';
  const order = response.data;
  if (!order) return 'missing';

  switch (order.status) {
    case 0:
      return 'waiting';
    case 10:
      return 'success';
    case 20: {
      const refundPrice = Number(order.refundPrice);
      const price = Number(order.price);
      if (
        !Number.isSafeInteger(refundPrice) ||
        !Number.isSafeInteger(price) ||
        refundPrice <= 0 ||
        price <= 0 ||
        refundPrice > price
      )
        return 'refund';
      return refundPrice < price ? 'partialRefund' : 'refunded';
    }
    case 30:
      return 'closed';
    default:
      return 'unavailable';
  }
}

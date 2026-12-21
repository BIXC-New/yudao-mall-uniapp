// 价格结算和四舍五入在服务端完成。前端只把整数分格式化成两位小数。
export function formatCents(value) {
  if (
    !Number.isSafeInteger(value) &&
    (typeof value !== 'string' || !/^-?(0|[1-9]\d*)$/.test(value))
  ) {
    return '—';
  }
  const valueText = String(value);
  const negative = valueText.startsWith('-') && valueText !== '-0';
  const digits = valueText.replace(/^-/, '').padStart(3, '0');
  return (negative ? '-' : '') + digits.slice(0, -2) + '.' + digits.slice(-2);
}

// 交易报价接口的金额是非负 JSON 整数，零元是有效值。
export function isQuoteCents(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

export function quoteBreakdown(price) {
  if (
    !price ||
    !['totalPrice', 'deliveryPrice', 'couponPrice', 'payPrice'].every((key) =>
      isQuoteCents(price[key]),
    )
  ) {
    return null;
  }
  return {
    totalPrice: price.totalPrice,
    deliveryPrice: price.deliveryPrice,
    couponPrice: price.couponPrice,
    payPrice: price.payPrice,
    discountPrice: isQuoteCents(price.discountPrice) ? price.discountPrice : null,
    pointPrice: isQuoteCents(price.pointPrice) ? price.pointPrice : null,
    vipPrice: isQuoteCents(price.vipPrice) ? price.vipPrice : null,
  };
}

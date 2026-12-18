export function positiveId(value) {
  if (typeof value === 'number' && !Number.isSafeInteger(value)) {
    return null;
  }
  return (typeof value === 'string' || typeof value === 'number') &&
    /^[1-9]\d{0,18}$/.test(String(value))
    ? String(value)
    : null;
}

export function mergeNotifications(existing, incoming) {
  const map = new Map(existing.map((item) => [positiveId(item.id), item]));
  for (const item of incoming) {
    const id = positiveId(item?.id);
    if (id) {
      map.set(id, item);
    }
  }
  return [...map.values()];
}

const orderPath = '/pages/order/detail';
const afterSalePath = '/pages/order/aftersale/detail';
const lifecycle = new Map([
  ['trade_lifecycle_order_created_buyer', [orderPath, '订单已提交']],
  ['trade_lifecycle_order_paid_buyer', [orderPath, '付款成功']],
  ['trade_lifecycle_order_shipped_buyer', [orderPath, '订单已发货']],
  ['trade_lifecycle_after_sale_created_buyer', [afterSalePath, '售后申请已提交']],
  ['trade_lifecycle_after_sale_wait_refund_buyer', [afterSalePath, '退款待处理']],
  ['trade_lifecycle_after_sale_refunded_buyer', [afterSalePath, '退款成功']],
]);
export function lifecycleLabel(templateCode) {
  return lifecycle.get(templateCode)?.[1] ?? null;
}
export function destination(item) {
  const path = lifecycle.get(item?.templateCode)?.[0];
  const id =
    path === orderPath
      ? positiveId(item.orderId)
      : path === afterSalePath
      ? positiveId(item.afterSaleId)
      : null;
  return id ? { path, id } : null;
}

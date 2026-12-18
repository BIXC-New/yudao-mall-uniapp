// Keep this list in sync with AppTradeOrderSettlementReqVO. Missing numeric values
// must not become the strings "undefined" or "null" in Spring's query binding.
const optionalIds = [
  'couponId', 'addressId', 'pickUpStoreId', 'deliveryType',
  'combinationActivityId', 'combinationHeadId', 'seckillActivityId',
  'bargainRecordId', 'pointActivityId',
];

export function buildSettlementQuery(data) {
  const query = [];
  const put = (key, value) => {
    if (value === undefined || value === null || value === '') return;
    query.push(encodeURIComponent(key) + '=' + encodeURIComponent(String(value)));
  };
  for (const key of optionalIds) {
    if (data[key] > 0) put(key, data[key]);
  }
  put('receiverName', data.receiverName);
  put('receiverMobile', data.receiverMobile);
  put('pointStatus', data.pointStatus);
  // Spring MVC expects indexed property names for the List<Item>.
  data.items.forEach(({ skuId, count, cartId }, i) => {
    put('items[' + i + '].skuId', skuId);
    put('items[' + i + '].count', count);
    if (cartId > 0) put('items[' + i + '].cartId', cartId);
  });
  return query.join('&');
}

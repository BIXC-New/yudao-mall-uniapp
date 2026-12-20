// 参数白名单与 AppTradeOrderSettlementReqVO 保持一致。
// 缺失的数值应省略，不要让 Spring 收到字符串 "undefined" 或 "null"。
const optionalIds = [
  'couponId',
  'addressId',
  'pickUpStoreId',
  'deliveryType',
  'combinationActivityId',
  'combinationHeadId',
  'seckillActivityId',
  'newcomerActivityId',
  'bargainRecordId',
  'pointActivityId',
];

export function buildSettlementQuery(data) {
  const query = [];
  const put = (key, value) => {
    if (value === undefined || value === null || value === '') {
      return;
    }
    query.push(encodeURIComponent(key) + '=' + encodeURIComponent(String(value)));
  };
  for (const key of optionalIds) {
    if (data[key] > 0) {
      put(key, data[key]);
    }
  }
  put('receiverName', data.receiverName);
  put('receiverMobile', data.receiverMobile);
  put('pointStatus', data.pointStatus);
  // Spring MVC 按带下标的属性名绑定 List<Item>。
  data.items.forEach(({ skuId, count, cartId }, i) => {
    put('items[' + i + '].skuId', skuId);
    put('items[' + i + '].count', count);
    if (cartId > 0) {
      put('items[' + i + '].cartId', cartId);
    }
  });
  return query.join('&');
}

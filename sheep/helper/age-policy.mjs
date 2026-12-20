// 客户端只检查日期格式，年龄资格以认证后的服务端结果为准。
export function validBirthday(value, today) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value > today || value < '1900-01-01') {
    return false;
  }
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
export function ageResult(result) {
  const { status, minimumAge } = result?.data || {};
  if (
    result?.code !== 0 ||
    !['REQUIRED', 'UNDERAGE', 'VERIFIED'].includes(status) ||
    !Number.isInteger(minimumAge) ||
    minimumAge <= 0
  ) {
    return { status: 'ERROR' };
  }
  return { status, minimumAge };
}
export function ageError(code) {
  return {
    1004001005: '请补充出生日期',
    1004001006: '未达到购买年龄',
    1004001007: '出生日期已登记，不能重复修改',
    1004001008: '请选择有效的出生日期',
  }[code];
}
const catalogReads = new Set([
  '/product/category/list',
  '/product/category/list-by-ids',
  '/product/spu/page',
  '/product/spu/list-by-ids',
  '/product/spu/get-detail',
  '/product/comment/page',
  '/trade/order/settlement-product',
  '/promotion/activity/list-by-spu-id',
  '/promotion/discount-activity/activity-home',
  '/promotion/discount-activity/activity-page',
  '/promotion/discount-activity/newcomer-home',
  '/promotion/discount-activity/newcomer-page',
  '/promotion/reward-activity/get',
  '/promotion/coupon-template/list',
  '/promotion/coupon-template/list-by-ids',
  '/promotion/coupon-template/page',
  '/promotion/coupon-template/get',
]);

export function isCatalogRead(path, method = 'GET') {
  return (
    method.toUpperCase() === 'GET' &&
    typeof path === 'string' &&
    catalogReads.has(path.split('?')[0])
  );
}

export function gateAction(path, code, loggedIn, method) {
  if (isCatalogRead(path, method)) {
    return '';
  }
  if (
    !path ||
    /^\/(member\/auth\/|member\/user\/(age-status|complete-age-profile)|system\/tenant\/|promotion\/(diy-|article\/)|trade\/config\/mall-language)/.test(
      path,
    )
  ) {
    return '';
  }
  if (!loggedIn && code === 401) {
    return 'LOGIN';
  }
  return '';
}

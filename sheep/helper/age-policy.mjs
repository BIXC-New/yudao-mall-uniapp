// The client checks the date's shape only. The authenticated server decides eligibility.
export function validBirthday(value, today) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value > today || value < '1900-01-01') return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
export function ageResult(result) {
  const { status, minimumAge } = result?.data || {};
  if (result?.code !== 0 || !['REQUIRED', 'UNDERAGE', 'VERIFIED'].includes(status) ||
      !Number.isInteger(minimumAge) || minimumAge <= 0) return { status: 'ERROR' };
  return { status, minimumAge };
}
export function ageError(code) {
  return ({
    1004001005: '请补充出生日期',
    1004001006: '暂未达到商城使用年龄',
    1004001007: '出生日期已登记，不能重复修改',
    1004001008: '请选择有效的出生日期',
  })[code];
}
export function gateAction(path, code, loggedIn) {
  if (!path || /^\/(member\/auth\/|member\/user\/(age-status|complete-age-profile)|system\/tenant\/|promotion\/(diy-|article\/)|trade\/config\/mall-language)/.test(path)) return '';
  if (!loggedIn && code === 401) return 'LOGIN';
  if (loggedIn && (code === 1004001005 || code === 1004001006)) return 'AGE';
  return '';
}

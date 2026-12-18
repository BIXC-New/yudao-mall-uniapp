// 按完整行政区划路径匹配，不根据单个区县名称猜测。
const municipalities = new Set(['北京市', '上海市', '天津市', '重庆市']);
const clean = (value) => (typeof value === 'string' ? value.trim().replace(/\s+/gu, '') : '');

export function mapAddressPatch(poi, provinces) {
  const address = typeof poi?.address === 'string' ? poi.address.trim() : '';
  const name = typeof poi?.name === 'string' ? poi.name.trim() : '';
  if (!address && !name) {
    return null;
  }
  const normalized = clean(address).replace(/^中国/u, '');
  const matches = new Map();
  for (const province of Array.isArray(provinces) ? provinces : []) {
    const p = clean(province?.name);
    if (!p || !normalized.startsWith(p) || !Array.isArray(province.children)) {
      continue;
    }
    for (const city of province.children) {
      const c = clean(city?.name);
      if (!c || !Array.isArray(city.children)) {
        continue;
      }
      for (const district of city.children) {
        const d = clean(district?.name);
        if (!d || !Number.isSafeInteger(Number(district.id)) || Number(district.id) <= 0) {
          continue;
        }
        const prefixes = [p + c + d];
        if (municipalities.has(p) && (p === c || ['市辖区', '县'].includes(c))) {
          prefixes.push(p + d);
        }
        const prefix = prefixes.find((prefix) => normalized.startsWith(prefix));
        if (prefix) {
          matches.set(Number(district.id), { province, city, district, prefix });
        }
      }
    }
  }
  function withPoi(street) {
    return [street, clean(street).includes(clean(name)) ? '' : name].filter(Boolean).join(' ');
  }
  if (matches.size !== 1) {
    return { areaId: undefined, areaName: '', detailAddress: withPoi(address) };
  }
  const { province, city, district, prefix } = matches.values().next().value;
  // 只去掉已确认的行政区划前缀，保留街道或地点原有的空格。
  const raw = address.replace(/^中国\s*/u, '');
  let end = 0;
  let seen = 0;
  while (end < raw.length && seen < prefix.length) {
    if (!/\s/u.test(raw[end])) {
      seen++;
    }
    end++;
  }
  return {
    areaId: Number(district.id),
    areaName: [province.name, city.name, district.name].join(' '),
    detailAddress: withPoi(raw.slice(end).trim()),
  };
}

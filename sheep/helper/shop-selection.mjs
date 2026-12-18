// 规格导航按属性值匹配而非数组下标，也不直接修改服务端返回对象。
const key = (id) => String(id);

export function stockSkus(skus) {
  return Array.isArray(skus) ? skus.filter((sku) => sku?.id != null && Number(sku.stock) > 0) : [];
}

export function skuSelections(sku) {
  return Object.fromEntries(
    (sku?.properties || []).map(({ propertyId, valueId }) => [key(propertyId), key(valueId)]),
  );
}

export function pickedSku(skus, selected, groups) {
  if (groups.length === 0) {
    return skus.length === 1 ? skus[0] : undefined;
  }
  if (!groups.every(({ id }) => selected[key(id)] !== undefined)) {
    return undefined;
  }
  return skus.find((sku) => {
    const values = skuSelections(sku);
    return groups.every(({ id }) => values[key(id)] === selected[key(id)]);
  });
}

export function isSkuOptionAvailable(skus, selected, propertyId, valueId) {
  const group = key(propertyId);
  return skus.some((sku) => {
    const values = skuSelections(sku);
    return (
      values[group] === key(valueId) &&
      Object.entries(selected).every(([id, value]) => id === group || values[id] === value)
    );
  });
}

export function toggleSkuOption(skus, selected, propertyId, valueId) {
  const group = key(propertyId);
  const value = key(valueId);
  const next = { ...selected };
  if (next[group] === value) {
    delete next[group];
  } else if (isSkuOptionAvailable(skus, selected, group, value)) {
    next[group] = value;
  }
  return next;
}

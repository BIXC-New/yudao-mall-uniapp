export const ADDRESS_SUGGESTION_DELAY = 380;

export function suggestionQuery(areaId, input) {
  const keyword = typeof input === 'string' ? input.trim() : '';
  if (
    !/^[1-9]\d{0,9}$/.test(String(areaId)) ||
    keyword.length < 2 ||
    keyword.length > 24 ||
    /\d[\s-]?\d[\s-]?\d[\s-]?\d[\s-]?\d[\s-]?\d[\s-]?\d/.test(keyword)
  ) {
    return null;
  }
  return { areaId, keyword };
}

export function visibleSuggestions(result) {
  if (!Array.isArray(result)) {
    return [];
  }
  return result
    .filter(
      (item) =>
        typeof item?.name === 'string' &&
        item.name.trim() &&
        typeof item?.address === 'string' &&
        item.address.trim(),
    )
    .slice(0, 5)
    .map(({ name, address }) => ({ name, address }));
}

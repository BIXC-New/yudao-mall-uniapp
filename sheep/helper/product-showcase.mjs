// 商品轮播仅链接到同一商城的普通商品详情；未绑定的图只做展示。
const productDetail = /^\/pages\/goods\/index\?id=[1-9]\d{0,18}$/;

export function productShowcaseSlides(items) {
  return Array.isArray(items)
    ? items.flatMap((item) => {
        if (item?.type !== 'img' || typeof item.imgUrl !== 'string' || item.imgUrl.trim() === '') {
          return [];
        }
        const url =
          typeof item.url === 'string' &&
          item.url.trim() === item.url &&
          productDetail.test(item.url)
            ? item.url
            : '';
        return [{ ...item, url }];
      })
    : [];
}

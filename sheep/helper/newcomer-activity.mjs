import { isQuoteCents } from './money.mjs';
import { pageKeyValid } from './storefront-contract.mjs';

const campaignBlockId = 'PromotionDiscountActivity';
const campaignGutter = 16;

export function isCampaignLanding(components) {
  return components.some((item) => item?.id === campaignBlockId && item.property?.mode === 'list');
}

export function campaignBlockStyle(item) {
  const style = item?.property?.style;
  if (item?.id !== campaignBlockId) {
    return style;
  }
  const side = (value) => {
    const margin = Number(value);
    return Number.isFinite(margin) ? Math.max(campaignGutter, margin) : campaignGutter;
  };
  // 与首页轮播及导航的留白对齐；装修已配较大的间距时不再叠加默认值。
  return { ...style, marginLeft: side(style?.marginLeft), marginRight: side(style?.marginRight) };
}

// 门店、SKU 和价格均来自当前应用的公开活动。装修 JSON 不能指定活动或改写价格。
export function activityIdValid(value) {
  return (
    (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) ||
    (typeof value === 'string' && /^[1-9]\d{0,18}$/.test(value))
  );
}

export function validCampaign(data, pageKey, activityId) {
  if (
    !activityIdValid(data?.id) ||
    !pageKeyValid(data.landingPageKey) ||
    typeof data.name !== 'string' ||
    !data.name.trim() ||
    typeof data.newcomerEnabled !== 'boolean' ||
    (data.newcomerEnabled ? !isQuoteCents(data.fixedPrice) : data.fixedPrice != null) ||
    (pageKey && pageKey !== data.landingPageKey) ||
    (activityId != null && String(activityId) !== String(data.id)) ||
    !Array.isArray(data.products)
  ) {
    return null;
  }
  const keys = new Set();
  const products = data.products.filter((item) => {
    if (
      !activityIdValid(item?.skuId) ||
      !activityIdValid(item.spuId) ||
      typeof item.name !== 'string' ||
      !item.name.trim() ||
      !isQuoteCents(item.price) ||
      (data.newcomerEnabled && item.price !== data.fixedPrice) ||
      !Number.isSafeInteger(item.stock) ||
      item.stock < 0 ||
      keys.has(String(item.skuId))
    ) {
      return false;
    }
    keys.add(String(item.skuId));
    return true;
  });
  return products.length ? { ...data, products } : null;
}

export function campaignPreview(data, count) {
  const n = Number(count);
  const limit = Number.isInteger(n) ? Math.max(1, Math.min(4, n)) : 3;
  // 同一 SPU 的不同规格只占一个预览位；详情仍列出全部可选规格。
  const seen = new Set();
  return (data?.products ?? [])
    .filter((item) => {
      if (seen.has(String(item.spuId))) {
        return false;
      }
      seen.add(String(item.spuId));
      return true;
    })
    .slice(0, limit);
}

export function campaignPageRoute(campaign, appKey) {
  if (
    !campaign ||
    !pageKeyValid(campaign.landingPageKey) ||
    !activityIdValid(campaign.id) ||
    (appKey != null && !pageKeyValid(appKey))
  ) {
    return null;
  }
  return {
    pageKey: campaign.landingPageKey,
    activityId: campaign.id,
    ...(appKey ? { appKey } : {}),
  };
}

// 不传报价、优惠金额或优惠券编号。结算和建单均由后端复核资格、金额、运费及库存。
export function campaignCheckout(campaign, skuId) {
  const item = campaign?.products.find((product) => String(product.skuId) === String(skuId));
  if (
    campaign?.newcomerEnabled !== true ||
    !activityIdValid(campaign.id) ||
    !item ||
    item.stock < 1
  ) {
    return null;
  }
  return { newcomerActivityId: campaign.id, items: [{ skuId: item.skuId, count: 1 }] };
}

/** 拒绝被破坏的活动链接，不能因省略活动号退回普通价结算。 */
export function validCampaignOrder(payload) {
  if (!payload || !Array.isArray(payload.items) || !payload.items.length) {
    return false;
  }
  if (!Object.prototype.hasOwnProperty.call(payload, 'newcomerActivityId')) {
    return true;
  }
  const item = payload.items[0];
  return (
    activityIdValid(payload.newcomerActivityId) &&
    payload.items.length === 1 &&
    activityIdValid(item?.skuId) &&
    item.count === 1 &&
    item.cartId == null &&
    ![
      'couponId',
      'combinationActivityId',
      'combinationHeadId',
      'seckillActivityId',
      'bargainRecordId',
      'pointActivityId',
      'pointStatus',
    ].some((key) => Boolean(payload[key]))
  );
}

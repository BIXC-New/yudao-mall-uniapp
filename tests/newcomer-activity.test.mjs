import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validCampaign,
  campaignBlockStyle,
  isCampaignLanding,
  campaignCheckout,
  campaignPreview,
  campaignPageRoute,
  validCampaignOrder,
} from '../sheep/helper/newcomer-activity.mjs';
import { buildSettlementQuery } from '../sheep/api/trade/settlement-query.mjs';
import { checkoutRequestKey } from '../sheep/helper/checkout-request.mjs';
import { isCatalogRead } from '../sheep/helper/age-policy.mjs';

const sku = (skuId, spuId = skuId) => ({
  skuId,
  spuId,
  name: '试用商品',
  price: 100,
  originalPrice: 3890,
  stock: 3,
});
const source = {
  id: 7,
  name: '本周新客礼',
  landingPageKey: 'welcome',
  fixedPrice: 100,
  newcomerEnabled: true,
  products: [sku(109, 8), sku(110, 8), sku(112), sku(113), sku(114), sku(115)],
};

test('新客首页读后端活动；首页同款去重，独立页保留每个 SKU，不保留错误价格或商品', () => {
  const campaign = validCampaign({
    ...source,
    products: [...source.products, sku(109), { ...sku(111), price: 1 }],
  });
  assert.equal(campaign.products.length, 6);
  assert.deepEqual(
    campaignPreview(campaign, 2).map((item) => item.skuId),
    [109, 112],
  );
  assert.equal(campaignPreview(campaign, 100).length, 4);
  assert.equal(campaignPreview(campaign, 'oops').length, 3);
  assert.equal(validCampaign(null), null);
  assert.equal(validCampaign({ ...source, landingPageKey: '../draft' }), null);
  assert.equal(validCampaign(source, 'other'), null);
  assert.equal(validCampaign(source, 'welcome', 9), null);
  assert.deepEqual(campaignPageRoute(campaign, 'tenant-shop'), {
    pageKey: 'welcome',
    activityId: 7,
    appKey: 'tenant-shop',
  });
  assert.equal(
    isCatalogRead('/promotion/discount-activity/activity-page?pageKey=welcome', 'GET'),
    true,
  );
});

test('只买所点的一件 SKU，报价和订单指纹区分活动，不提交客户端价格', () => {
  const intent = campaignCheckout(source, 110);
  assert.deepEqual(intent, { newcomerActivityId: 7, items: [{ skuId: 110, count: 1 }] });
  assert.equal(campaignCheckout(source, 111), null);
  assert.equal(campaignCheckout({ ...source, products: [{ ...sku(110), stock: 0 }] }, 110), null);
  const params = new URLSearchParams(buildSettlementQuery({ ...intent, pointStatus: false }));
  assert.deepEqual(Object.fromEntries(params), {
    newcomerActivityId: '7',
    pointStatus: 'false',
    'items[0].skuId': '110',
    'items[0].count': '1',
  });
  assert.equal(validCampaignOrder(intent), true);
  assert.equal(validCampaignOrder({ items: [{ skuId: 8, count: 2 }] }), true);
  for (const bad of [
    { ...intent, newcomerActivityId: null },
    { ...intent, items: [intent.items[0], intent.items[0]] },
    { ...intent, items: [{ skuId: 110, count: 2 }] },
    { ...intent, items: [{ skuId: 110, count: 1, cartId: 9 }] },
    { ...intent, couponId: 9 },
    { ...intent, pointStatus: true },
    { ...intent, seckillActivityId: 17 },
  ]) {
    assert.equal(validCampaignOrder(bad), false);
  }
  assert.notEqual(
    checkoutRequestKey(intent),
    checkoutRequestKey({ ...intent, newcomerActivityId: 8 }),
  );
  assert.notEqual(checkoutRequestKey(intent), checkoutRequestKey({ items: intent.items }));
});

test('普通折扣使用每个 SKU 的活动价，不进入任选结算；未知活动模式不展示', () => {
  const standard = {
    ...source,
    fixedPrice: null,
    newcomerEnabled: false,
    products: [
      { ...sku(109), price: 1837 },
      { ...sku(110), price: 932 },
    ],
  };
  assert.deepEqual(
    validCampaign(standard).products.map((item) => item.price),
    [1837, 932],
  );
  assert.equal(campaignCheckout(standard, 109), null);
  assert.equal(validCampaign({ ...standard, fixedPrice: 100 }), null);
  assert.equal(validCampaign({ ...source, newcomerEnabled: 'false' }), null);
});

test('仅活动区块保留最少左右留白，不覆盖运营已配的边距或其他区块样式', () => {
  const style = { marginLeft: 0, marginRight: 24, marginBottom: 10, paddingRight: 3 };
  const entry = { id: 'PromotionDiscountActivity', property: { mode: 'strip', style } };
  const landing = { id: 'PromotionDiscountActivity', property: { mode: 'list', style: {} } };
  const other = { id: 'Carousel', property: { style } };
  assert.deepEqual(campaignBlockStyle(entry), { ...style, marginLeft: 16 });
  assert.deepEqual(campaignBlockStyle(landing), { marginLeft: 16, marginRight: 16 });
  assert.equal(style.marginLeft, 0);
  assert.equal(campaignBlockStyle(other), style);
  assert.equal(isCampaignLanding([other, entry]), false);
  assert.equal(isCampaignLanding([other, landing]), true);
});

# 装修中的新人任选活动

活动不是首页的一段固定文案。只在当前商城应用已发布的装修中添加 `PromotionDiscountActivity`；模板、活动名称、落地页和商品清单均可在管理端更换。

| 使用位置 | 装修属性 | 商城端表现 |
| --- | --- | --- |
| 应用装修 / 首页 | `mode: strip`，`layout: compact` 或 `mosaic`，`previewCount: 1..4` | 横条或主副卡片；活动名和商品来自服务端。相同商品的多个规格不抢占预览位。无可展示活动时，连同区块的外间距一并隐藏。 |
| 独立页面 | `mode: list`，`listLayout: list` 或 `grid` | 主题主图、活动名、适用规则和完整 SKU 清单。可在前后继续排入原有轮播、图片及导航组件。 |

- 活动在管理端绑定商城应用和已发布的独立页面标识；首页入口无需填写活动号、价格或链接。首页读取 `/promotion/discount-activity/newcomer-home`。从入口点击后，落地页读取 `/promotion/discount-activity/newcomer-page`，带上已发布的 `pageKey` 及点选时的 `activityId`。失效的旧链接不会悄悄购买另一项活动。
- 直接打开 `/pages/index/page?pageKey=<已发布标识>` 只查该应用此页面对应的当前活动。非默认应用必须使用对应的 `appKey`。界面不读取装修素材草稿或旧的全局活动列表。
- 游客可查看，点击选购才要求登录。留在当前页面完成登录后重新核验同一活动与 SKU；取消登录或离开不代选、不下单。售罄禁用，活动已关闭或不可用时不可进入活动结算。
- 每次仅将 `newcomerActivityId`、一个 `skuId` 和 `count: 1` 发送给结算服务，不传商品单价或折扣额。新人券自动抵扣，不能手动叠加普通券、积分或其他活动；运费另计，只展示服务端报价，提交时回传服务端应付总额供其比对。建单资格、计价、并发占券和最终库存全部以后端为准。

## 回归验证

在项目根目录运行 `node --test tests/*.test.mjs`。单测验证固定价活动的 SKU 筛选、同款去重、错误页标识、无库存、结算字段和重试隔离。构建 H5 后，可用 Playwright 执行真实路由的合成业务测试；测试在浏览器内拦截网络，不发真实短信、不建单、不支付：

```sh
npm ci --prefix web
npm --prefix web run build
node scripts/verify-newcomer-storefront.mjs
```

最后一步需要现成的 Playwright 与其 Chromium。可用 `MX_PLAYWRIGHT_MODULE` 指定测试机已安装的 Playwright 入口，用 `MX_CHROMIUM_EXECUTABLE_PATH` 指定兼容的 Chromium；无需为商城运行时增加浏览器依赖。使用 `MX_QA_OUTPUT` 指定截图目录，默认保存到系统临时目录。

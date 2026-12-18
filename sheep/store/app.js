import { privateSession } from '@/sheep/helper/private-session.mjs';
import { decoratePage, mergeLocaleTemplate } from '@/sheep/i18n/decoration';
import { getLocale, loadMallLocale, t } from '@/sheep/i18n';
import TradeConfigApi from '@/sheep/api/trade/config';
import DiyApi from '@/sheep/api/promotion/diy';
import { getTenantByWebsite } from '@/sheep/api/infra/tenant';
import { getTenantId, prepareStorefront, refreshStorefrontDecoration } from '@/sheep/request';
import { defineStore } from 'pinia';
import $platform from '@/sheep/platform';
import $router from '@/sheep/router';
import user from './user';
import sys from './sys';
import {
  failStorefront,
  storefront,
  storefrontFailed,
  storefrontEnvironment,
  storefrontShareBase,
} from '@/sheep/helper/storefront';
import {
  normalizeDecoration,
  storefrontScope,
  storefrontValid,
} from '@/sheep/helper/storefront-contract.mjs';
import { baseUrl, h5Url } from '@/sheep/config';

let activeTemplateId;
let templateRequestId = 0;
// 切换语言时只保留同一会话、同一租户的预览。
let liveScope;
const templateScope = (id, locale = getLocale()) =>
  storefrontScope(getTenantId(), storefront.value?.appKey, storefrontEnvironment(), locale, id);

const app = defineStore('app', {
  state: () => ({
    paramsForTabbar: {}, // 为全局tabbar跳转传参用。原因是 tabbar 无法传参，只能通过全局状态传递
    info: {
      // 应用信息
      name: '', // 商城名称
      logo: '', // logo
      version: '', // 版本号
      copyright: '', // 版权信息 I
      copytime: '', // 版权信息 II

      cdnurl: '', // 云存储域名
      filesystem: '', // 云存储平台
    },
    platform: {
      share: {
        methods: [], // 支持的分享方式
        forwardInfo: {}, // 默认转发信息
        posterInfo: {}, // 海报信息
        linkAddress: '', // 复制链接地址
      },
      bind_mobile: 0, // 登陆后绑定手机号提醒 (弱提醒，可手动关闭)
    },
    template: {
      basic: {},
      home: {},
      user: {},
    },
    templateLocale: '',
    shareInfo: {}, // 全局分享信息
    has_wechat_trade_managed: 0, // 小程序发货信息管理  0 没有 || 1 有
  }),
  getters: {
    localizedTemplate(state) {
      const locale = getLocale();
      if (state.templateLocale !== locale && liveScope !== templateScope(activeTemplateId)) {
        return {};
      }
      return {
        ...state.template,
        home: decoratePage(state.template.home, locale, t),
        user: decoratePage(state.template.user, locale, t),
      };
    },
  },
  actions: {
    async refreshTemplate(templateId = activeTemplateId) {
      await prepareStorefront();
      if (storefront.value) {
        templateId = undefined;
      }
      activeTemplateId = templateId;
      const requestId = ++templateRequestId;
      const requestedLocale = getLocale();
      const scope = templateScope(templateId);
      const template = await adaptTemplate(templateId);
      if (requestId !== templateRequestId || requestedLocale !== getLocale()) {
        return;
      }
      if (scope !== templateScope(templateId)) {
        return;
      }
      const previous =
        !storefront.value && liveScope === templateScope(templateId, this.templateLocale)
          ? this.template
          : undefined;
      liveScope = scope;
      this.template = mergeLocaleTemplate(template, previous);
      this.templateLocale = requestedLocale;
    },
    // 获取Shopro应用配置和模板
    async init(templateId) {
      // 在加载商城数据前，先确定当前租户和其默认语言。
      const localeReady = loadMallLocale(async () => {
        await prepareStorefront();
        if (storefrontFailed.value) {
          return;
        }
        if (!storefront.value) {
          await adaptTenant();
        }
        const result = await TradeConfigApi.getMallLanguage();
        return result?.code === 0 ? result.data : undefined;
      });

      // 检查网络
      const networkStatus = await $platform.checkNetwork();
      if (!networkStatus) {
        $router.error('NetworkError');
      }

      // 检查配置
      if (typeof baseUrl === 'undefined') {
        $router.error('EnvError');
      }

      await localeReady;

      // 加载装修配置
      await this.refreshTemplate(templateId);

      // TODO 芋艿：【初始化优化】未来支持管理后台可配；对应 https://api.shopro.sheepjs.com/shop/api/init
      if (true) {
        this.info = {
          name: '芋道商城',
          logo: 'https://static.iocoder.cn/ruoyi-vue-pro-logo.png',
          version: '2026.10',
          copyright: '全部开源，个人与企业可 100% 免费使用',
          copytime: 'Copyright© 2018-2025',

          cdnurl: 'https://file.sheepjs.com', // 云存储域名
          filesystem: 'qcloud', // 云存储平台
        };
        this.platform = {
          share: {
            methods: storefront.value
              ? storefrontShareBase(h5Url)
                ? ['forward', 'link']
                : ['forward']
              : ['forward', 'poster', 'link'],
            linkAddress: storefront.value ? storefrontShareBase(h5Url) : h5Url,
            posterInfo: {
              user_bg: '/static/img/shop/config/user-poster-bg.png',
              goods_bg: '/static/img/shop/config/goods-poster-bg.png',
              groupon_bg: '/static/img/shop/config/groupon-poster-bg.png',
            },
            forwardInfo: {
              title: '',
              image: '',
              desc: '',
            },
          },
          bind_mobile: 0,
        };
        this.has_wechat_trade_managed = 0;

        // 加载主题
        const sysStore = sys();
        sysStore.setTheme();

        // 模拟用户登录
        const userStore = user();
        if (!storefrontFailed.value && userStore.isLogin) {
          userStore.loginAfter();
        }
        return Promise.resolve(true);
      } else {
        $router.error('InitError', res.msg || '加载失败');
      }
    },
    // 设置 paramsForTabbar
    setParamsForTabbar(params = {}) {
      this.paramsForTabbar = params;
    },
    clearParamsForTabbar() {
      this.paramsForTabbar = {};
    },
  },
  // 运行时装修不得加载其他租户或商城应用的状态。
  persist: { enabled: false },
});

/** 初始化租户编号 */
const adaptTenant = async () => {
  // 1. 获取当前租户 ID
  const oldTenantId = getTenantId();
  let newTenantId = null;

  try {
    // 2.1 情况一：H5：根据 url 参数、域名来获取新的租户ID
    // #ifdef H5
    // H5 环境下的处理逻辑
    if (window?.location) {
      // 优先从 URL 查询参数获取 tenantId
      const urlParams = new URLSearchParams(window.location.search);
      newTenantId = urlParams.get('tenantId');

      // 如果 URL 参数中没有，则通过 host 获取
      if (!newTenantId && window.location.host) {
        const { data } = await getTenantByWebsite(window.location.host);
        newTenantId = data?.id;
      }
    }
    // #endif

    // 2.2 情况二：微信小程序：小程序环境下的处理逻辑 - 根据 appId 获取租户
    // #ifdef MP
    const appId = uni.getAccountInfoSync()?.miniProgram?.appId;
    if (appId) {
      const { data } = await getTenantByWebsite(appId);
      newTenantId = data?.id;
    }
    // #endif

    // 3. 如果是新租户（不相等），则进行切换
    // noinspection EqualityComparisonWithCoercionJS
    if (newTenantId && newTenantId != oldTenantId) {
      // 清理掉登录用户的 token
      const userStore = user();
      userStore.setToken();

      // 设置新的 tenantId 到本地存储
      privateSession().activate(newTenantId);
      console.log('租户 ID 已更新:', `${oldTenantId} -> ${newTenantId}`);
    }
  } catch (error) {
    console.error('adaptTenant 执行失败:', error);
  }
};

/** 初始化装修模版 */
let consumedSnapshot;
const adaptTemplate = async (templateId) => {
  if (storefrontFailed.value) {
    return null;
  }
  const selected = storefront.value;
  // 启动接口已返回包含全部语言的已发布快照。
  const first = selected && selected !== consumedSnapshot;
  consumedSnapshot = selected;
  const result = first
    ? { code: 0, data: selected }
    : selected
    ? await refreshStorefrontDecoration().catch(() => null)
    : templateId
    ? await DiyApi.getDiyTemplate(templateId)
    : await DiyApi.getUsedDiyTemplate();
  if (selected && result?.code !== 0) {
    failStorefront(result?.code);
    return null;
  }
  if (
    selected &&
    (!storefrontValid(result.data) ||
      String(selected.tenantId) !== String(result.data.tenantId) ||
      selected.appKey !== result.data.appKey)
  ) {
    failStorefront(403);
    return null;
  }
  let diyTemplate = selected ? result.data.decoration : result?.data;
  // #ifdef H5
  // Development-only, opt-in fixture. Normal visits always load the server template.
  if (
    !selected &&
    import.meta.env.DEV &&
    new URLSearchParams(window.location.search).get('themePreview') === 'blackGold'
  ) {
    diyTemplate = await fetch('/static/theme/black-gold-demo.json').then((response) =>
      response.json(),
    );
  }
  // #endif
  diyTemplate = normalizeDecoration(diyTemplate);
  const tabbar = diyTemplate?.property?.tabBar;
  if (!tabbar && !diyTemplate?.home?.components?.length && !diyTemplate?.user?.components?.length) {
    return null;
  }
  return {
    basic: { tabbar, theme: tabbar?.theme },
    home: diyTemplate?.home || {},
    user: diyTemplate?.user || {},
  };
};

export default app;

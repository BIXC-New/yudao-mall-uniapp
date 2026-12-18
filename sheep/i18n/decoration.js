// 仅转换与默认文案完全相同的标签，不遍历链接、图片名、商品数据或自由文本。
const defaults = {
  首页: [],
  分类: [],
  购物车: [],
  我的: [],
  常用服务: ['Services', 'よく使うサービス', 'Services'],
  我的账户: ['Account', 'マイアカウント', 'Mon compte'],
  签到: ['Check in', 'チェックイン', 'Pointage'],
  充值: ['Top up', 'チャージ', 'Recharger'],
  提现: ['Withdraw', '出金', 'Retrait'],
  设置: ['Settings', '設定', 'Paramètres'],
  收藏: ['Favorites', 'お気に入り', 'Favoris'],
  浏览足迹: ['History', '閲覧履歴', 'Historique'],
  意见反馈: ['Feedback', 'ご意見', 'Votre avis'],
  分销中心: ['Affiliates', '紹介プログラム', 'Affiliation'],
  拼团订单: ['Group orders', '共同購入', 'Achats groupés'],
  常见问题: ['FAQ', 'よくある質問', 'FAQ'],
  积分商城: ['Rewards', 'ポイント交換', 'Récompenses'],
  关于我们: ['About us', '会社情報', 'À propos'],
  隐私协议: ['Privacy', 'プライバシー', 'Confidentialité'],
  收货地址: ['Addresses', '配送先', 'Adresses'],
  发票管理: ['Invoices', '請求書', 'Factures'],
  联系客服: ['Support', 'お問い合わせ', 'Assistance'],
  全部好物: ['Products', '全商品', 'Tous les produits'],
  人气精选: ['Popular', '人気商品', 'Sélection populaire'],
  购物袋: ['Bag', '買い物かご', 'Panier'],
  查看更多: ['See more', 'もっと見る', 'Voir plus'],
  查看商品: ['View product', '商品を見る', 'Voir le produit'],
  '亲密 · 有度': ['Intimacy in balance', '心地よい距離感', 'Intimité en équilibre'],
  'INTIMATE / 亲密有度': ['INTIMATE', 'INTIMATE / 心地よい距離感', 'INTIMATE / En équilibre'],
  '悦己，从了解自己开始': [
    'Self-care starts with knowing yourself',
    '自分を知ることから始まるセルフケア',
    'Prendre soin de soi, c’est se connaître',
  ],
  搜索适合自己的好物: [
    'Find what suits you',
    '自分に合う商品を探す',
    'Trouvez ce qui vous convient',
  ],
  '自在亲密，恰如所愿': [
    'Intimacy on your terms',
    '自分らしい親密さを',
    'Une intimité à votre rythme',
  ],
  '为每一种相处，留一点探索的空间。': [
    'Leave room for discovery.',
    '新しい発見のために、少しの余白を。',
    'Faites place à la découverte.',
  ],
  用心甄选: ['Selected with care', 'こだわりのセレクト', 'Choisis avec soin'],
  探索适合自己的日常好物: [
    'Explore everyday essentials',
    '日々の暮らしに合うものを探す',
    'Les essentiels du quotidien',
  ],
  '让每一次选择，都更从容': [
    'Choose with confidence',
    '安心して選ぶ',
    'Choisissez en toute confiance',
  ],
};

export function decorationText(value, locale, t) {
  if (typeof value !== 'string' || !Object.prototype.hasOwnProperty.call(defaults, value)) {
    return value;
  }
  const index = ['en', 'ja', 'fr'].indexOf(locale);
  if (index < 0) {
    return value;
  }
  // 导航使用精简名称，不复用其他位置的长标签。
  if (locale === 'en' && ['收藏', '我的账户'].includes(value)) {
    return defaults[value][index];
  }
  const translated = t(value);
  return translated !== value ? translated : defaults[value][index] || value;
}

export function decoratePage(page, locale, t) {
  if (!page || locale === 'zh-CN') {
    return page;
  }
  const translate = (obj, ...keys) => {
    if (!obj) {
      return obj;
    }
    const result = { ...obj };
    for (const key of keys) {
      if (typeof obj[key] === 'string') {
        result[key] = decorationText(obj[key], locale, t);
      }
    }
    return result;
  };
  const result = { ...page };
  if (page.navigationBar) {
    const nav = { ...page.navigationBar };
    for (const key of ['mpCells', 'otherCells']) {
      if (Array.isArray(nav[key])) {
        nav[key] = nav[key].map((cell) => (cell.type === 'text' ? translate(cell, 'text') : cell));
      }
    }
    result.navigationBar = nav;
  }
  if (!Array.isArray(page.components)) {
    return result;
  }
  result.components = page.components.map((component) => {
    const { id, property } = component;
    if (!property) {
      return component;
    }
    if (['MenuGrid', 'MenuList', 'MenuSwiper'].includes(id) && Array.isArray(property.list)) {
      const list = property.list.map((item) => {
        const row = translate(item, 'title', 'subtitle');
        if (item.badge) {
          row.badge = translate(item.badge, 'text');
        }
        return row;
      });
      return { ...component, property: { ...property, list } };
    }
    if (id === 'TitleBar') {
      const title = translate(property, 'title', 'description');
      if (property.more) {
        title.more = translate(property.more, 'text');
      }
      return { ...component, property: title };
    }
    if (id === 'SearchBar') {
      return { ...component, property: translate(property, 'placeholder') };
    }
    if (id === 'ProductCard' && property.btnBuy?.type === 'text') {
      return {
        ...component,
        property: { ...property, btnBuy: translate(property.btnBuy, 'text') },
      };
    }
    return component;
  });
  return result;
}

/**
 * 个人中心只显示一份账户信息：过滤旧装修里的搜索和重复标题，不改动发布快照及其他页面。
 * 标题按当前语言匹配，不依赖顺序、字号或颜色，以免误删「常用服务」等商家栏目。
 */
export function accountOverview(page, locale, t) {
  const normalize = (value) => (typeof value === 'string' ? value.trim().toLowerCase() : '');
  const labels = new Set();
  for (const key of ['我的', '我的账户']) {
    labels.add(normalize(key));
    labels.add(normalize(t(key)));
    labels.add(normalize(decorationText(key, locale, t)));
  }
  const result = { ...page };
  if (Array.isArray(page.components)) {
    result.components = page.components.filter(
      (item) =>
        item.id !== 'SearchBar' &&
        !(item.id === 'TitleBar' && labels.has(normalize(item.property?.title))),
    );
  }
  if (page.navigationBar) {
    const nav = { ...page.navigationBar };
    for (const key of ['mpCells', 'otherCells']) {
      if (Array.isArray(nav[key])) {
        nav[key] = nav[key].filter(
          (cell) =>
            cell.type !== 'search' && !(cell.type === 'text' && labels.has(normalize(cell.text))),
        );
      }
    }
    result.navigationBar = nav;
  }
  return result;
}

// 仅在同一租户、同一模板内切换语言时才传入上次快照。
// 旧接口可能省略整个区块，不能按数组下标逐项拼接新旧数据。
export function mergeLocaleTemplate(next, previous) {
  const empty = { basic: {}, home: {}, user: {} };
  if (!next) {
    return previous || empty;
  }
  if (!previous) {
    return next;
  }
  const result = { ...next };
  if (!next.basic?.tabbar) {
    result.basic = previous.basic;
  }
  for (const key of ['home', 'user']) {
    if (!next[key] || !Object.keys(next[key]).length) {
      result[key] = previous[key];
    }
  }
  return result;
}

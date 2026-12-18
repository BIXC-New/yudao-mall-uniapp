// 弹框挂载在所属页面内，既能继承当前主题，
// 也可避免后台页面重复弹出同一确认框。
const hosts = new Map();

export function activeModalPage() {
  const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : [];
  const page = pages[pages.length - 1];
  return page?.$page?.id ?? page?.$vm?.$page?.id ?? page;
}

export function registerModalHost(page, host, isVisible) {
  if (page == null) {
    return () => {};
  }
  const entry = { host, isVisible };
  hosts.set(page, entry);
  return () => {
    if (hosts.get(page) === entry) {
      hosts.delete(page);
    }
  };
}

function activeHost() {
  const current = hosts.get(activeModalPage());
  if (current && (!current.isVisible || current.isVisible())) {
    return current.host;
  }
  // 浏览器返回可能恢复现有视图，但不会恢复 Uni 的页面栈标识。
  // 同一路由存在多个页面实例时，也不能选用隐藏或归属不明确的弹框容器。
  const candidates = [...hosts.values()].filter((entry) => entry.isVisible?.());
  return candidates.length === 1 ? candidates[0].host : undefined;
}

export function isActiveModalHost(host) {
  return activeHost() === host;
}

export function showThemedModal(options) {
  const host = activeHost();
  // 启动阶段或服务消息可能早于页面布局挂载。
  if (!host) {
    return uni.showModal(options);
  }
  host(options);
}

export function createModalQueue(show) {
  let active;
  const waiting = [];
  function advance() {
    if (active || !waiting.length) {
      return;
    }
    active = waiting.shift();
    show(active);
  }
  return {
    enqueue(options) {
      waiting.push(options);
      advance();
    },
    finish(confirm) {
      if (!active) {
        return;
      }
      const task = active;
      active = null;
      show(null);
      const result = { confirm, cancel: !confirm, errMsg: 'showModal:ok' };
      try {
        task.success?.(result);
        task.complete?.(result);
      } finally {
        advance();
      }
    },
    abandon() {
      const tasks = active ? [active, ...waiting] : [...waiting];
      active = null;
      waiting.length = 0;
      show(null);
      for (const task of tasks) {
        const result = { errMsg: 'showModal:fail page closed' };
        task.fail?.(result);
        task.complete?.(result);
      }
    },
  };
}

// A page-local host keeps modal content inside that page's current theme and prevents
// background pages from showing the same confirmation.
const hosts = new Map();

export function activeModalPage() {
  const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : [];
  const page = pages[pages.length - 1];
  return page?.$page?.id ?? page?.$vm?.$page?.id ?? page;
}

export function registerModalHost(page, host, isVisible) {
  if (page == null) return () => {};
  const entry = { host, isVisible };
  hosts.set(page, entry);
  return () => { if (hosts.get(page) === entry) hosts.delete(page); };
}

function activeHost() {
  const current = hosts.get(activeModalPage());
  if (current && (!current.isVisible || current.isVisible())) return current.host;
  // Browser history can reactivate an existing view without restoring Uni's page-stack ID.
  // Never use a hidden or ambiguous host, even when there are multiple instances of one route.
  const candidates = [...hosts.values()].filter((entry) => entry.isVisible?.());
  return candidates.length === 1 ? candidates[0].host : undefined;
}

export function isActiveModalHost(host) {
  return activeHost() === host;
}

export function showThemedModal(options) {
  const host = activeHost();
  // Some startup/service messages may precede mounting a page layout.
  if (!host) return uni.showModal(options);
  host(options);
}

export function createModalQueue(show) {
  let active;
  const waiting = [];
  function advance() {
    if (active || !waiting.length) return;
    active = waiting.shift();
    show(active);
  }
  return {
    enqueue(options) { waiting.push(options); advance(); },
    finish(confirm) {
      if (!active) return;
      const task = active;
      active = null;
      show(null);
      const result = { confirm, cancel: !confirm, errMsg: 'showModal:ok' };
      try {
        task.success?.(result);
        task.complete?.(result);
      } finally { advance(); }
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

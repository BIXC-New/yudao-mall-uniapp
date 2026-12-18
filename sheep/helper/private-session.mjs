// 每个浏览器会话只认一个身份。已挂载的页面不得接管其他标签页的凭据，
// 请求尚未结束时也不例外。
export function createSession(storage) {
  let epoch = 0;
  let token = storage.getStorageSync('token') || '';
  let tenant = String(storage.getStorageSync('tenant-id') || '');
  let detached = false;
  const matches = () =>
    !detached &&
    token === (storage.getStorageSync('token') || '') &&
    tenant === String(storage.getStorageSync('tenant-id') || '');
  return {
    epoch: () => epoch,
    valid: (stamp) => stamp === epoch && (detached || matches()),
    tenant: () => tenant,
    detached: () => detached,
    token: () => (matches() ? token : ''),
    detach() {
      if (detached || matches()) {
        return false;
      }
      detached = true;
      epoch++;
      token = '';
      return true;
    },
    activate(nextTenant) {
      tenant = String(nextTenant);
      if (!detached) {
        storage.setStorageSync('tenant-id', nextTenant);
      }
    },
    replace(next, refresh, rotation = false) {
      if (!rotation) {
        epoch++;
      }
      // 旧标签页仍可匿名浏览；只有显式重新登录才能取回当前会话，
      // 过期的退出或刷新操作不能取回会话。
      if (detached && (!next || rotation)) {
        return;
      }
      if (detached) {
        if (tenant) {
          storage.setStorageSync('tenant-id', tenant);
        } else {
          storage.removeStorageSync('tenant-id');
        }
      }
      token = next;
      detached = false;
      if (next) {
        storage.setStorageSync('token', next);
      } else {
        storage.removeStorageSync('token');
      }
      if (refresh) {
        storage.setStorageSync('refresh-token', refresh);
      } else {
        storage.removeStorageSync('refresh-token');
      }
    },
  };
}

let session;
export const privateSession = () =>
  (session ??= createSession({
    getStorageSync: (key) => uni.getStorageSync(key),
    setStorageSync: (key, value) => uni.setStorageSync(key, value),
    removeStorageSync: (key) => uni.removeStorageSync(key),
  }));

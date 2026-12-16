// One owner per browser session. Another tab's credentials must never be
// silently adopted by a mounted view, including while a request is pending.
export function createSession(storage) {
  let epoch = 0;
  let token = storage.getStorageSync('token') || '';
  let tenant = String(storage.getStorageSync('tenant-id') || '');
  let detached = false;
  const matches = () => !detached && token === (storage.getStorageSync('token') || '') &&
    tenant === String(storage.getStorageSync('tenant-id') || '');
  return {
    epoch: () => epoch,
    valid: stamp => stamp === epoch && (detached || matches()),
    tenant: () => tenant,
    detached: () => detached,
    token: () => matches() ? token : '',
    detach() {
      if (detached || matches()) return false;
      detached = true;
      epoch++;
      token = '';
      return true;
    },
    activate(nextTenant) {
      tenant = String(nextTenant);
      if (!detached) storage.setStorageSync('tenant-id', nextTenant);
    },
    replace(next, refresh, rotation = false) {
      if (!rotation) epoch++;
      // A stale tab may continue public browsing. Only an explicit login may
      // take ownership again, never a stale logout or refresh operation.
      if (detached && (!next || rotation)) return;
      if (detached) {
        if (tenant) storage.setStorageSync('tenant-id', tenant);
        else storage.removeStorageSync('tenant-id');
      }
      token = next;
      detached = false;
      if (next) storage.setStorageSync('token', next);
      else storage.removeStorageSync('token');
      if (refresh) storage.setStorageSync('refresh-token', refresh);
      else storage.removeStorageSync('refresh-token');
    },
  };
}

let session;
export const privateSession = () => session ??= createSession({
  getStorageSync: key => uni.getStorageSync(key),
  setStorageSync: (key, value) => uni.setStorageSync(key, value),
  removeStorageSync: key => uni.removeStorageSync(key),
});

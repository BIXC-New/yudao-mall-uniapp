import { isQuoteCents } from './money.mjs';

// 下单 UUID 用于关联同一次请求，不是认证凭据。
export function checkoutUuid(source = globalThis.crypto) {
  const bytes = new Uint8Array(16);
  if (source?.getRandomValues) {
    source.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-');
}

export function checkoutRequestKey(payload) {
  const n = (value) => Number(value) || 0;
  const deliveryType = n(payload.deliveryType);
  return JSON.stringify([
    payload.items.map(({ skuId, count, cartId }) => [n(skuId), n(count), n(cartId)]),
    n(payload.couponId),
    deliveryType,
    n(payload.addressId),
    n(payload.pickUpStoreId),
    Boolean(payload.pointStatus),
    n(payload.combinationActivityId),
    n(payload.combinationHeadId),
    n(payload.seckillActivityId),
    n(payload.bargainRecordId),
    n(payload.pointActivityId),
    payload.remark || '',
    deliveryType === 2 ? payload.receiverName || '' : '',
    deliveryType === 2 ? payload.receiverMobile || '' : '',
    // 不改变旧订单指纹；同一 SKU 的不同活动意向不能沿用普通单的重试编号。
    ...(payload.newcomerActivityId != null
      ? [{ newcomerActivityId: String(payload.newcomerActivityId) }]
      : []),
  ]);
}

function retryAssertions(value) {
  const expected = {};
  if (isQuoteCents(value?.expectedPayPrice)) {
    expected.expectedPayPrice = value.expectedPayPrice;
  }
  if (isQuoteCents(value?.expectedLocalDeliveryFee)) {
    expected.expectedLocalDeliveryFee = value.expectedLocalDeliveryFee;
  }
  if (
    typeof value?.paymentChannelCode === 'string' &&
    /^[a-z0-9_]{1,32}$/.test(value.paymentChannelCode)
  ) {
    expected.paymentChannelCode = value.paymentChannelCode;
  }
  return expected;
}

export function createCheckoutRequests({ read, write, uuid = checkoutUuid }) {
  const cache = new Map();
  const limit = 24;
  const validUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  function ledger(scope, persist) {
    const storageKey = `mxcloud:checkout:v1:${scope}`;
    const cacheKey = `${persist}:${scope}`;
    if (!cache.has(cacheKey)) {
      let entries = [];
      if (persist) {
        try {
          const stored = read(storageKey);
          if (Array.isArray(stored)) {
            entries = stored
              .slice(-limit)
              .filter(
                (item) =>
                  Array.isArray(item) &&
                  typeof item[0] === 'string' &&
                  validUUID.test(item[1]?.id ?? item[1]),
              );
          }
        } catch {
          /* Storage may be unavailable; retain an in-memory key. */
        }
      }
      cache.set(cacheKey, new Map(entries));
    }
    const records = cache.get(cacheKey);
    return {
      records,
      save() {
        if (!persist) {
          return;
        }
        try {
          write(storageKey, [...records]);
        } catch {
          /* Keep the in-memory key. */
        }
      },
    };
  }
  return {
    claim(scope, payload, stableAccount, expected) {
      const persist = Boolean(
        stableAccount && !payload.remark && Number(payload.deliveryType) !== 2,
      );
      const fingerprint = checkoutRequestKey(payload);
      const { records, save } = ledger(scope, persist);
      const previous = records.get(fingerprint);
      const current = retryAssertions(expected);
      // 升级前可能有结果未明的下单，只保留旧契约，不给旧编号补写金额。
      const entry =
        typeof previous === 'string'
          ? {
              id: previous,
              assertions: retryAssertions({ paymentChannelCode: current.paymentChannelCode }),
            }
          : previous ?? { id: uuid(), assertions: current };
      records.delete(fingerprint);
      records.set(fingerprint, entry);
      if (records.size > limit) {
        records.delete(records.keys().next().value);
      }
      save();
      return {
        id: entry.id,
        assertions: retryAssertions(entry.assertions),
        complete() {
          if (records.get(fingerprint)?.id !== entry.id) {
            return;
          }
          records.delete(fingerprint);
          save();
        },
      };
    },
  };
}

export const checkoutRequests = createCheckoutRequests({
  read: (key) => uni.getStorageSync(key),
  write: (key, value) => uni.setStorageSync(key, value),
});

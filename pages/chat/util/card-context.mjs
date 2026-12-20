// 路由和消息只传业务主键。商品、订单的展示字段不来自链接或客户端提交的快照。
function positiveId(value) {
  if (typeof value !== 'string' && (typeof value !== 'number' || !Number.isSafeInteger(value))) {
    return '';
  }
  const id = String(value ?? '');
  return /^[1-9]\d{0,18}$/.test(id) && withinLongRange(id) ? id : '';
}

// 以字符串比较 Long 上限，不依赖小程序运行时支持 BigInt。
function withinLongRange(id) {
  return id.length < 19 || id <= '9223372036854775807';
}

export function cardReference(kind, value) {
  const id = positiveId(value);
  if (!id || (kind !== 'goods' && kind !== 'order')) {
    return null;
  }
  return { kind, id };
}

export function cardFromRoute(query = {}) {
  // 旧版商品入口使用 id。多个标识含义不唯一时只打开普通会话。
  const keys = ['spuId', 'orderId', 'id'].filter((key) => query[key] !== undefined);
  if (keys.length !== 1) {
    return null;
  }
  const key = keys[0];
  return cardReference(key === 'orderId' ? 'order' : 'goods', query[key]);
}

export function cardMessage(ref, types) {
  if (!ref || !cardReference(ref.kind, ref.id)) {
    return null;
  }
  const goods = ref.kind === 'goods';
  return {
    contentType: goods ? types.PRODUCT : types.ORDER,
    content: JSON.stringify(goods ? { spuId: ref.id } : { id: ref.id }),
  };
}

export function cardPreview(ref, data) {
  if (ref.kind === 'goods') {
    const item = Array.isArray(data) && data.find((row) => positiveId(row?.id) === ref.id);
    if (!item || !item.name) {
      return null;
    }
    return { ...ref, title: item.name, image: item.picUrl || '', price: item.price };
  }
  if (positiveId(data?.id) !== ref.id || !data.no) {
    return null;
  }
  const first = data.items?.[0];
  return {
    ...ref,
    title: first?.spuName || '',
    image: first?.picUrl || '',
    no: String(data.no),
  };
}

// 页面级草稿：不同会话或离开页面时立即作废，进入客服只读，明确点击后才发送。
export function createCardComposer(state, { valid, fetch, send, types }) {
  let version = 0;

  function clear() {
    version++;
    state.card = null;
    state.sendingCard = false;
  }

  async function load(ref) {
    clear();
    const current = version;
    if (!ref || !valid()) {
      return;
    }
    const result = await fetch(ref).catch(() => null);
    if (current === version && valid() && result?.code === 0) {
      state.card = cardPreview(ref, result.data);
    }
  }

  async function submit(ref) {
    const msg = cardMessage(ref, types);
    if (!msg || state.sendingCard || !valid()) {
      return false;
    }
    const current = version;
    state.sendingCard = true;
    try {
      const result = await send(msg);
      if (result?.code !== 0 || current !== version || !valid()) {
        return false;
      }
      if (state.card?.kind === ref.kind && state.card.id === ref.id) {
        state.card = null;
      }
      return true;
    } finally {
      if (current === version) {
        state.sendingCard = false;
      }
    }
  }

  return { clear, load, submit };
}

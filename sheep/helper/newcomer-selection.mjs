// 选购时只信任服务端明确通过的结果；异常、过期会话和意外响应均不进入结算。
export function newcomerSelectionResult(reply) {
  if (reply?.sessionChanged) {
    return 'stale-session';
  }
  if (reply?.code === 0 && reply.data === true) {
    return 'eligible';
  }
  if (reply?.code === 1013001008) {
    return 'audience';
  }
  if (reply?.code === 1011003009) {
    return 'ineligible';
  }
  if (reply?.code === 1013001006 || reply?.code === 1011003010) {
    return 'changed';
  }
  return 'unavailable';
}

// H5 已解码路由参数，部分原生端可能返回原始编码；旧的普通结算参数保持原样。
export function parseCheckoutRouteData(data) {
  const value = typeof data === 'string' && /^%7b/i.test(data) ? decodeURIComponent(data) : data;
  return JSON.parse(value);
}

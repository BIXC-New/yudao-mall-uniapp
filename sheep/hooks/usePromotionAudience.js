import { computed } from 'vue';
import $store from '@/sheep/store';
import { getTenantId } from '@/sheep/request';
import { privateSession } from '@/sheep/helper/private-session.mjs';
import { storefront, storefrontFailed } from '@/sheep/helper/storefront';

// 活动受众由服务端判断。这里仅维护展示所属的认证会话、租户和商城应用。
export function usePromotionAudience() {
  const shopper = $store('user');
  const app = $store('app');
  const scope = computed(() => ({
    sessionEpoch: shopper.sessionEpoch,
    tenantId: storefront.value?.tenantId ?? (app.defaultDecorationTenant || getTenantId()),
    appKey: storefront.value?.appKey || '',
    unavailable: storefrontFailed.value,
  }));
  return {
    scope,
    current: (value) =>
      value === scope.value && !value.unavailable && privateSession().valid(value.sessionEpoch),
  };
}

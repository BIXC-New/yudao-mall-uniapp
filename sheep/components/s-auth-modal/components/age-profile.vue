<template>
  <view class="age">
    <view class="title">{{ t(registering ? '注册新账号' : '年龄确认') }}</view>
    <view v-if="minimum" class="note">{{ t('仅限年满 {age} 周岁的用户使用', { age: minimum }) }}</view>
    <view v-if="status === 'CHECKING'" class="note">{{ t('加载中') }}</view>
    <view v-else-if="status === 'UNDERAGE'" class="note">{{ t('暂未达到商城使用年龄') }}</view>
    <view v-else-if="status === 'ERROR'" class="note">{{ t('暂时无法确认年龄，请重试') }}</view>
    <template v-else-if="status === 'REQUIRED'">
      <template v-if="registering">
        <uni-easyinput v-model="mobile" type="number" maxlength="11" :placeholder="t('请输入手机号')" />
        <view class="sms">
          <uni-easyinput v-model="code" type="number" maxlength="6" :placeholder="t('请输入验证码')" />
          <button class="ss-reset-button link" @tap="send">{{ getSmsTimer('register') }}</button>
        </view>
        <uni-easyinput v-model="password" type="password" maxlength="16" :placeholder="t('请输入密码')" />
      </template>
      <picker mode="date" start="1900-01-01" :end="today" :value="birthday || today"
        @change="birthday = $event.detail.value">
        <view class="field">{{ t('出生日期') }} · {{ birthday || t('请选择') }} ›</view>
      </picker>
      <picker :range="options" :value="sex" @change="sex = Number($event.detail.value)">
        <view class="field">{{ t('性别') }} · {{ options[sex] }} ›</view>
      </picker>
      <view class="note">{{ t('出生日期用于年龄确认，登记后不能自行修改。性别可不填。') }}</view>
      <button class="ss-reset-button primary" :disabled="pending" @tap="submit">
        {{ t(registering ? '注册' : '确认提交') }}
      </button>
    </template>
    <button v-if="['UNDERAGE','ERROR'].includes(status)" class="ss-reset-button link" @tap="retry">
      {{ t('重新检查') }}
    </button>
    <button v-if="registering" class="ss-reset-button link" @tap="showAuthModal('accountLogin')">
      {{ t('返回登录') }}
    </button>
    <button v-else-if="status !== 'CHECKING'" class="ss-reset-button link" @tap="exit">{{ t('退出登录') }}</button>
  </view>
</template>
<script setup>
  import { computed, ref, onMounted } from 'vue';
  import dayjs from 'dayjs';
  import { t } from '@/sheep/i18n';
  import store from '@/sheep/store';
  import Auth from '@/sheep/api/member/auth';
  import User from '@/sheep/api/member/user';
  import test from '@/sheep/helper/test';
  import { ageError, ageResult, validBirthday } from '@/sheep/helper/age-policy.mjs';
  import { getSmsCode, getSmsTimer, showAuthModal, closeAuthModal } from '@/sheep/hooks/useModal';

  const props = defineProps({ registering: Boolean, agreed: Boolean });
  const user = store('user');
  const modal = store('modal');
  const policy = ref({ status: 'CHECKING' });
  const current = computed(() => props.registering ? policy.value : modal.ageGate);
  const status = computed(() => current.value?.status);
  const minimum = computed(() => current.value?.minimumAge);
  const options = computed(() => [t('不愿透露'), t('男'), t('女')]);
  const today = dayjs().format('YYYY-MM-DD');
  const mobile = ref('');
  const code = ref('');
  const password = ref('');
  const birthday = ref('');
  const sex = ref(0);
  const pending = ref(false);
  const toast = (key) => uni.showToast({ title: t(key), icon: 'none' });

  async function retry() {
    if (!props.registering) return user.loginAfter();
    policy.value = { status: 'CHECKING' };
    const result = await User.agePolicy().catch(() => null);
    const value = result?.data?.minimumAge;
    policy.value = result?.code === 0 && Number.isInteger(value) && value > 0
      ? { status: 'REQUIRED', minimumAge: value } : { status: 'ERROR' };
  }
  onMounted(() => { if (props.registering) retry(); });

  function send() {
    if (!props.agreed) return toast('请选择是否同意协议');
    if (!test.mobile(mobile.value)) return toast('手机号码格式不正确');
    getSmsCode('register', mobile.value);
  }
  async function submit() {
    if (pending.value || status.value !== 'REQUIRED') return;
    if (!validBirthday(birthday.value, today)) return toast('请选择有效的出生日期');
    const profile = { birthday: birthday.value, sex: sex.value };
    pending.value = true;
    try {
      if (props.registering) {
        if (!props.agreed) return toast('请选择是否同意协议');
        if (!test.mobile(mobile.value)) return toast('手机号码格式不正确');
        if (!/^\d{4,6}$/.test(code.value)) return toast('请输入验证码');
        if (!/^(?=.*[A-Za-z])(?=.*[0-9])[a-zA-Z0-9]\S{5,11}$/.test(password.value))
          return toast('需包含字母和数字,长度在6-12之间');
        const payload = { ...profile, mobile: mobile.value, code: code.value, password: password.value };
        password.value = code.value = '';
        const result = await Auth.register(payload);
        if (result?.code === 0) closeAuthModal();
        return;
      }
      const gate = modal.ageGate;
      const result = await User.completeAge(profile);
      if (modal.ageGate !== gate || !user.isLogin) return;
      if (result?.code === 401) return exit();
      if (result?.code === 1004001007) return user.loginAfter();
      if (result?.code !== 0) return toast(ageError(result?.code) || '操作失败，请稍后再试');
      birthday.value = '';
      // Never unlock based on local DOB or a successful HTTP status alone.
      const decision = ageResult(result);
      if (decision.status === 'VERIFIED') return user.loginAfter();
      modal.ageGate = decision;
    } catch {
      toast('操作失败，请稍后再试');
    } finally {
      pending.value = false;
    }
  }
  function exit() {
    closeAuthModal();
    user.logout();
    uni.reLaunch({ url: '/pages/index/index' });
  }
</script>
<style lang="scss" scoped>
  .age { color: var(--ui-TC); }
  .title { font-weight: bold; font-size: 36rpx; }
  .note { margin: 18rpx 0; line-height: 1.5; color: var(--ui-TC-2); font-size: 26rpx; }
  .sms { flex-direction: column; }
  .sms .link { align-self: flex-end; }
  .field, .sms { padding: 18rpx 0; display: flex; align-items: stretch; gap: 16rpx; }
  .field { border-bottom: 1px solid var(--ui-Border); font-size: 28rpx; }
  .link, .primary { font-size: 28rpx; padding: 18rpx 12rpx; line-height: 1.4; }
  .link { color: var(--shop-accent-text, var(--ui-BG-Main)); }
  .primary { background: var(--ui-BG-Main); color: var(--ui-BG-Main-TC); border-radius: 16rpx; width: 100%; }
</style>

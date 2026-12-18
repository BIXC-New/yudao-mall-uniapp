<template>
  <view class="age">
    <view class="title">{{ t('注册新账号') }}</view>
    <uni-easyinput v-model="mobile" type="number" maxlength="11" :placeholder="t('请输入手机号')" />
    <view class="sms sms-row">
      <view class="sms-input">
        <uni-easyinput v-model="code" type="number" maxlength="6" :placeholder="t('验证码')" />
      </view>
      <button class="ss-reset-button code-btn-start" @tap="send">{{
        getSmsTimer('register')
      }}</button>
    </view>
    <uni-easyinput
      v-model="password"
      type="password"
      maxlength="16"
      :placeholder="t('请输入密码')"
    />
    <picker
      mode="date"
      start="1900-01-01"
      :end="today"
      :value="birthday || today"
      @change="birthday = $event.detail.value"
    >
      <view class="field">{{ t('出生日期') }} · {{ birthday || t('请选择') }} ›</view>
    </picker>
    <picker :range="options" :value="sex" @change="sex = Number($event.detail.value)">
      <view class="field">{{ t('性别') }} · {{ options[sex] }} ›</view>
    </picker>
    <view class="note">{{ t('生日和性别选填，生日登记后不能自行修改。') }}</view>
    <button class="ss-reset-button primary" :disabled="pending" @tap="submit">
      {{ t('注册') }}
    </button>
    <button class="ss-reset-button link" @tap="showAuthModal('accountLogin')">
      {{ t('返回登录') }}
    </button>
  </view>
</template>
<script setup>
  import { computed, ref } from 'vue';
  import dayjs from 'dayjs';
  import { t } from '@/sheep/i18n';
  import Auth from '@/sheep/api/member/auth';
  import test from '@/sheep/helper/test';
  import { validBirthday } from '@/sheep/helper/age-policy.mjs';
  import { getSmsCode, getSmsTimer, showAuthModal, closeAuthModal } from '@/sheep/hooks/useModal';

  const props = defineProps({ agreed: Boolean });
  const options = computed(() => [t('不愿透露'), t('男'), t('女')]);
  const today = dayjs().format('YYYY-MM-DD');
  const mobile = ref('');
  const code = ref('');
  const password = ref('');
  const birthday = ref('');
  const sex = ref(0);
  const pending = ref(false);
  const toast = (key) => uni.showToast({ title: t(key), icon: 'none' });

  function send() {
    if (!props.agreed) {
      return toast('请选择是否同意协议');
    }
    if (!test.mobile(mobile.value)) {
      return toast('手机号码格式不正确');
    }
    getSmsCode('register', mobile.value);
  }
  async function submit() {
    if (pending.value) {
      return;
    }
    if (birthday.value && !validBirthday(birthday.value, today)) {
      return toast('请选择有效的出生日期');
    }
    const profile = birthday.value
      ? { birthday: birthday.value, sex: sex.value }
      : { sex: sex.value };
    pending.value = true;
    try {
      if (!props.agreed) {
        return toast('请选择是否同意协议');
      }
      if (!test.mobile(mobile.value)) {
        return toast('手机号码格式不正确');
      }
      if (!/^\d{4,6}$/.test(code.value)) {
        return toast('请输入验证码');
      }
      if (!/^(?=.*[A-Za-z])(?=.*[0-9])[a-zA-Z0-9]\S{5,11}$/.test(password.value)) {
        return toast('需包含字母和数字,长度在6-12之间');
      }
      const payload = {
        ...profile,
        mobile: mobile.value,
        code: code.value,
        password: password.value,
      };
      password.value = code.value = '';
      const result = await Auth.register(payload);
      if (result?.code === 0) {
        closeAuthModal();
      }
    } catch {
      toast('操作失败，请稍后再试');
    } finally {
      pending.value = false;
    }
  }
</script>
<style lang="scss" scoped>
  @import '../index.scss';
  .age {
    color: var(--ui-TC);
  }
  .title {
    font-weight: bold;
    font-size: 36rpx;
  }
  .note {
    margin: 18rpx 0;
    line-height: 1.5;
    color: var(--ui-TC-2);
    font-size: 26rpx;
  }

  .field,
  .sms {
    padding: 18rpx 0;
  }
  .field {
    border-bottom: 1px solid var(--ui-Border);
    font-size: 28rpx;
  }
  .link,
  .primary {
    font-size: 28rpx;
    padding: 18rpx 12rpx;
    line-height: 1.4;
  }
  .link {
    color: var(--shop-accent-text, var(--ui-BG-Main));
  }
  .primary {
    background: var(--ui-BG-Main);
    color: var(--ui-BG-Main-TC);
    border-radius: 16rpx;
    width: 100%;
  }
</style>

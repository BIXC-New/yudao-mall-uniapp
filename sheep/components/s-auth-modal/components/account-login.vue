<!-- 账号密码登录 accountLogin  -->
<template>
  <view>
    <!-- 标题栏 -->
    <view class="head-box ss-m-b-60 ss-flex-col">
      <view class="ss-flex ss-m-b-20">
        <view class="head-title-active" @tap="showAuthModal('smsLogin')">
          {{ t('短信登录') }}
        </view>
        <view class="head-title">{{ t('账号登录') }}</view>
      </view>
      <view class="head-subtitle">{{ t('如果未设置过密码，请点击忘记密码') }}</view>
    </view>

    <!-- 表单项 -->
    <uni-forms
      ref="accountLoginRef"
      v-model="state.model"
      :rules="state.rules"
      validateTrigger="bind"
      labelPosition="top"
      labelAlign="left"
    >
      <uni-forms-item name="mobile" :label="t('账号')">
        <uni-easyinput :placeholder="t('请输入账号')" v-model="state.model.mobile" :inputBorder="false" />
      </uni-forms-item>
      <uni-forms-item name="password" :label="t('密码')">
        <uni-easyinput
          type="password"
          :placeholder="t('请输入密码')"
          v-model="state.model.password"
          :inputBorder="false"
        />
      </uni-forms-item>
      <button class="ss-reset-button forgot-btn" @tap="showAuthModal('resetPassword')">
        {{ t('忘记密码') }}
      </button>

      <login-captcha ref="captcha" :busy="pending" />
      <button class="ss-reset-button login-btn-start" :disabled="pending" @tap="accountLoginSubmit">{{ t('登录') }}</button>
    </uni-forms>
  </view>
</template>

<script setup>
  import { t } from '@/sheep/i18n';
  import { ref, reactive, unref } from 'vue';
  import sheep from '@/sheep';
  import { mobile, password } from '@/sheep/validate/form';
  import { showAuthModal, closeAuthModal } from '@/sheep/hooks/useModal';
  import LoginCaptcha from './login-captcha.vue';
  import AuthUtil from '@/sheep/api/member/auth';

  const accountLoginRef = ref(null);
  const captcha = ref(null);

  const emits = defineEmits(['onConfirm']);

  const props = defineProps({
    agreeStatus: {
      type: [Boolean, null],
      default: null,
    },
  });

  const pending = ref(false);

  // 数据
  const state = reactive({
    model: {
      mobile: '', // 账号
      password: '', // 密码
    },
    rules: {
      mobile,
      password,
    },
  });

  // 账号登录
  async function accountLoginSubmit() {
    if (pending.value) return;
    // 表单验证
    const validate = await unref(accountLoginRef)
      .validate()
      .catch(() => false);
    if (!validate) return;

    // 检查协议状态
    if (props.agreeStatus !== true) {
      emits('onConfirm', true);
      if (props.agreeStatus === false) {
        sheep.$helper.toast(t('您已拒绝协议，无法继续登录'));
      } else {
        sheep.$helper.toast(t('请选择是否同意协议'));
      }
      return;
    }

    // 提交数据
    if (pending.value) return;
    pending.value = true;
    const mobile = state.model.mobile;
    const password = state.model.password;
    let submitted = false;
    let result;
    try {
      const captchaVerification = await captcha.value?.verify();
      if (!captchaVerification || !captcha.value) return;
      // Discard the ticket if input/protocol changed during verification.
      if (props.agreeStatus !== true || state.model.mobile !== mobile || state.model.password !== password) {
        await captcha.value.reload();
        return;
      }
      submitted = true;
      state.model.password = '';
      result = await AuthUtil.login({ mobile, password, captchaVerification });
      if (result?.code === 0) closeAuthModal();
    } finally {
      pending.value = false;
      if (submitted && result?.code !== 0) captcha.value?.reload();
    }
  }
</script>

<style lang="scss" scoped>
  @import '../index.scss';
</style>

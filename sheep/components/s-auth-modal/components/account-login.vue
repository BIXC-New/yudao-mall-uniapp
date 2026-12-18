<!-- 账号密码登录 accountLogin  -->
<template>
  <view>
    <!-- 标题栏 -->
    <view v-show="!stageOpen" class="head-box ss-m-b-60 ss-flex-col">
      <view class="ss-flex ss-m-b-20">
        <view class="head-title-active" @tap="showAuthModal('smsLogin')">
          {{ t('短信登录') }}
        </view>
        <view class="head-title">{{ t('账号登录') }}</view>
      </view>
    </view>

    <!-- 表单项 -->
    <uni-forms
      v-show="!stageOpen"
      ref="accountLoginRef"
      v-model="state.model"
      :rules="state.rules"
      validateTrigger="bind"
      labelPosition="top"
      labelAlign="left"
    >
      <uni-forms-item name="mobile" :label="t('账号')">
        <uni-easyinput
          :placeholder="t('请输入账号')"
          v-model="state.model.mobile"
          :inputBorder="false"
        />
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

      <login-captcha v-if="!compact && !stageOpen" ref="captcha" :busy="pending" />
      <button
        class="ss-reset-button login-btn-start"
        :disabled="pending"
        @tap="accountLoginSubmit"
        >{{ t('登录') }}</button
      >
    </uni-forms>
    <view
      v-if="stageOpen"
      class="auth-challenge"
      role="dialog"
      aria-modal="true"
      :aria-label="t('安全验证')"
    >
      <login-captcha ref="captcha" compact :busy="pending" />
      <view class="auth-challenge__actions">
        <button
          class="ss-reset-button auth-challenge__cancel"
          :disabled="authSending"
          @tap="cancelChallenge"
          >{{ t('取消') }}</button
        >
        <button class="ss-reset-button login-btn-start" :disabled="pending" @tap="verifyAndLogin">{{
          t('登录')
        }}</button>
      </view>
    </view>
  </view>
</template>

<script setup>
  import { t } from '@/sheep/i18n';
  import { ref, reactive, unref, watch, onBeforeUnmount } from 'vue';
  import sheep from '@/sheep';
  import { mobile, password } from '@/sheep/validate/form';
  import { showAuthModal, closeAuthModal } from '@/sheep/hooks/useModal';
  import LoginCaptcha from './login-captcha.vue';
  import AuthUtil from '@/sheep/api/member/auth';

  const accountLoginRef = ref(null);
  const captcha = ref(null);

  const emits = defineEmits(['onConfirm', 'challenge-stage']);

  const props = defineProps({
    compact: Boolean,
    agreeStatus: {
      type: [Boolean, null],
      default: null,
    },
  });

  const pending = ref(false);
  const authSending = ref(false);
  const stageOpen = ref(false);
  let attempt = 0;
  onBeforeUnmount(() => {
    attempt += 1;
  });

  function setStage(open) {
    if (!open) {
      attempt += 1;
    }
    stageOpen.value = open;
    emits('challenge-stage', open);
  }

  function cancelChallenge() {
    if (!authSending.value) {
      setStage(false);
    }
  }
  watch(
    () => props.compact,
    (compact) => {
      if (!compact) {
        cancelChallenge();
      }
    },
  );
  defineExpose({ cancelChallenge });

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
    if (pending.value) {
      return;
    }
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

    if (props.compact) {
      if (!pending.value) {
        uni.hideKeyboard?.();
        setStage(true);
      }
      return;
    }
    await verifyAndLogin();
  }

  async function verifyAndLogin() {
    if (pending.value || props.agreeStatus !== true || (props.compact && !stageOpen.value)) {
      return;
    }
    const challenge = captcha.value;
    const verificationAttempt = attempt;
    if (!challenge) {
      return;
    }
    pending.value = true;
    const mobile = state.model.mobile;
    const password = state.model.password;
    let submitted = false;
    let result;
    try {
      const captchaVerification = await challenge.verify();
      if (
        !captchaVerification ||
        sheep.$store('modal').auth !== 'accountLogin' ||
        attempt !== verificationAttempt ||
        captcha.value !== challenge ||
        (props.compact && !stageOpen.value)
      ) {
        return;
      }
      // 校验期间输入或协议状态有变，原票据即作废。
      if (
        props.agreeStatus !== true ||
        state.model.mobile !== mobile ||
        state.model.password !== password
      ) {
        await captcha.value.reload();
        return;
      }
      submitted = true;
      authSending.value = true;
      state.model.password = '';
      result = await AuthUtil.login({ mobile, password, captchaVerification });
      if (result?.code === 0) {
        setStage(false);
        closeAuthModal();
      }
    } finally {
      pending.value = false;
      authSending.value = false;
      if (submitted && result?.code !== 0) {
        if (stageOpen.value) {
          setStage(false);
        } else {
          captcha.value?.reload();
        }
      }
    }
  }
</script>

<style lang="scss" scoped>
  @import '../index.scss';
  .auth-challenge__actions {
    display: flex;
    gap: 8px;
    margin-top: 12px;
    button {
      flex: 1 1 0;
      width: auto;
      min-width: 0;
    }
    .auth-challenge__cancel {
      min-height: 44px;
      border-radius: 10px;
      color: var(--ui-TC);
      background: var(--ui-BG-2);
    }
  }
</style>

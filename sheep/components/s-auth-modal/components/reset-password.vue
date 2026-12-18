<!-- 重置密码（未登录时）  -->
<template>
  <view>
    <!-- 标题栏 -->
    <view class="head-box ss-m-b-60">
      <view class="head-title ss-m-b-20">{{ t('重置密码') }}</view>
    </view>

    <!-- 表单项 -->
    <uni-forms
      ref="resetPasswordRef"
      v-model="state.model"
      :rules="state.rules"
      validateTrigger="bind"
      labelPosition="top"
      labelAlign="left"
    >
      <uni-forms-item name="mobile" :label="t('手机号')">
        <view class="sms-row">
          <view class="sms-input">
            <uni-easyinput
              :placeholder="t('手机号')"
              v-model="state.model.mobile"
              type="number"
              :inputBorder="false"
            />
          </view>
          <button
            class="ss-reset-button code-btn code-btn-start"
            :disabled="state.isMobileEnd"
            :class="{ 'code-btn-end': state.isMobileEnd }"
            @tap="getSmsCode('resetPassword', state.model.mobile)"
          >
            {{ getSmsTimer('resetPassword') }}
          </button>
        </view>
      </uni-forms-item>

      <uni-forms-item name="code" :label="t('验证码')">
        <uni-easyinput
          :placeholder="t('请输入验证码')"
          v-model="state.model.code"
          type="number"
          maxlength="4"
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
      <uni-forms-item name="confirmPassword" :label="t('确认密码')">
        <uni-easyinput
          type="password"
          :placeholder="t('请再次输入密码')"
          v-model="state.model.confirmPassword"
          :inputBorder="false"
        />
      </uni-forms-item>
      <button
        class="ss-reset-button login-btn-start"
        :disabled="pending"
        @tap="resetPasswordSubmit"
      >
        {{ t('确认') }}
      </button>
    </uni-forms>

    <button v-if="!isLogin" class="ss-reset-button type-btn" @tap="showAuthModal('accountLogin')">
      {{ t('返回登录') }}
    </button>
  </view>
</template>

<script setup>
  import { t } from '@/sheep/i18n';
  import { computed, ref, reactive, unref } from 'vue';
  import sheep from '@/sheep';
  import { code, mobile, password } from '@/sheep/validate/form';
  import { showAuthModal, closeAuthModal, getSmsCode, getSmsTimer } from '@/sheep/hooks/useModal';
  import UserApi from '@/sheep/api/member/user';

  const resetPasswordRef = ref(null);
  const isLogin = computed(() => sheep.$store('user').isLogin);

  const pending = ref(false);

  // 数据
  const state = reactive({
    isMobileEnd: false, // 手机号输入完毕
    model: {
      mobile: '', // 手机号
      code: '', // 验证码
      password: '', // 密码
      confirmPassword: '', // 仅在本地校验，不提交
    },
    rules: {
      code,
      mobile,
      password,
      confirmPassword: {
        rules: [
          {
            required: true,
            get errorMessage() {
              return t('请再次输入密码');
            },
          },
          {
            validateFunction(_rule, value, _data, callback) {
              if (value !== state.model.password) {
                callback(t('两次输入的密码不一致'));
              }
              return true;
            },
          },
        ],
      },
    },
  });

  // 重置密码
  const resetPasswordSubmit = async () => {
    if (pending.value) {
      return;
    }
    // 参数校验
    const validate = await unref(resetPasswordRef)
      .validate()
      .catch(() => false);
    if (!validate) {
      return;
    }
    // 异步操作返回后再次校验，再组装请求。
    if (
      pending.value ||
      !state.model.confirmPassword ||
      state.model.confirmPassword !== state.model.password
    ) {
      return;
    }
    pending.value = true;
    const payload = {
      mobile: state.model.mobile,
      code: state.model.code,
      password: state.model.password,
    };
    state.model.password = '';
    state.model.confirmPassword = '';
    state.model.code = '';
    let result;
    try {
      result = await UserApi.resetUserPassword(payload);
    } finally {
      pending.value = false;
    }
    if (result?.code !== 0) {
      return;
    }
    closeAuthModal();
    if (isLogin.value && sheep.$store('user').userInfo.mobile === payload.mobile) {
      await sheep.$store('user').logout();
    }
    if (!isLogin.value) {
      showAuthModal('accountLogin');
    }
  };
</script>

<style lang="scss" scoped>
  @import '../index.scss';
</style>

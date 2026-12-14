<!-- 重置密码（未登录时）  -->
<template>
  <view>
    <!-- 标题栏 -->
    <view class="head-box ss-m-b-60">
      <view class="head-title ss-m-b-20">{{ t('重置密码') }}</view>
      <view class="head-subtitle">{{ t('为了您的账号安全，设置密码前请先进行安全验证') }}</view>
    </view>

    <!-- 表单项 -->
    <uni-forms
      ref="resetPasswordRef"
      v-model="state.model"
      :rules="state.rules"
      validateTrigger="bind"
      labelWidth="140"
      labelAlign="center"
    >
      <uni-forms-item name="mobile" :label="t('手机号')">
        <uni-easyinput
          :placeholder="t('请输入手机号')"
          v-model="state.model.mobile"
          type="number"
          :inputBorder="false"
        >
          <template v-slot:right>
            <button
              class="ss-reset-button code-btn code-btn-start"
              :disabled="state.isMobileEnd"
              :class="{ 'code-btn-end': state.isMobileEnd }"
              @tap="getSmsCode('resetPassword', state.model.mobile)"
            >
              {{ getSmsTimer('resetPassword') }}
            </button>
          </template>
        </uni-easyinput>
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
        >
          <template v-slot:right>
            <button class="ss-reset-button login-btn-start" :disabled="pending" @tap="resetPasswordSubmit">
              {{ t('确认') }}
            </button>
          </template>
        </uni-easyinput>
      </uni-forms-item>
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
    },
    rules: {
      code,
      mobile,
      password,
    },
  });

  // 重置密码
  const resetPasswordSubmit = async () => {
    if (pending.value) return;
    // 参数校验
    const validate = await unref(resetPasswordRef)
      .validate()
      .catch(() => false);
    if (!validate) {
      return;
    }
    // 发起请求
    if (pending.value) return;
    pending.value = true;
    const payload = { mobile: state.model.mobile, code: state.model.code, password: state.model.password };
    state.model.password = '';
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
    // 成功后，用户重新登录
    showAuthModal('accountLogin')
  };
</script>

<style lang="scss" scoped>
  @import '../index.scss';
</style>

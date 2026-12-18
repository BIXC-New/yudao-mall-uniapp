<!-- 修改密码（登录时）  -->
<template>
  <view>
    <!-- 标题栏 -->
    <view class="head-box ss-m-b-60">
      <view class="head-title ss-m-b-20">{{ t('修改密码') }}</view>
    </view>

    <!-- 表单项 -->
    <uni-forms
      ref="changePasswordRef"
      v-model="state.model"
      :rules="state.rules"
      validateTrigger="bind"
      labelPosition="top"
      labelAlign="left"
    >
      <uni-forms-item name="code" :label="t('验证码')">
        <view class="sms-row">
          <view class="sms-input">
            <uni-easyinput
              :placeholder="t('验证码')"
              v-model="state.model.code"
              type="number"
              maxlength="4"
              :inputBorder="false"
            />
          </view>
          <button
            class="ss-reset-button code-btn code-btn-start"
            :disabled="state.isMobileEnd"
            :class="{ 'code-btn-end': state.isMobileEnd }"
            @tap="getSmsCode('changePassword')"
          >
            {{ getSmsTimer('changePassword') }}
          </button>
        </view>
      </uni-forms-item>

      <uni-forms-item name="password" :label="t('密码')">
        <uni-easyinput
          type="password"
          :placeholder="t('请输入密码')"
          v-model="state.model.password"
          :inputBorder="false"
        />
      </uni-forms-item>
      <button
        class="ss-reset-button login-btn-start"
        :disabled="pending"
        @tap="changePasswordSubmit"
      >
        {{ t('确认') }}
      </button>
    </uni-forms>

    <button class="ss-reset-button type-btn" @tap="closeAuthModal">
      {{ t('取消修改') }}
    </button>
  </view>
</template>

<script setup>
  import { t } from '@/sheep/i18n';
  import { ref, reactive, unref } from 'vue';
  import { code, password } from '@/sheep/validate/form';
  import { closeAuthModal, showAuthModal, getSmsCode, getSmsTimer } from '@/sheep/hooks/useModal';
  import sheep from '@/sheep';
  import UserApi from '@/sheep/api/member/user';

  const changePasswordRef = ref(null);

  const pending = ref(false);

  // 数据
  const state = reactive({
    model: {
      mobile: '', // 手机号
      code: '', // 验证码
      password: '', // 密码
    },
    rules: {
      code,
      password,
    },
  });

  // 更改密码
  async function changePasswordSubmit() {
    if (pending.value) {
      return;
    }
    // 参数校验
    const validate = await unref(changePasswordRef)
      .validate()
      .catch(() => false);
    if (!validate) {
      return;
    }
    // 发起请求
    if (pending.value) {
      return;
    }
    pending.value = true;
    const payload = { code: state.model.code, password: state.model.password };
    state.model.password = '';
    state.model.code = '';
    let result;
    try {
      result = await UserApi.updateUserPassword(payload);
    } finally {
      pending.value = false;
    }
    if (result?.code !== 0) {
      return;
    }
    closeAuthModal();
    await sheep.$store('user').logout();
    showAuthModal('accountLogin');
  }
</script>

<style lang="scss" scoped>
  @import '../index.scss';
</style>

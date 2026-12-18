<!-- 绑定/更换手机号 changeMobile  -->
<template>
  <view>
    <!-- 标题栏 -->
    <view class="head-box ss-m-b-60">
      <view class="head-title ss-m-b-20">
        {{ userInfo.mobile ? t('更换手机号') : t('绑定手机号') }}
      </view>
    </view>

    <!-- 表单项 -->
    <uni-forms
      ref="changeMobileRef"
      v-model="state.model"
      :rules="state.rules"
      validateTrigger="bind"
      labelPosition="top"
      labelAlign="left"
    >
      <uni-forms-item v-if="replacing" name="oldCode" :label="t('原手机验证码')">
        <view class="sms-row">
          <view class="sms-input">
            <uni-easyinput
              v-model="state.model.oldCode"
              :placeholder="t('原手机验证码')"
              :inputBorder="false"
              type="number"
              maxlength="4"
            />
          </view>
          <button
            class="ss-reset-button code-btn code-btn-start"
            @tap="getSmsCode('verifyOldMobile')"
          >
            {{ getSmsTimer('verifyOldMobile') }}
          </button>
        </view>
      </uni-forms-item>
      <uni-forms-item name="mobile" :label="replacing ? t('新手机号') : t('手机号')">
        <view class="sms-row">
          <view class="sms-input">
            <uni-easyinput
              :placeholder="t('手机号')"
              v-model="state.model.mobile"
              :inputBorder="false"
              type="number"
            />
          </view>
          <button
            class="ss-reset-button code-btn code-btn-start"
            :disabled="state.isMobileEnd"
            :class="{ 'code-btn-end': state.isMobileEnd }"
            @tap="getSmsCode('changeMobile', state.model.mobile)"
          >
            {{ getSmsTimer('changeMobile') }}
          </button>
        </view>
      </uni-forms-item>

      <uni-forms-item name="code" :label="replacing ? t('新手机验证码') : t('验证码')">
        <uni-easyinput
          :placeholder="t('请输入验证码')"
          v-model="state.model.code"
          :inputBorder="false"
          type="number"
          maxlength="4"
        />
      </uni-forms-item>
      <button class="ss-reset-button login-btn-start" :disabled="pending" @tap="changeMobileSubmit">
        {{ t('确认') }}
      </button>
    </uni-forms>

    <!-- 微信独有：读取手机号 -->
    <button
      v-if="!replacing && !registeredStorefront && 'WechatMiniProgram' === sheep.$platform.name"
      :disabled="pending"
      class="ss-reset-button type-btn"
      open-type="getPhoneNumber"
      @getphonenumber="getPhoneNumber"
    >
      {{ t('微信绑定手机号') }}
    </button>
  </view>
</template>

<script setup>
  import { t } from '@/sheep/i18n';
  import { storefront as registeredStorefront } from '@/sheep/helper/storefront';
  import { computed, ref, reactive, unref } from 'vue';
  import sheep from '@/sheep';
  import { code, mobile } from '@/sheep/validate/form';
  import { closeAuthModal, showAuthModal, getSmsCode, getSmsTimer } from '@/sheep/hooks/useModal';
  import UserApi from '@/sheep/api/member/user';

  const pending = ref(false);
  const changeMobileRef = ref(null);
  const userInfo = computed(() => sheep.$store('user').userInfo);

  const replacing = computed(() => !!userInfo.value.mobile);

  // 数据
  const state = reactive({
    isMobileEnd: false, // 手机号输入完毕
    model: {
      mobile: '', // 手机号
      code: '', // 验证码
      oldCode: '',
    },
    get rules() {
      return replacing.value ? { code, mobile, oldCode: code } : { code, mobile };
    },
  });

  // 绑定手机号
  async function changeMobileSubmit() {
    if (pending.value) {
      return;
    }
    pending.value = true;
    try {
      const valid = await unref(changeMobileRef)
        .validate()
        .catch(() => false);
      if (!valid) {
        return;
      }
      const wasBound = replacing.value;
      const { mobile, code, oldCode } = state.model;
      const result = await UserApi.updateUserMobile({ mobile, code, ...(wasBound && { oldCode }) });
      if (result?.code !== 0) {
        return;
      }
      closeAuthModal();
      if (wasBound) {
        // 服务端已撤销本人的全部会话，不能用旧 token 刷资料。
        await sheep.$store('user').logout();
        showAuthModal('accountLogin');
      } else {
        await sheep.$store('user').getInfo();
      }
    } finally {
      pending.value = false;
    }
  }

  // 微信只做首次绑定；更换号码须使用原号码和新号码验证。
  async function getPhoneNumber(e) {
    if (
      replacing.value ||
      pending.value ||
      !e.detail?.code ||
      e.detail.errMsg !== 'getPhoneNumber:ok'
    ) {
      return;
    }
    pending.value = true;
    try {
      const result = await UserApi.updateUserMobileByWeixin(e.detail.code);
      if (result?.code === 0) {
        closeAuthModal();
        await sheep.$store('user').getInfo();
      }
    } finally {
      pending.value = false;
    }
  }
</script>

<style lang="scss" scoped>
  @import '../index.scss';
</style>

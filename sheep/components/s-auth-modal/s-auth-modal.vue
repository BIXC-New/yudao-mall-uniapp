<template>
  <!-- 登录与账户验证 -->
  <su-popup
    :type="desktop || challengeStage ? 'center' : 'bottom'"
    :safe-area="!desktop && !challengeStage"
    :static-content="!desktop"
    persistent-content
    :isMaskClick="challengeStage ? false : null"
    @maskClick="cancelChallenge"
    backgroundColor="var(--ui-BG)"
    :show="authType !== ''"
    round="10"
    :showClose="false"
    @close="closeAuthModal"
  >
    <view
      class="login-wrap"
      :class="{
        'login-wrap--desktop': desktop,
        'login-wrap--challenge': challengeStage,
        'login-wrap--bottom': !desktop && !challengeStage,
        'login-wrap--reset': authType === 'resetPassword',
      }"
    >
      <button
        class="ss-reset-button auth-close"
        :aria-label="t('关闭')"
        @tap="challengeStage ? cancelChallenge() : closeAuthModal()"
        >×</button
      >
      <age-profile
        v-if="authType === 'register'"
        :key="authType"
        :agreed="state.protocol === true"
      />
      <button
        v-if="!challengeStage && ['accountLogin', 'smsLogin'].includes(authType)"
        class="ss-reset-button register-link"
        @tap="showAuthModal('register')"
        >{{ t('注册新账号') }}</button
      >
      <!-- 1. 账号密码登录 accountLogin -->
      <account-login
        v-if="authType === 'accountLogin'"
        ref="accountLoginForm"
        :compact="!desktop"
        @challenge-stage="challengeOpen = $event"
        :agreeStatus="state.protocol"
        @onConfirm="onConfirm"
      />

      <!-- 2. 短信登录  smsLogin -->
      <sms-login
        v-if="authType === 'smsLogin'"
        :agreeStatus="state.protocol"
        @onConfirm="onConfirm"
      />

      <!-- 3. 忘记密码 resetPassword-->
      <reset-password v-if="authType === 'resetPassword'" />

      <!-- 4. 绑定手机号 changeMobile -->
      <change-mobile v-if="authType === 'changeMobile'" />

      <!-- 5. 修改密码 changePassword-->
      <changePassword v-if="authType === 'changePassword'" />

      <!-- 6. 微信小程序授权 -->
      <mp-authorization v-if="authType === 'mpAuthorization'" />

      <!-- 7. 第三方登录 -->
      <view
        v-if="!storefront && !challengeStage && ['accountLogin', 'smsLogin'].includes(authType)"
        class="auto-login-box ss-flex ss-flex-col ss-row-center ss-col-center"
      >
        <!-- 7.1 微信小程序的快捷登录 -->
        <view v-if="sheep.$platform.name === 'WechatMiniProgram'" class="ss-flex register-box">
          <button
            class="ss-reset-button login-btn"
            open-type="getPhoneNumber"
            @getphonenumber="getPhoneNumber"
          >
            {{ t('快捷登录') }}
          </button>
        </view>

        <!-- 7.2 微信的公众号、App、小程序的登录，基于 openid + code -->
        <button
          v-if="
            ['WechatOfficialAccount', 'WechatMiniProgram', 'App'].includes(sheep.$platform.name) &&
            sheep.$platform.isWechatInstalled
          "
          @tap="thirdLogin('wechat')"
          class="ss-reset-button auto-login-btn"
        >
          <image
            class="auto-login-img"
            :src="sheep.$url.static('/static/img/shop/platform/wechat.png')"
          />
        </button>

        <!-- 7.3 iOS 登录 TODO 芋艿：等后面搞 App 再弄 -->
        <button
          v-if="sheep.$platform.os === 'ios' && sheep.$platform.name === 'App'"
          @tap="thirdLogin('apple')"
          class="ss-reset-button auto-login-btn"
        >
          <image
            class="auto-login-img"
            :src="sheep.$url.static('/static/img/shop/platform/apple.png')"
          />
        </button>

        <!-- 7.4 支付宝小程序登录 -->
        <button
          v-if="sheep.$platform.name === 'alipayMiniProgram'"
          @tap="thirdLogin('alipay')"
          class="ss-reset-button auto-login-btn"
        >
          <image
            class="auto-login-img"
            :src="sheep.$url.static('/static/img/shop/pay/alipay.png')"
          />
        </button>
      </view>

      <!-- 用户协议的勾选 -->
      <view
        v-if="!challengeStage && ['accountLogin', 'smsLogin', 'register'].includes(authType)"
        class="agreement-box ss-flex ss-flex-col ss-col-center"
        :class="{ shake: currentProtocol }"
      >
        <view class="agreement-title ss-m-b-20">{{ t('请选择是否同意以下协议(请联网查看)：') }}</view>
        
        <view class="agreement-options-container">
          <!-- 同意选项 -->
          <view class="agreement-option ss-m-b-20">
            <view class="radio ss-flex ss-col-center" @tap="onAgree">
              <radio
                :checked="state.protocol === true"
                color="var(--ui-BG-Main)"
                style="transform: scale(0.8)"
                @tap.stop="onAgree"
              />
              <view class="agreement-text">
                {{ t('我已阅读并同意遵守') }}
                <text class="tcp-text" @tap.stop="onProtocol('用户协议')">
                  {{ t('《用户协议》') }}
                </text>
                <text> {{ t('与') }} </text>
                <text class="tcp-text" @tap.stop="onProtocol('隐私协议')">
                  {{ t('《隐私协议》') }}
                </text>
              </view>
            </view>
          </view>
          
          <!-- 拒绝选项 -->
          <view class="agreement-option">
            <view class="radio ss-flex ss-col-center" @tap="onRefuse">
              <radio
                :checked="state.protocol === false"
                color="#ff4d4f"
                style="transform: scale(0.8)"
                @tap.stop="onRefuse"
              />
              <view class="agreement-text">
                {{ t('我拒绝遵守') }}
                <text class="tcp-text" @tap.stop="onProtocol('用户协议')">
                  {{ t('《用户协议》') }}
                </text>
                <text> {{ t('与') }} </text>
                <text class="tcp-text" @tap.stop="onProtocol('隐私协议')">
                  {{ t('《隐私协议》') }}
                </text>
              </view>
            </view>
          </view>
        </view>
      </view>
      <view class="safe-box" />
    </view>
  </su-popup>
</template>

<script setup>
  import { useWebDesktop } from '@/sheep/helper/use-web-storefront';
  const desktop = useWebDesktop();

  import { storefront } from '@/sheep/helper/storefront';
  import { t } from '@/sheep/i18n';
  import { computed, reactive, ref, watch } from 'vue';
  import sheep from '@/sheep';
  import AgeProfile from './components/age-profile.vue';
  import accountLogin from './components/account-login.vue';
  import smsLogin from './components/sms-login.vue';
  import resetPassword from './components/reset-password.vue';
  import changeMobile from './components/change-mobile.vue';
  import changePassword from './components/change-password.vue';
  import mpAuthorization from './components/mp-authorization.vue';
  import { closeAuthModal, showAuthModal } from '@/sheep/hooks/useModal';

  const modalStore = sheep.$store('modal');
  // 授权弹窗类型
  const authType = computed(() => modalStore.auth);
  // 弹框打开后，其他登录方式也可能已经建立会话。关闭过期登录入口和滑块。
  watch(
    [authType, () => sheep.$store('user').isLogin],
    ([type, signedIn]) => {
      if (signedIn && (type === 'accountLogin' || type === 'smsLogin')) {
        closeAuthModal();
      }
    },
    { immediate: true },
  );
  const accountLoginForm = ref(null);
  const challengeOpen = ref(false);
  const challengeStage = computed(
    () => !desktop.value && authType.value === 'accountLogin' && challengeOpen.value,
  );
  function cancelChallenge() {
    if (challengeStage.value) {
      accountLoginForm.value?.cancelChallenge();
    }
  }
  watch(authType, () => {
    challengeOpen.value = false;
  });

  const state = reactive({
    protocol: null, // null表示未选择，true表示同意，false表示拒绝
  });

  const currentProtocol = ref(false);

  // 同意协议
  function onAgree() {
    state.protocol = true;
  }
  
  // 拒绝协议
  function onRefuse() {
    state.protocol = false;
  }

  // 查看协议
  function onProtocol(title) {
    closeAuthModal();
    sheep.$router.go('/pages/public/richtext', {
      title,
    });
  }

  // 点击登录 / 注册事件
  function onConfirm(e) {
    currentProtocol.value = e;
    setTimeout(() => {
      currentProtocol.value = false;
    }, 1000);
  }

  // 第三方授权登陆（微信小程序、Apple）
  const thirdLogin = async (provider) => {
    if (state.protocol !== true) {
      currentProtocol.value = true;
      setTimeout(() => {
        currentProtocol.value = false;
      }, 1000);
      
      if (state.protocol === false) {
        sheep.$helper.toast(t('您已拒绝协议，无法继续登录'));
      } else {
        sheep.$helper.toast(t('请选择是否同意协议'));
      }
      return;
    }
    // #ifdef MP-WEIXIN
    modalStore.wechatProfilePending = provider === 'wechat';
    // #endif
    let loginRes = false;
    try {
      loginRes = await sheep.$platform.useProvider(provider).login();
      if (loginRes) {
        closeAuthModal();
      }
    } finally {
      // #ifdef MP-WEIXIN
      if (!loginRes) {
        modalStore.wechatProfilePending = false;
      }
      // #endif
    }
  };

  // 微信小程序的“手机号快速验证”：https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/getPhoneNumber.html
  const getPhoneNumber = async (e) => {
    if (e.detail.errMsg !== 'getPhoneNumber:ok') {
      sheep.$helper.toast(t('快捷登录失败'));
      return;
    }
    let result = await sheep.$platform.useProvider().mobileLogin(e.detail);
    if (result) {
      closeAuthModal();
    }
  };
</script>

<style lang="scss" scoped>
  @import './index.scss';

  .shake {
    animation: shake 0.05s linear 4 alternate;
  }

  .auth-close {
    float: right;
    width: 40px;
    height: 40px;
    color: var(--ui-TC);
    font-size: 26px;
    line-height: 1;
  }
  .login-wrap {
    box-sizing: border-box;
    --auth-font-size: 15px;
    --auth-support-size: 14px;
    // 字段校验用于引导修改，服务端或验证码错误保留各自的提示样式。
    --auth-field-feedback: var(--shop-accent-text, var(--ui-TC));
    font-family: system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Noto Sans',
      'PingFang SC', 'Microsoft YaHei', sans-serif;
    font-size: var(--auth-font-size);
    line-height: 1.5;
    word-break: normal;
    :deep(button),
    :deep(uni-button),
    :deep(input),
    :deep(textarea),
    :deep(.uni-input-input),
    :deep(.uni-input-placeholder),
    :deep(.uni-easyinput__placeholder-class) {
      font-family: inherit;
      letter-spacing: normal;
    }
    :deep(.uni-easyinput__content-input),
    :deep(.uni-easyinput__content-textarea),
    :deep(.uni-easyinput__placeholder-class),
    :deep(.uni-input-placeholder) {
      font-size: var(--auth-font-size);
      line-height: 1.5;
    }
    :deep(.uni-easyinput__placeholder-class),
    :deep(.uni-input-placeholder) {
      color: var(--ui-Placeholder, var(--ui-TC-2));
    }
    :deep(.agreement-text),
    :deep(.agreement-title),
    :deep(.tcp-text),
    :deep(.head-subtitle),
    :deep(.head-title),
    :deep(.head-title-active) {
      word-break: normal;
    }

    padding: 20px 6% calc(20px + env(safe-area-inset-bottom));
    color: var(--ui-TC);
    background: var(--ui-BG);
    overflow-wrap: anywhere;
    :deep(.uni-easyinput__content) {
      min-height: 44px;
      background: var(--ui-Input-BG, var(--ui-BG)) !important;
      color: var(--ui-TC) !important;
      border: 1px solid var(--ui-Input-Border, var(--ui-Border));
      border-radius: 10px;
    }
    :deep(.uni-easyinput__content:focus-within) {
      outline: 2px solid var(--auth-field-feedback);
    }
    // 登录框已有外层焦点边框，只在这里去掉主题叠加的内圈。
    :deep(.uni-easyinput__content-input:focus-within) {
      box-shadow: none;
    }
    // 多行错误提示保留在文档流中，输入框同时采用主题强调色。
    :deep(.uni-forms-item__inner) {
      padding-bottom: 16px;
    }
    :deep(.uni-forms-item-error .uni-forms-item__inner) {
      padding-bottom: 0;
    }
    :deep(.uni-forms-item-error .uni-easyinput__content) {
      border-color: var(--auth-field-feedback) !important;
    }
    :deep(.uni-error-message) {
      position: static;
      margin: 8px 0 16px;
      border-left: 3px solid var(--auth-field-feedback);
      padding-left: 8px !important;
      line-height: 20px;
      word-break: normal;
    }
    :deep(.uni-error-message-text) {
      color: var(--auth-field-feedback);
      font-size: var(--auth-support-size);
      line-height: 20px;
    }
    :deep(.label-text) {
      color: var(--ui-TC);
      font-size: var(--auth-support-size);
      font-weight: 600;
    }
    :deep(.uni-forms-item__label) {
      width: 100% !important;
    }
  }
  .register-link {
    width: fit-content;
    margin-left: 0;
    max-width: calc(100% - 60px);
    min-height: 44px;
    white-space: normal;
    color: var(--shop-accent-text, var(--ui-TC));
    margin-bottom: 10px;
    font-size: var(--auth-support-size);
    font-weight: 600;
  }
  @keyframes shake {
    from {
      transform: translateX(-10rpx);
    }
    to {
      transform: translateX(10rpx);
    }
  }

  .register-box {
    position: relative;
    justify-content: center;
    .register-btn {
      color: var(--ui-TC-2, #777777);
      font-size: 30rpx;
      font-weight: 500;
    }
    .or-title {
      margin: 0 16rpx;
      color: var(--ui-TC-2, #777777);
      font-size: 30rpx;
      font-weight: 400;
    }
    .login-btn {
      color: var(--ui-BG-Main);
      font-size: 30rpx;
      font-weight: 500;
    }
  }
  .safe-box {
    height: calc(constant(safe-area-inset-bottom) / 5 * 3);
    height: calc(env(safe-area-inset-bottom) / 5 * 3);
  }

  .agreement-box {
    margin-top: 16px;
    padding-top: 16px;
    border-top: 1px solid var(--ui-Border);
    color: var(--ui-TC-2);
    font-size: var(--auth-support-size);
    line-height: 1.6;
  }
  .agreement-options-container,
  .agreement-title {
    width: 100%;
  }
  .radio {
    min-height: 44px;
    gap: 6px;
  }
  .agreement-text {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .tcp-text {
    margin: 0 3px;
    color: var(--shop-accent-text, var(--ui-TC));
    text-decoration: underline;
  }
  .auto-login-btn {
    margin-top: 12px;
    padding: 6px;
  }
  .auto-login-img {
    width: 36px;
    height: 36px;
  }
  // 溢出内容由底部弹层统一滚动，避免内外表单争抢滚动手势。
  .login-wrap--bottom {
    padding-top: 12px;
    padding-bottom: 12px;
    .auth-close {
      width: 44px;
      height: 44px;
    }
    :deep(.uni-forms-item__label) {
      height: auto;
      min-height: 0;
      padding: 0 0 4px;
    }
    :deep(.uni-forms-item__inner) {
      padding-bottom: 8px;
    }
    :deep(.uni-forms-item-error .uni-forms-item__inner) {
      padding-bottom: 0;
    }
    :deep(.uni-error-message) {
      margin-top: 4px;
      margin-bottom: 8px;
    }
    &.login-wrap--reset {
      :deep(.head-box) {
        margin-bottom: 8px !important;
      }
      :deep(.head-title) {
        margin-bottom: 0;
      }
      :deep(.type-btn) {
        margin-top: 4px;
        margin-bottom: 0;
      }
    }
  }
  .login-wrap--desktop,
  .login-wrap--challenge {
    max-height: 85vh;
    overflow-y: auto;
  }

  .login-wrap--challenge {
    position: relative;
    width: 296px;
    max-width: calc(100vw - 32px);
    padding: 16px;
    border-radius: 16px;
    .auth-close {
      float: none;
      position: absolute;
      right: 8px;
      top: 7px;
    }
    :deep(.captcha__head) {
      padding-right: 34px;
    }
  }
  .login-wrap--desktop {
    width: min(480px, calc(100vw - 48px));
    padding: 24px 28px;
    border-radius: 16px;
  }
</style>

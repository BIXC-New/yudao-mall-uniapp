<template>
  <s-layout :bgStyle="{ color: '#fff' }" class="set-wrap" :title="t('系统设置')">
    <view class="header-box ss-flex-col ss-row-center ss-col-center">
      <view class="settings-brand" aria-hidden="true">暮</view>
      <view class="name ss-m-b-24">{{ t('暮雪商城') }}</view>
    </view>

    <view class="container-list">
      <uni-list :border="false">
        <uni-list-item
          :title="t('语言')"
          :rightText="currentLanguage"
          showArrow
          clickable
          :border="false"
          class="list-border"
          @tap="state.showModal = true"
        />
        <uni-list-item
          :title="t('当前版本')"
          :rightText="appInfo.version"
          showArrow
          clickable
          :border="false"
          class="list-border"
          @tap="onCheckUpdate"
        />
        <uni-list-item
          :title="t('本地缓存')"
          :rightText="storageSize"
          showArrow
          :border="false"
          class="list-border"
        />
        <uni-list-item
          :title="t('关于我们')"
          showArrow
          clickable
          :border="false"
          class="list-border"
          @tap="
            sheep.$router.go('/pages/public/richtext', {
              title: '关于我们',
            })
          "
        />
        <!-- 为了过审 只有 iOS-App 有注销账号功能 -->
        <uni-list-item
          v-if="isLogin && sheep.$platform.os === 'ios' && sheep.$platform.name === 'App'"
          :title="t('注销账号')"
          rightText=""
          showArrow
          clickable
          :border="false"
          class="list-border"
          @click="onLogoff"
        />
      </uni-list>
    </view>
    <view class="set-footer ss-flex-col ss-row-center ss-col-center">
      <view class="agreement-box ss-flex ss-col-center ss-m-b-40">
        <view class="ss-flex ss-col-center ss-m-b-10">
          <view
            class="tcp-text"
            @tap="
              sheep.$router.go('/pages/public/richtext', {
                title: '用户协议',
              })
            "
          >
            {{ t('《用户协议》') }}
          </view>
          <view class="agreement-text">{{ t('与') }}</view>
          <view
            class="tcp-text"
            @tap="
              sheep.$router.go('/pages/public/richtext', {
                title: '隐私协议',
              })
            "
          >
            {{ t('《隐私协议》') }}
          </view>
        </view>
      </view>
    </view>
    <su-fixed bottom placeholder>
      <view class="ss-p-x-20 ss-p-b-40">
        <button
          class="loginout-btn ss-reset-button ui-BG-Main ui-Shadow-Main"
          @tap="onLogout"
          v-if="isLogin"
        >
          {{ t('退出登录') }}
        </button>
      </view>
    </su-fixed>
    <su-popup :show="state.showModal" round="20" :showClose="true" @close="state.showModal = false">
      <view class="language-sheet">
        <view class="language-title">{{ t('语言') }}</view>
        <view
          v-for="item in languageOptions"
          :key="item.value || 'default'"
          class="language-row"
          :class="{ selected: state.preference === item.value }"
          @tap="chooseLanguage(item.value)"
        >
          <text class="language-code">{{
            item.value ? item.value.split('-')[0].toUpperCase() : '◎'
          }}</text>
          <text class="language-label">{{ item.label }}</text>
          <text v-if="state.preference === item.value">✓</text>
        </view>
      </view>
    </su-popup>
  </s-layout>
</template>

<script setup>
  import { showThemedModal } from '@/sheep/helper/themed-modal.mjs';
  import { getLocale, preferredLocale, LOCALES, setLocale, t } from '@/sheep/i18n';
  import sheep from '@/sheep';
  import { computed, reactive } from 'vue';
  import AuthUtil from '@/sheep/api/member/auth';

  const appInfo = computed(() => sheep.$store('app').info);
  const isLogin = computed(() => sheep.$store('user').isLogin);
  const currentLanguage = computed(() => LOCALES.find(({ value }) => value === getLocale())?.label);

  const languageOptions = computed(() => [
    { label: t('跟随商城默认语言'), value: null },
    ...LOCALES.map(({ value, label }) => ({ value, label })),
  ]);

  async function chooseLanguage(value) {
    state.showModal = false;
    if (!setLocale(value)) return;
    state.preference = value;
    const cart = sheep.$store('cart');
    cart.emptyList();
    const appStore = sheep.$store('app');
    const updateTemplate = appStore.refreshTemplate();
    if (isLogin.value) cart.getList();
    await updateTemplate;
    sheep.$store('sys').setTheme();
    uni.reLaunch({ url: '/pages/index/user' });
  }
  const storageSize = uni.getStorageInfoSync().currentSize + 'Kb';
  const state = reactive({
    showModal: false,
    preference: preferredLocale() ?? null,
  });

  function onCheckUpdate() {
    sheep.$platform.checkUpdate();
    // 小程序初始化时已检查更新
    // H5实时更新无需检查
    // App 1.跳转应用市场更新 2.手动热更新 3.整包更新
  }

  // 注销账号
  function onLogoff() {
    showThemedModal({
      title: t('提示'),
      content: t('确认注销账号？'),
      success: async function (res) {
        if (!res.confirm) {
          return;
        }
        const { code } = await AuthUtil.logout();
        if (code !== 0) {
          return;
        }
        sheep.$store('user').logout();
        sheep.$router.go('/pages/index/user');
      },
    });
  }

  // 退出账号
  function onLogout() {
    showThemedModal({
      title: t('提示'),
      content: t('确认退出账号？'),
      success: async function (res) {
        if (!res.confirm) {
          return;
        }
        const { code } = await AuthUtil.logout();
        if (code !== 0) {
          return;
        }
        sheep.$store('user').logout();
        sheep.$router.go('/pages/index/user');
      },
    });
  }
</script>

<style lang="scss" scoped>
  .language-sheet {
    padding: 40rpx 32rpx;
    background: var(--ui-BG, #fff);
    color: var(--ui-TC, #202634);
    .language-title {
      font-size: 36rpx;
      font-weight: 600;
      margin-bottom: 30rpx;
    }
    .language-row {
      display: flex;
      align-items: center;
      padding: 22rpx;
      margin-top: 14rpx;
      border-radius: 22rpx;
      background: var(--ui-BG-1, #f6f7fa);
      font-size: 29rpx;
      border: 2rpx solid transparent;
    }
    .language-label {
      flex: 1;
      margin: 0 20rpx;
    }
    .language-code {
      width: 64rpx;
      line-height: 64rpx;
      border-radius: 16rpx;
      text-align: center;
      font-size: 24rpx;
      font-weight: 600;
      background: var(--ui-BG, #fff);
    }
    .selected {
      background: var(--ui-BG-Main-light, #eff5ff);
      color: var(--shop-accent-text, var(--ui-TC));
      border-color: currentColor;
      font-weight: 600;
    }
  }

  .container-list {
    width: 100%;
  }

  .set-title {
    margin: 0 30rpx;
  }

  .header-box {
    padding: 60rpx 32rpx 32rpx;
    text-align: center;

    .settings-brand {
      display: flex;
      justify-content: center;
      align-items: center;
      width: 112rpx;
      height: 112rpx;
      margin-bottom: 22rpx;
      border-radius: 30rpx;
      color: var(--ui-BG-Main-TC);
      background: var(--ui-BG-Main);
      font-size: 50rpx;
      font-weight: 700;
    }

    .name {
      font-size: 42rpx;
      font-weight: 400;
      color: var(--ui-TC, $dark-3);
    }

    .version {
      font-size: 32rpx;
      font-weight: 500;
      line-height: 32rpx;
      color: var(--ui-TC-2, $gray-b);
    }
  }

  .set-footer {
    margin: 60rpx 32rpx 0;
    text-align: center;
    word-break: normal;
    overflow-wrap: anywhere;

    .agreement-box {
      font-size: 26rpx;
      font-weight: 500;

      .tcp-text {
        color: var(--shop-accent-text, var(--ui-BG-Main));
      }

      .agreement-text {
        color: var(--ui-TC-2, $dark-9);
      }
    }
  }

  .loginout-btn {
    width: 100%;
    min-height: 44px;
    border-radius: 40rpx;
    font-size: 30rpx;
  }

  .list-border {
    font-size: 28rpx;
    font-weight: 400;
    color: var(--ui-TC, #333333);
    border-bottom: 2rpx solid var(--ui-Border, #eeeeee);
  }

  :deep(.uni-list-item__content-title) {
    font-size: 28rpx;
    font-weight: 500;
    color: var(--ui-TC, #333);
  }

  :deep(.uni-list-item__extra-text) {
    color: var(--ui-TC-2, #bbbbbb);
    font-size: 28rpx;
  }
</style>

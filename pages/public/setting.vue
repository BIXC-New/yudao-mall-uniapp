<template>
  <s-layout :bgStyle="{ color: '#fff' }" class="set-wrap" :title="t('系统设置')">
    <view class="header-box ss-flex-col ss-row-center ss-col-center">
      <image
        class="logo-img ss-m-b-46"
        :src="sheep.$url.cdn(appInfo.logo)"
        mode="aspectFit"
      ></image>
      <view class="name ss-m-b-24">{{ t(appInfo.name) }}</view>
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
              title: '关于我们'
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
                title: '用户协议'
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
                title: '隐私协议'
              })
            "
          >
            {{ t('《隐私协议》') }}
          </view>
        </view>
      </view>
      <view class="copyright-text ss-m-b-10">{{ t(appInfo.copyright) }}</view>
      <view class="copyright-text">{{ appInfo.copytime }}</view>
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
        <view v-for="item in languageOptions" :key="item.value || 'default'"
          class="language-row" :class="{ selected: state.preference === item.value }"
          @tap="chooseLanguage(item.value)">
          <text class="language-code">{{ item.value ? item.value.split('-')[0].toUpperCase() : '◎' }}</text>
          <text class="language-label">{{ item.label }}</text>
          <text v-if="state.preference === item.value">✓</text>
        </view>
      </view>
    </su-popup>
  </s-layout>
</template>

<script setup>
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
    uni.showModal({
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
    uni.showModal({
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
    color: #202634;
    .language-title { font-size: 36rpx; font-weight: 600; margin-bottom: 30rpx; }
    .language-row {
      display: flex;
      align-items: center;
      padding: 22rpx;
      margin-top: 14rpx;
      border-radius: 22rpx;
      background: #f6f7fa;
      font-size: 29rpx;
      border: 2rpx solid transparent;
    }
    .language-label { flex: 1; margin: 0 20rpx; }
    .language-code {
      width: 64rpx;
      line-height: 64rpx;
      border-radius: 16rpx;
      text-align: center;
      font-size: 24rpx;
      font-weight: 600;
      background: white;
    }
    .selected { background: #eff5ff; border-color: #5084ec; color: #245dc2; font-weight: 600; }
  }

  .container-list {
    width: 100%;
  }

  .set-title {
    margin: 0 30rpx;
  }

  .header-box {
    padding: 100rpx 0;

    .logo-img {
      width: 160rpx;
      height: 160rpx;
      border-radius: 50%;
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
    margin: 100rpx 0 0 0;

    .copyright-text {
      font-size: 22rpx;
      font-weight: 500;
      color: var(--ui-TC-2, $gray-c);
      line-height: 30rpx;
    }

    .agreement-box {
      font-size: 26rpx;
      font-weight: 500;

      .tcp-text {
        color: var(--ui-BG-Main);
      }

      .agreement-text {
        color: var(--ui-TC-2, $dark-9);
      }
    }
  }

  .loginout-btn {
    width: 100%;
    height: 80rpx;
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

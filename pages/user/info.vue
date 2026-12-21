<!-- 用户信息 -->
<template>
  <s-layout :title="t('用户信息')" class="set-userinfo-wrap">
    <!-- #ifdef H5 -->
    <s-web-account current="/pages/user/info">
      <!-- #endif -->
      <view v-if="state.ready" class="profile">
        <view class="profile-card profile-hero">
          <view class="profile-avatar">
            <image
              v-if="state.model.avatar && !avatarError"
              :src="sheep.$url.cdn(state.model.avatar)"
              mode="aspectFill"
              @error="avatarError = true"
            />
            <uni-icons
              v-else
              type="person"
              size="34"
              color="var(--shop-accent-text)"
              aria-hidden="true"
            />
          </view>
          <view class="profile-identity">
            <text class="profile-name">{{ state.model.nickname || t('我的账户') }}</text>
            <!-- #ifdef MP -->
            <button
              class="ss-reset-button profile-action"
              open-type="chooseAvatar"
              @chooseavatar="onChooseAvatar"
              >{{ t('修改头像') }}</button
            >
            <!-- #endif -->
            <!-- #ifndef MP -->
            <button class="ss-reset-button profile-action" @tap="onChangeAvatar">{{
              t('修改头像')
            }}</button>
            <!-- #endif -->
          </view>
        </view>

        <view class="profile-card">
          <text class="profile-title">{{ t('基本资料') }}</text>
          <view class="profile-row">
            <text class="profile-label">{{ t('昵称') }}</text>
            <input
              v-model="state.model.nickname"
              type="nickname"
              class="profile-input"
              :aria-label="t('昵称')"
              :placeholder="t('设置昵称')"
              placeholder-class="profile-placeholder"
            />
          </view>
          <view class="profile-row">
            <text class="profile-label">{{ t('性别') }}</text>
            <radio-group @change="onChangeGender" class="profile-choice" :aria-label="t('性别')">
              <label v-for="item in sexRadioMap" :key="item.value" class="profile-option">
                <radio
                  :value="item.value"
                  color="var(--ui-BG-Main)"
                  :checked="Number(item.value) === Number(state.model.sex || 0)"
                />
                <text>{{ item.name }}</text>
              </label>
            </radio-group>
          </view>
          <view class="profile-row" id="profile-age">
            <text class="profile-label">{{ t('出生日期') }}</text>
            <picker
              v-if="state.age.status === 'REQUIRED'"
              mode="date"
              start="1900-01-01"
              :end="today"
              :value="today"
              :disabled="state.savingBirthday"
              @change="registerBirthday"
            >
              <view class="profile-picker"
                >{{ t('补充生日') }} <text aria-hidden="true">›</text></view
              >
            </picker>
            <button
              v-else-if="state.age.status === 'ERROR'"
              class="ss-reset-button profile-retry"
              @tap="refreshAge"
              >{{ t('年龄状态暂不可用') }} · {{ t('重试') }}</button
            >
            <text
              v-else
              class="age-status"
              :class="'age-status--' + state.age.status.toLowerCase()"
            >
              {{ ageStatusText }}
            </text>
          </view>
        </view>

        <view class="profile-card">
          <text class="profile-title">{{ t('账号安全') }}</text>
          <button class="ss-reset-button profile-row profile-nav" @tap="onChangeMobile">
            <text class="profile-label">{{ t('手机号') }}</text>
            <text class="profile-value">{{ userInfo.mobile || t('请绑定手机号') }}</text>
            <text class="profile-chevron" aria-hidden="true">›</text>
          </button>
          <button class="ss-reset-button profile-row profile-nav" @tap="onSetPassword">
            <text class="profile-label">{{ t('登录密码') }}</text>
            <text class="profile-value">{{ t('修改') }}</text>
            <text class="profile-chevron" aria-hidden="true">›</text>
          </button>
          <button
            class="ss-reset-button profile-row profile-nav"
            @tap="sheep.$router.go('/pages/user/address/list')"
          >
            <text class="profile-label">{{ t('地址管理') }}</text>
            <text class="profile-value" />
            <text class="profile-chevron" aria-hidden="true">›</text>
          </button>
        </view>

        <view v-if="!storefront && sheep.$platform.name !== 'H5'" class="profile-card">
          <text class="profile-title">{{ t('第三方账号绑定') }}</text>
          <view class="profile-row profile-nav">
            <text class="profile-label">{{ t('微信') }}</text>
            <text class="profile-value">{{ state.thirdInfo.nickname || '' }}</text>
            <button
              v-if="state.thirdInfo.openid"
              class="ss-reset-button profile-action"
              @tap="unBindThirdOauth"
              >{{ t('解绑') }}</button
            >
            <button v-else class="ss-reset-button profile-action" @tap="bindThirdOauth">{{
              t('绑定')
            }}</button>
          </view>
        </view>
        <view class="profile-footer">
          <button class="ss-reset-button profile-save" :disabled="state.saving" @tap="onSubmit">{{
            t('保存')
          }}</button>
        </view>
      </view>
      <s-shop-state
        v-else
        :loading="!state.loadFailed"
        :error="state.loadFailed"
        :title="t(state.loadFailed ? '个人资料暂时加载不出来' : '加载中')"
        :action="state.loadFailed ? t('重试') : ''"
        @action="getUserInfo"
      />
      <!-- #ifdef H5 -->
    </s-web-account>
    <!-- #endif -->
  </s-layout>
</template>

<script setup>
  import { showThemedModal } from '@/sheep/helper/themed-modal.mjs';
  import dayjs from 'dayjs';
  import { ageError, ageResult, validBirthday } from '@/sheep/helper/age-policy.mjs';
  import { storefront } from '@/sheep/helper/storefront';
  import { t } from '@/sheep/i18n';
  import { computed, reactive, ref, watch, onBeforeMount } from 'vue';
  import { onShow } from '@dcloudio/uni-app';
  import sheep from '@/sheep';
  import { clone } from '@/sheep/helper/lodash';
  import { showAuthModal } from '@/sheep/hooks/useModal';
  import UserApi from '@/sheep/api/member/user';
  import {
    chooseAndUploadFile,
    uploadFilesFromPath,
  } from '@/sheep/components/s-uploader/choose-and-upload-file';

  const state = reactive({
    model: {}, // 个人信息
    ready: false,
    savingBirthday: false,
    age: { status: 'CHECKING' },
    loadFailed: false,
    saving: false,
    thirdInfo: {}, // 社交用户的信息
  });

  const avatarError = ref(false);
  watch(
    () => state.model.avatar,
    () => {
      avatarError.value = false;
    },
  );
  const ageStatusText = computed(
    () =>
      ({
        VERIFIED: t('已达到购买年龄'),
        UNDERAGE: t('已登记，未达到购买年龄'),
        CHECKING: t('加载中'),
      }[state.age.status]),
  );

  const sexRadioMap = [
    {
      get name() {
        return t('不愿透露');
      },
      value: '0',
    },
    {
      get name() {
        return t('男');
      },
      value: '1',
    },
    {
      get name() {
        return t('女');
      },
      value: '2',
    },
  ];

  const userInfo = computed(() => sheep.$store('user').userInfo);

  // 选择性别
  function onChangeGender(e) {
    state.model.sex = Number(e.detail.value);
  }

  // 修改手机号
  const onChangeMobile = () => {
    showAuthModal('changeMobile');
  };

  // 选择微信的头像，进行上传
  async function onChooseAvatar(e) {
    const tempUrl = e.detail.avatarUrl || '';
    if (!tempUrl) return;
    const files = await uploadFilesFromPath(tempUrl);
    if (files?.length > 0) {
      state.model.avatar = files[0].url;
    }
  }

  // 手动选择头像，进行上传
  async function onChangeAvatar() {
    const files = await chooseAndUploadFile({ type: 'image' });
    if (files?.length > 0) {
      state.model.avatar = files[0].url;
    }
  }

  // 修改密码
  function onSetPassword() {
    showAuthModal('changePassword');
  }

  // 绑定第三方账号
  async function bindThirdOauth() {
    let result = await sheep.$platform.useProvider('wechat').bind();
    if (result) {
      await getUserInfo();
    }
  }

  // 解绑第三方账号
  function unBindThirdOauth() {
    showThemedModal({
      title: t('解绑提醒'),
      content: t('解绑后您将无法通过微信登录此账号'),
      cancelText: t('再想想'),
      confirmText: t('确定'),
      success: async function (res) {
        if (!res.confirm) {
          return;
        }
        const result = await sheep.$platform.useProvider('wechat').unbind(state.thirdInfo.openid);
        if (result) {
          await getUserInfo();
        }
      },
    });
  }

  const today = dayjs().format('YYYY-MM-DD');
  function registerBirthday(event) {
    const birthday = event.detail.value;
    if (state.savingBirthday || !validBirthday(birthday, today)) {
      return;
    }
    showThemedModal({
      title: t('出生日期'),
      content: t('确认登记 {date}？保存后无法自行修改。', { date: birthday }),
      confirmText: t('确定'),
      cancelText: t('取消'),
      success: async ({ confirm }) => {
        if (!confirm || state.savingBirthday) {
          return;
        }
        state.savingBirthday = true;
        try {
          const result = await UserApi.completeAge({ birthday, sex: Number(state.model.sex || 0) });
          if (result?.code === 0) {
            state.age = ageResult(result);
          } else if (result?.code === 1004001007) {
            state.savingBirthday = false;
            await refreshAge();
          }
          if (result?.code !== 0) {
            sheep.$helper.toast(t(ageError(result?.code) || '操作失败，请稍后再试'));
          }
        } catch {
          sheep.$helper.toast(t('操作失败，请稍后再试'));
        } finally {
          state.savingBirthday = false;
        }
      },
    });
  }

  async function onSubmit() {
    if (state.saving) {
      return;
    }
    state.saving = true;
    try {
      const result = await UserApi.updateUser({
        avatar: state.model.avatar,
        nickname: state.model.nickname,
        sex: state.model.sex,
      });
      if (result?.code === 0) {
        await getUserInfo();
      }
    } catch {
      sheep.$helper.toast(t('操作失败，请稍后再试'));
    } finally {
      state.saving = false;
    }
  }

  let ageRequest = 0;
  async function refreshAge() {
    if (state.savingBirthday) {
      return;
    }
    const request = ++ageRequest;
    try {
      const decision = ageResult(await UserApi.ageStatus());
      if (request === ageRequest && !state.savingBirthday) {
        state.age = decision;
      }
    } catch {
      if (request === ageRequest && !state.savingBirthday) {
        state.age = { status: 'ERROR' };
      }
    }
  }

  const getUserInfo = async () => {
    state.loadFailed = false;
    try {
      const profile = await sheep.$store('user').getInfo(true);
      if (!profile) {
        throw new Error('profile');
      }
      state.model = clone(profile);
      state.ready = true;
      void refreshAge();
    } catch {
      state.loadFailed = true;
      return;
    }
    if (!storefront.value && sheep.$platform.name !== 'H5') {
      try {
        state.thirdInfo = (await sheep.$platform.useProvider('wechat').getInfo()) || {};
      } catch {
        state.thirdInfo = {};
      }
    }
  };

  onBeforeMount(getUserInfo);
  onShow(() => {
    if (state.ready) {
      void refreshAge();
    }
  });
</script>

<style lang="scss" scoped>
  .profile {
    max-width: 640px;
    margin: 0 auto;
    padding: 16px 16px 28px;
    box-sizing: border-box;
    color: var(--ui-TC);
  }
  .profile-card {
    margin-bottom: 12px;
    padding: 14px 16px 6px;
    background: var(--ui-BG);
    border: 1px solid var(--ui-Border);
    border-radius: 16px;
  }
  .profile-hero {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 16px;
  }
  .profile-avatar {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 60px;
    width: 60px;
    height: 60px;
    border-radius: 50%;
    overflow: hidden;
    background: var(--ui-BG-1);
    border: 1px solid var(--ui-Border);
  }
  .profile-avatar image {
    width: 100%;
    height: 100%;
  }
  .profile-identity {
    min-width: 0;
  }
  .profile-name,
  .profile-title {
    display: block;
    font-size: 16px;
    font-weight: 650;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }
  .profile-title {
    margin-bottom: 4px;
  }
  .profile-action,
  .profile-picker,
  .profile-retry {
    color: var(--shop-accent-text);
    font-size: 14px;
    min-height: 44px;
  }
  .profile-row {
    display: grid;
    grid-template-columns: minmax(0, 33%) minmax(0, 1fr);
    gap: 10px;
    align-items: center;
    padding: 6px 0;
    min-height: 52px;
    width: 100%;
    box-sizing: border-box;
    border-top: 1px solid var(--ui-Border);
  }
  .profile-title + .profile-row {
    border-top: 0;
  }
  .profile-label,
  .profile-value {
    min-width: 0;
    text-align: left;
    font-size: 14px;
    line-height: 1.35;
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .profile-value {
    text-align: right;
    color: var(--ui-TC-1);
  }
  .profile-input {
    min-width: 0;
    height: 42px;
    padding: 0 10px;
    color: var(--ui-TC);
    font-size: 14px;
    background: var(--ui-Input-BG);
    border: 1px solid var(--ui-Input-Border);
    border-radius: 9px;
  }
  .profile-placeholder {
    color: var(--ui-TC-2);
  }
  .profile-choice {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 9px;
  }
  .profile-option {
    display: flex;
    align-items: center;
    gap: 2px;
    min-height: 40px;
    color: var(--ui-TC);
    font-size: 14px;
  }
  .profile-option radio {
    transform: scale(0.75);
  }
  .profile-picker {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .profile-retry {
    justify-content: flex-start;
    text-align: left;
    white-space: normal;
    line-height: 1.35;
  }
  .age-status {
    padding: 6px 9px;
    border-radius: 8px;
    background: var(--ui-BG-1);
    color: var(--ui-TC-1);
    font-size: 14px;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }
  .age-status--verified {
    color: var(--shop-accent-text);
  }
  .profile-nav {
    grid-template-columns: minmax(0, 33%) minmax(0, 1fr) auto;
  }
  .profile-chevron {
    color: var(--shop-accent-text);
    font-size: 21px;
  }
  .profile-footer {
    padding-top: 4px;
  }
  .profile-save {
    width: 100%;
    min-height: 46px;
    border-radius: 11px;
    padding: 10px 16px;
    color: var(--ui-BG-Main-TC);
    background: var(--ui-BG-Main);
    font-size: 15px;
    font-weight: 650;
  }
  .profile-save[disabled] {
    opacity: 0.6;
  }
  /* #ifdef H5 */
  @media (min-width: 920px) {
    .web-storefront {
      .profile {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(410px, 100%), 1fr));
        gap: 20px;
        max-width: none;
        padding: 0;
      }
      .profile-card {
        margin: 0;
        padding: 20px;
      }
      .profile-hero,
      .profile-footer {
        grid-column: 1 / -1;
      }
      .profile-title {
        margin-bottom: 12px;
        font-size: 18px;
      }
      .profile-save {
        width: 168px;
        margin-left: auto;
        cursor: pointer;
      }
      .profile-nav,
      .profile-action,
      .profile-picker {
        cursor: pointer;
      }
      .profile-label,
      .profile-value,
      .profile-option,
      .age-status {
        word-break: normal;
      }
    }
  }
  /* #endif */
</style>

<!-- 用户信息 -->
<template>
  <s-layout :title="t('用户信息')" class="set-userinfo-wrap">
    <uni-forms
      v-if="state.ready"
      :model="state.model"
      :rules="state.rules"
      labelPosition="left"
      border
      class="form-box"
    >
      <!-- 头像 -->
      <view class="ss-flex ss-row-center ss-col-center ss-p-t-60 ss-p-b-0 bg-white">
        <view class="header-box-content">
          <su-image
            class="content-img"
            isPreview
            :current="0"
            :src="state.model?.avatar || sheep.$url.static('/static/img/shop/default_avatar.png')"
            :height="160"
            :width="160"
            :radius="80"
            mode="scaleToFill"
          />
          <view class="avatar-action">
            <!-- #ifdef MP -->
            <button
              class="ss-reset-button avatar-action-btn"
              open-type="chooseAvatar"
              @chooseavatar="onChooseAvatar"
            >
              {{ t('修改') }}
            </button>
            <!-- #endif -->
            <!-- #ifndef MP -->
            <button class="ss-reset-button avatar-action-btn" @tap="onChangeAvatar">{{ t('修改') }}</button>
            <!-- #endif -->
          </view>
        </view>
      </view>

      <view class="bg-white ss-p-x-30">
        <!-- 昵称 + 性别 -->
        <uni-forms-item name="nickname" :label="t('昵称')">
          <uni-easyinput
            v-model="state.model.nickname"
            type="nickname"
            :placeholder="t('设置昵称')"
            :inputBorder="false"
            :placeholderStyle="placeholderStyle"
          />
        </uni-forms-item>
        <uni-forms-item name="sex" :label="t('性别')">
          <view class="ss-flex ss-col-center ss-h-100">
            <radio-group @change="onChangeGender" class="ss-flex ss-col-center">
              <label class="radio" v-for="item in sexRadioMap" :key="item.value">
                <view class="ss-flex ss-col-center ss-m-r-32">
                  <radio
                    :value="item.value"
                    color="var(--ui-BG-Main)"
                    style="transform: scale(0.8)"
                    :checked="parseInt(item.value) === state.model?.sex"
                  />
                  <view class="gender-name">{{ item.name }}</view>
                </view>
              </label>
            </radio-group>
          </view>
        </uni-forms-item>

        <uni-forms-item :label="t('出生日期')">
          <view v-if="state.model.birthdayRegistered">{{ t('已登记') }}</view>
          <picker v-else mode="date" start="1900-01-01" :end="today" :value="today"
            :disabled="state.savingBirthday" @change="registerBirthday">
            <view class="birthday-action">{{ t('补充生日') }} ›</view>
          </picker>
        </uni-forms-item>

        <uni-forms-item name="mobile" :label="t('手机号')" @tap="onChangeMobile">
          <uni-easyinput
            v-model="userInfo.mobile"
            :placeholder="t('请绑定手机号')"
            :inputBorder="false"
            disabled
            :styles="{ disableColor: 'var(--ui-BG)', color: 'var(--ui-TC)' }"
            :placeholderStyle="placeholderStyle"
            :clearable="false"
          >
            <template v-slot:right>
              <view class="ss-flex ss-col-center">
                <su-radio v-if="userInfo.verification?.mobile" :modelValue="true" />
                <button v-else class="ss-reset-button ss-flex ss-col-center ss-row-center">
                  <text class="_icon-forward" style="color: #bbbbbb; font-size: 26rpx"></text>
                </button>
              </view>
            </template>
          </uni-easyinput>
        </uni-forms-item>

        <uni-forms-item name="password" :label="t('登录密码')" @tap="onSetPassword">
          <uni-easyinput
            modelValue=""
            :placeholder="t('点击修改登录密码')"
            :inputBorder="false"
            :styles="{ disableColor: 'var(--ui-BG)', color: 'var(--ui-TC)' }"
            disabled
            placeholderStyle="color:#BBBBBB;font-size:28rpx;line-height:normal"
            :clearable="false"
          >
            <template v-slot:right>
              <view class="ss-flex ss-col-center">
                <su-radio
                  class="ss-flex"
                  v-if="userInfo.verification?.password"
                  :modelValue="true"
                />
                <button v-else class="ss-reset-button ss-flex ss-col-center ss-row-center">
                  <text class="_icon-forward" style="color: #bbbbbb; font-size: 26rpx" />
                </button>
              </view>
            </template>
          </uni-easyinput>
        </uni-forms-item>
      </view>

      <view class="bg-white ss-m-t-14">
        <uni-list>
          <uni-list-item
            clickable
            @tap="sheep.$router.go('/pages/user/address/list')"
            :title="t('地址管理')"
            showArrow
            :border="false"
            class="list-border"
          />
        </uni-list>
      </view>
    </uni-forms>

    <!-- 当前社交平台的绑定关系，只处理 wechat 微信场景 -->
    <view v-if="sheep.$platform.name !== 'H5'">
      <view class="title-box ss-p-l-30">{{ t('第三方账号绑定') }}</view>
      <view class="account-list ss-flex ss-row-between">
        <view v-if="'WechatOfficialAccount' === sheep.$platform.name" class="ss-flex ss-col-center">
          <image
            class="list-img"
            :src="sheep.$url.static('/static/img/shop/platform/WechatOfficialAccount.png')"
          />
          <text class="list-name">{{ t('微信公众号') }}</text>
        </view>
        <view v-if="'WechatMiniProgram' === sheep.$platform.name" class="ss-flex ss-col-center">
          <image
            class="list-img"
            :src="sheep.$url.static('/static/img/shop/platform/WechatMiniProgram.png')"
          />
          <text class="list-name">{{ t('微信小程序') }}</text>
        </view>
        <view v-if="'App' === sheep.$platform.name" class="ss-flex ss-col-center">
          <image
            class="list-img"
            :src="sheep.$url.static('/static/img/shop/platform/wechat.png')"
          />
          <text class="list-name">{{ t('微信开放平台') }}</text>
        </view>
        <view class="ss-flex ss-col-center">
          <view class="info ss-flex ss-col-center" v-if="state.thirdInfo">
            <image class="avatar ss-m-r-20" :src="sheep.$url.cdn(state.thirdInfo.avatar)" />
            <text class="name">{{ state.thirdInfo.nickname }}</text>
          </view>
          <view class="bind-box ss-m-l-20">
            <button
              v-if="state.thirdInfo.openid"
              class="ss-reset-button relieve-btn"
              @tap="unBindThirdOauth"
            >
              {{ t('解绑') }}
            </button>
            <button v-else class="ss-reset-button bind-btn" @tap="bindThirdOauth">{{ t('绑定') }}</button>
          </view>
        </view>
      </view>
    </view>

    <su-fixed bottom placeholder bg="none">
      <view class="footer-box ss-p-20">
        <button class="ss-rest-button logout-btn ui-Shadow-Main" @tap="onSubmit">{{ t('保存') }}</button>
      </view>
    </su-fixed>
  </s-layout>
</template>

<script setup>
  import dayjs from 'dayjs';
  import { ageError, validBirthday } from '@/sheep/helper/age-policy.mjs';
  import { t } from '@/sheep/i18n';
  import { computed, reactive, onBeforeMount } from 'vue';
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
    rules: {},
    thirdInfo: {}, // 社交用户的信息
  });

  const placeholderStyle = 'color:#BBBBBB;font-size:28rpx;line-height:normal';

  const sexRadioMap = [
    { get name() { return t('不愿透露'); }, value: '0' },
    {
      get name() { return t('男'); },
      value: '1',
    },
    {
      get name() { return t('女'); },
      value: '2',
    },
  ];

  const userInfo = computed(() => sheep.$store('user').userInfo);

  // 选择性别
  function onChangeGender(e) {
    state.model.sex = e.detail.value;
  }

  // 修改手机号
  const onChangeMobile = () => {
    showAuthModal('changeMobile');
  };

  // 选择微信的头像，进行上传
  async function onChooseAvatar(e) {
    debugger;
    const tempUrl = e.detail.avatarUrl || '';
    if (!tempUrl) return;
    const files = await uploadFilesFromPath(tempUrl);
    if (files.length > 0) {
      state.model.avatar = files[0].url;
    }
  }

  // 手动选择头像，进行上传
  async function onChangeAvatar() {
    const files = await chooseAndUploadFile({ type: 'image' });
    if (files.length > 0) {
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
    uni.showModal({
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
    if (state.savingBirthday || !validBirthday(birthday, today)) return;
    uni.showModal({
      title: t('出生日期'),
      content: t('确认登记 {date}？保存后无法自行修改。', { date: birthday }),
      confirmText: t('确定'),
      cancelText: t('取消'),
      success: async ({ confirm }) => {
        if (!confirm || state.savingBirthday) return;
        state.savingBirthday = true;
        try {
          const result = await UserApi.completeAge({ birthday, sex: Number(state.model.sex || 0) });
          if (result?.code === 0 || result?.code === 1004001007) state.model.birthdayRegistered = true;
          if (result?.code !== 0) sheep.$helper.toast(t(ageError(result?.code) || '操作失败，请稍后再试'));
        } catch {
          sheep.$helper.toast(t('操作失败，请稍后再试'));
        } finally {
          state.savingBirthday = false;
        }
      },
    });
  }

  // 保存信息
  async function onSubmit() {
    const { code } = await UserApi.updateUser({
      avatar: state.model.avatar,
      nickname: state.model.nickname,
      sex: state.model.sex,
    });
    if (code === 0) {
      await getUserInfo();
    }
  }

  // 获得用户信息
  const getUserInfo = async () => {
    // 个人信息
    const profile = await sheep.$store('user').getInfo(true);
    if (!profile) return;
    state.model = clone(profile);
    state.ready = true;

    // 获得社交用户的信息
    if (sheep.$platform.name !== 'H5') {
      const result = await sheep.$platform.useProvider('wechat').getInfo();
      state.thirdInfo = result || {};
    }
  };

  onBeforeMount(() => { getUserInfo(); });
</script>

<style lang="scss" scoped>
  .birthday-action { color: var(--shop-accent-text); line-height: 44px; }
  :deep() {
    .uni-file-picker {
      border-radius: 50%;
    }

    .uni-file-picker__container {
      margin: -14rpx -12rpx;
    }

    .file-picker__progress {
      height: 0 !important;
    }

    .uni-list-item__content-title {
      font-size: 28rpx !important;
      color: var(--ui-TC, #333333) !important;
      line-height: normal !important;
    }

    .uni-icons {
      font-size: 40rpx !important;
    }

    .is-disabled {
      color: var(--ui-TC, #303030);
    }
  }

  :deep(.disabled) {
    opacity: 1;
  }

  .gender-name {
    font-size: 28rpx;
    font-weight: 500;
    line-height: normal;
    color: var(--ui-TC, #303030);
  }

  .title-box {
    font-size: 28rpx;
    font-weight: 500;
    color: var(--ui-TC-1, #525252);
    line-height: 100rpx;
  }

  .logout-btn {
    width: 710rpx;
    height: 80rpx;
    background: linear-gradient(90deg, var(--ui-BG-Main), var(--ui-BG-Main-gradient));
    border-radius: 40rpx;
    font-size: 30rpx;
    font-weight: 500;
    color: var(--ui-BG-Main-TC, $white);
  }

  .radio-dark {
    filter: grayscale(100%);
    filter: gray;
    opacity: 0.4;
  }

  .content-img {
    border-radius: 50%;
  }
  .header-box-content {
    position: relative;
    width: 160rpx;
    height: 160rpx;
    overflow: hidden;
    border-radius: 50%;
  }
  .avatar-action {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    bottom: 0;
    z-index: 1;
    width: 160rpx;
    height: 46rpx;
    background: rgba(#000000, 0.3);

    .avatar-action-btn {
      width: 160rpx;
      height: 46rpx;
      font-weight: 500;
      font-size: 24rpx;
      color: #ffffff;
    }
  }

  // 绑定项
  .account-list {
    background-color: var(--ui-BG, #fff);
    height: 100rpx;
    padding: 0 20rpx;

    .list-img {
      width: 40rpx;
      height: 40rpx;
      margin-right: 10rpx;
    }

    .list-name {
      font-size: 28rpx;
      color: var(--ui-TC, #303030);
    }

    .info {
      .avatar {
        width: 38rpx;
        height: 38rpx;
        border-radius: 50%;
        overflow: hidden;
      }

      .name {
        font-size: 28rpx;
        font-weight: 400;
        color: var(--ui-TC-2, #777777);
      }
    }

    .bind-box {
      width: 100rpx;
      height: 50rpx;
      line-height: normal;
      display: flex;
      justify-content: center;
      align-items: center;
      font-size: 24rpx;

      .bind-btn {
        width: 100%;
        height: 100%;
        border-radius: 25rpx;
        background: var(--ui-BG-2, #f4f4f4);
        color: var(--ui-TC-2, #777777);
      }
      .relieve-btn {
        width: 100%;
        height: 100%;
        border-radius: 25rpx;
        background: var(--ui-BG-Main-opacity-1);
        color: var(--ui-BG-Main);
      }
    }
  }

  .list-border {
    font-size: 28rpx;
    font-weight: 400;
    color: var(--ui-TC, #303030);
    border-bottom: 2rpx solid var(--ui-Border, #eeeeee);
  }

  image {
    width: 100%;
    height: 100%;
  }
</style>

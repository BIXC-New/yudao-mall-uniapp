<template>
  <view class="captcha" :class="{ 'captcha--compact': compact }">
    <view class="captcha__head">
      <text>{{ t('安全验证') }}</text>
      <button class="ss-reset-button captcha__reload" :disabled="busy || loading" @tap="reload">{{
        t('换一张')
      }}</button>
    </view>

    <template v-if="challenge">
      <view class="captcha__puzzle">
        <image
          class="captcha__background"
          :src="imageSrc(challenge.originalImageBase64)"
          mode="scaleToFill"
          :aria-label="t('验证码拼图背景')"
        />
        <image
          class="captcha__piece"
          :src="imageSrc(challenge.jigsawImageBase64)"
          mode="scaleToFill"
          :style="{
            left: (point / SLIDER_WIDTH) * 100 + '%',
            width: (SLIDER_PIECE_WIDTH / SLIDER_WIDTH) * 100 + '%',
          }"
        />
      </view>
      <text class="captcha__hint">{{ t('拖动滑块对齐拼图，然后登录') }}</text>
      <slider
        class="captcha__slider"
        :value="point"
        :max="SLIDER_MAX"
        :disabled="busy"
        :aria-label="t('拖动滑块对齐拼图，然后登录')"
        :block-size="24"
        :activeColor="sliderColors.active"
        :backgroundColor="sliderColors.track"
        :block-color="sliderColors.active"
        @changing="move"
        @change="move"
      />
    </template>
    <text
      v-if="loading || notice"
      class="captcha__hint"
      :class="{ captcha__error: !loading && notice }"
      aria-live="polite"
      >{{ t(loading ? '加载中' : notice) }}</text
    >
  </view>
</template>

<script setup>
  import { computed, ref, shallowRef, onMounted, onBeforeUnmount } from 'vue';
  import { t } from '@/sheep/i18n';
  import store from '@/sheep/store';
  import { getThemeStyles } from '@/sheep/theme';
  import { loadLoginCaptcha, checkLoginCaptcha } from '@/sheep/api/member/login-captcha';
  import {
    SLIDER_WIDTH,
    SLIDER_PIECE_WIDTH,
    SLIDER_MAX,
    ticketFromCaptcha,
  } from '@/sheep/api/member/login-captcha-contract.mjs';
  import { encodeLoginCaptchaPoint } from '@/sheep/api/member/login-captcha-point';

  defineProps({ busy: Boolean, compact: Boolean });
  const challenge = shallowRef(null);
  const point = ref(0);
  const moved = ref(false);
  const loading = ref(false);
  const notice = ref('');
  let closed = false;

  // 原生滑块属性需要实际色值，不能直接使用继承的 CSS 变量。
  const sys = store('sys');
  const app = store('app');
  const sliderColors = computed(() => {
    const theme = getThemeStyles(
      sys.theme,
      app.template.basic?.tabbar?.themeConfig,
      app.template.home?.page?.backgroundColor,
    );
    return { active: theme['--shop-accent-text'], track: theme['--ui-Input-Border'] };
  });

  // AJ sends a JPEG background and a PNG piece; Safari must get the matching MIME type.
  const imageSrc = (base64) => {
    const mime = base64.startsWith('/9j/') ? 'image/jpeg' : 'image/png';
    return 'data:' + mime + ';base64,' + base64;
  };

  function move(event) {
    const value = event.detail.value;
    if (Number.isInteger(value) && value >= 0 && value <= SLIDER_MAX) {
      point.value = value;
      moved.value = true;
      notice.value = '';
    }
  }

  async function reload(message = '') {
    if (loading.value || closed) {
      return;
    }
    notice.value = typeof message === 'string' ? message : '';
    loading.value = true;
    challenge.value = null;
    point.value = 0;
    moved.value = false;
    try {
      const result = await loadLoginCaptcha();
      if (closed) {
        return;
      }
      const puzzle = result?.repData;
      if (
        result?.repCode !== '0000' ||
        !puzzle ||
        !['token', 'originalImageBase64', 'jigsawImageBase64'].every(
          (k) => typeof puzzle[k] === 'string' && puzzle[k],
        )
      ) {
        notice.value = '验证码加载失败，请换一张';
        return;
      }
      challenge.value = puzzle;
    } catch {
      if (!closed) {
        notice.value = '验证码加载失败，请换一张';
      }
    } finally {
      if (!closed) {
        loading.value = false;
      }
    }
  }

  async function verify() {
    if (!challenge.value || !moved.value || loading.value || closed) {
      notice.value = '请先完成安全验证';
      return '';
    }
    const { token, secretKey } = challenge.value;
    const position = point.value;
    challenge.value = null; // This local challenge cannot be submitted twice.
    try {
      const encoded = encodeLoginCaptchaPoint(position, secretKey);
      if (encoded) {
        const ticket = ticketFromCaptcha(await checkLoginCaptcha(token, encoded));
        if (!closed && ticket) {
          return ticket;
        }
      }
    } catch {
      // 只展示当前语言的状态，不记录挑战数据、坐标或票据。
    }
    await reload('验证码未通过，请重试');
    return '';
  }

  onMounted(() => reload());
  onBeforeUnmount(() => {
    closed = true;
    challenge.value = null;
  });
  defineExpose({ verify, reload });
</script>

<style lang="scss" scoped>
  .captcha {
    margin: 0 0 12px;
    min-width: 0;
  }
  .captcha__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-size: 14px;
    color: var(--ui-TC);
  }
  .captcha__reload {
    min-height: 36px;
    padding: 0 8px;
    white-space: normal;
    color: var(--shop-accent-text, var(--ui-TC));
  }
  .captcha__reload:focus-visible {
    outline: 2px solid var(--shop-accent-text, var(--ui-TC));
    outline-offset: -2px;
    border-radius: 6px;
  }
  .captcha__puzzle {
    position: relative;
    overflow: hidden;
    width: 100%;
    height: 136px;
    box-sizing: border-box;
    border: 1px solid var(--ui-Input-Border, var(--ui-Border));
    border-radius: 8px;
    background: var(--ui-Input-BG, var(--ui-BG));
  }
  .captcha__background,
  .captcha__piece {
    height: 100%;
  }
  .captcha__background {
    display: block;
    width: 100%;
  }
  .captcha__piece {
    position: absolute;
    top: 0;
    pointer-events: none;
  }
  .captcha__hint {
    display: block;
    margin-top: 6px;
    font-size: 13px;
    color: var(--ui-TC-2);
  }
  .captcha__error {
    color: var(--ui-Error);
  }
  .captcha--compact {
    width: 100%;
    max-width: 256px;
    margin: 0 auto;
    .captcha__puzzle {
      height: 0;
      padding-top: 50%;
      border: 0;
      outline: 1px solid var(--ui-Input-Border, var(--ui-Border));
      outline-offset: -1px;
    }
    .captcha__background,
    .captcha__piece {
      position: absolute;
      top: 0;
    }
    .captcha__background {
      left: 0;
    }
    .captcha__slider {
      width: 100%;
      margin: 0;
      min-height: 44px;
    }
    .captcha__hint {
      line-height: 1.5;
    }
  }
</style>

<template>
  <view class="send-wrap ss-flex">
    <view class="left ss-flex ss-flex-1" :class="{ 'is-focused': focused }">
      <input
        v-model="message"
        class="chat-input"
        :maxlength="500"
        :placeholder="t('请输入你要咨询的问题')"
        :aria-label="t('请输入你要咨询的问题')"
        placeholder-class="chat-placeholder"
        confirm-type="send"
        @focus="focused = true"
        @blur="focused = false"
        @confirm="sendMessage"
      />
    </view>
    <text class="sicon-basic bq" @tap.stop="onTools('emoji')"></text>
    <text
      v-if="!message"
      class="sicon-edit"
      :class="{ 'is-active': toolsMode === 'tools' }"
      @tap.stop="onTools('tools')"
    />
    <button
      v-if="message"
      class="ss-reset-button send-btn"
      @tap="sendMessage"
      :disabled="isDisabled || sending"
      :class="{ disabled: isDisabled || sending }"
    >
      <text v-if="sending">{{ t('发送中') }}</text>
      <text v-else>{{ t('发送') }}</text>
    </button>
  </view>
</template>

<script setup>
  import { t } from '@/sheep/i18n';
  import { computed, ref } from 'vue';
  /**
   * 消息发送组件
   */
  const props = defineProps({
    // 消息
    modelValue: {
      type: String,
      default: '',
    },
    sending: { type: Boolean, default: false },
    // 工具模式
    toolsMode: {
      type: String,
      default: '',
    },
  });
  const emits = defineEmits(['update:modelValue', 'onTools', 'sendMessage']);
  const focused = ref(false);
  const isDisabled = computed(() => !props.modelValue.trim());
  const message = computed({
    get() {
      return props.modelValue;
    },
    set(newValue) {
      emits('update:modelValue', newValue);
    },
  });

  // 打开工具菜单
  function onTools(mode) {
    emits('onTools', mode);
  }

  // 发送消息
  function sendMessage() {
    if (!isDisabled.value && !props.sending) {
      emits('sendMessage');
    }
  }
</script>

<style scoped lang="scss">
  .send-wrap {
    padding: 18rpx 20rpx;
    background: var(--ui-BG, #fff);
    border-top: 1px solid var(--ui-Line, #ddd);

    .left {
      min-width: 0;
      height: 64rpx;
      border-radius: 32rpx;
      background: var(--ui-BG-1);
      box-shadow: inset 0 0 0 1px var(--ui-Line);

      &.is-focused,
      &:focus-within {
        box-shadow: inset 0 0 0 1px var(--shop-accent-text, var(--ui-BG-Main));
      }
    }

    .chat-input {
      flex: 1;
      min-width: 0;
      height: 100%;
      box-sizing: border-box;
      padding: 0 22rpx;
      font: inherit;
      color: var(--ui-TC);
      background: transparent;
      border: 0;
      outline: 0;
      box-shadow: none;

      /* H5 的键盘焦点统一绘制在外层，不再给原生 input 绘制第二圈。 */
      :deep(input) {
        border: 0;
        outline: 0;
        box-shadow: none;
        background: transparent;
      }
    }

    :deep(.chat-placeholder) {
      color: var(--ui-TC-2);
    }

    .bq,
    .sicon-edit {
      color: var(--shop-accent-text, var(--ui-BG-Main));
    }

    .bq {
      font-size: 50rpx;
      margin-left: 10rpx;
    }

    .sicon-edit {
      font-size: 50rpx;
      margin-left: 10rpx;
      transform: rotate(0deg);
      transition: all linear 0.2s;

      &.is-active {
        transform: rotate(45deg);
      }
    }

    .send-btn {
      min-width: 100rpx;
      flex-shrink: 0;
      padding: 0 16rpx;
      height: 60rpx;
      line-height: 60rpx;
      border-radius: 30rpx;
      background: var(--ui-BG-Main);
      font-size: 26rpx;
      color: var(--shop-action-text, var(--ui-BG-Main-TC, #fff));
      margin-left: 11rpx;
    }
  }
</style>

<template>
  <s-layout
    class="chat-wrap"
    :title="!isReconnecting ? t('连接客服成功') : t('会话重连中')"
    navbar="inner"
  >
    <!--  覆盖头部导航栏背景颜色  -->
    <view class="page-bg" :style="{ height: sys_navBar + 'px' }"></view>
    <!--  聊天区域  -->
    <MessageList ref="messageListRef" :has-draft="!!chat.card">
      <template #bottom>
        <context-card
          v-if="chat.card"
          :card="chat.card"
          :sending="chat.sendingCard"
          @send="sendDraft"
        />
        <message-input
          v-model="chat.msg"
          @on-tools="onTools"
          @send-message="onSendMessage"
          :tools-mode="chat.toolsMode"
          :sending="chat.sendingText"
        ></message-input>
      </template>
    </MessageList>
    <!--  聊天工具  -->
    <tools-popup
      :show-tools="chat.showTools"
      :tools-mode="chat.toolsMode"
      @close="handleToolsClose"
      @on-emoji="onEmoji"
      @image-select="onSelect"
      @on-show-select="onShowSelect"
    >
      <message-input
        v-model="chat.msg"
        @on-tools="onTools"
        @send-message="onSendMessage"
        :tools-mode="chat.toolsMode"
        :sending="chat.sendingText"
      ></message-input>
    </tools-popup>
    <!--  商品订单选择  -->
    <SelectPopup
      :mode="chat.selectMode"
      :show="chat.showSelect"
      @select="onSelect"
      @close="chat.showSelect = false"
    />
  </s-layout>
</template>

<script setup>
  import { t } from '@/sheep/i18n';
  import MessageList from '@/pages/chat/components/messageList.vue';
  import { reactive, ref, toRefs, watch } from 'vue';
  import { onLoad, onShow, onUnload } from '@dcloudio/uni-app';
  import ContextCard from './components/contextCard.vue';
  import { cardFromRoute, cardReference, createCardComposer } from './util/card-context.mjs';
  import { privateSession } from '@/sheep/helper/private-session.mjs';
  import SpuApi from '@/sheep/api/product/spu';
  import OrderApi from '@/sheep/api/trade/order';
  import sheep from '@/sheep';
  import ToolsPopup from '@/pages/chat/components/toolsPopup.vue';
  import MessageInput from '@/pages/chat/components/messageInput.vue';
  import SelectPopup from '@/pages/chat/components/select-popup.vue';
  import {
    KeFuMessageContentTypeEnum,
    WebSocketMessageTypeConstants,
  } from '@/pages/chat/util/constants';
  import FileApi from '@/sheep/api/infra/file';
  import KeFuApi from '@/sheep/api/promotion/kefu';
  import { useWebSocket } from './util/useWebSocket';
  import { jsonParse } from '@/sheep/helper/utils';

  const sys_navBar = sheep.$platform.navbar;

  const chat = reactive({
    msg: '',
    card: null,
    sendingCard: false,
    sendingText: false,
    scrollInto: '',
    showTools: false,
    toolsMode: '',
    showSelect: false,
    selectMode: '',
  });

  const messageListRef = ref();
  const session = privateSession();
  const stamp = session.epoch();
  const tenant = session.tenant();
  const valid = () => !!session.token() && session.tenant() === tenant && session.valid(stamp);
  const composer = createCardComposer(chat, {
    valid,
    types: KeFuMessageContentTypeEnum,
    fetch: (ref) =>
      ref.kind === 'goods'
        ? SpuApi.getSpuListByIds([ref.id])
        : OrderApi.getOrderDetail(ref.id, false, true),
    send: KeFuApi.sendKefuMessage,
  });

  onLoad((query) => composer.load(cardFromRoute(query)));
  onShow(() => {
    if (!valid()) {
      composer.clear();
    }
  });
  watch(
    () => sheep.$store('user').isLogin,
    (loggedIn) => {
      if (!loggedIn) {
        composer.clear();
      }
    },
  );
  onUnload(composer.clear);

  async function sendDraft() {
    if (!chat.card || !(await composer.submit(chat.card))) {
      return;
    }
    await messageListRef.value?.refreshMessageList();
  }

  // 发送消息
  async function onSendMessage() {
    const text = chat.msg;
    if (!text.trim() || chat.sendingText || !valid()) {
      return;
    }
    chat.sendingText = true;
    try {
      const result = await KeFuApi.sendKefuMessage({
        contentType: KeFuMessageContentTypeEnum.TEXT,
        content: JSON.stringify({ text }),
      });
      if (result?.code === 0 && chat.msg === text) {
        chat.msg = '';
        handleToolsClose();
      }
    } finally {
      chat.sendingText = false;
    }
  }

  //======================= 聊天工具相关 start =======================

  function handleToolsClose() {
    chat.showTools = false;
    chat.toolsMode = '';
  }

  function onEmoji(item) {
    chat.msg += item.name;
  }

  // 点击工具栏开关
  function onTools(mode) {
    if (isReconnecting.value) {
      sheep.$helper.toast(t('您已掉线！请返回重试'));
      return;
    }

    // 第二次点击关闭
    if (chat.showTools && chat.toolsMode === mode) {
      handleToolsClose();
      return;
    }
    // 切换工具栏
    if (chat.showTools && chat.toolsMode !== mode) {
      chat.showTools = false;
      chat.toolsMode = '';
    }
    // 延迟打开等一下过度效果
    setTimeout(() => {
      chat.toolsMode = mode;
      chat.showTools = true;
    }, 200);
  }

  function onShowSelect(mode) {
    chat.showTools = false;
    chat.showSelect = true;
    chat.selectMode = mode;
  }

  async function onSelect({ type, data }) {
    if (type === 'goods' || type === 'order') {
      // 浏览记录的 id 不是商品 id；手动选择与快捷卡片共用同一条发送路径。
      const ref = cardReference(type, type === 'goods' ? data?.spuId : data?.id);
      if (!(await composer.submit(ref))) {
        return;
      }
    } else if (type === 'image') {
      const res = await FileApi.uploadFile(data.tempFiles[0].path);
      if (!res?.data || !valid()) {
        return;
      }
      const result = await KeFuApi.sendKefuMessage({
        contentType: KeFuMessageContentTypeEnum.IMAGE,
        content: JSON.stringify({ picUrl: res.data }),
      });
      if (result?.code !== 0) {
        return;
      }
    } else {
      return;
    }
    chat.showTools = false;
    chat.showSelect = false;
    chat.selectMode = '';
    await messageListRef.value?.refreshMessageList();
  }

  //======================= 聊天工具相关 end =======================
  const { options } = useWebSocket({
    // 连接成功
    onConnected: async () => {},
    // 收到消息
    onMessage: async (data) => {
      const type = data.type;
      if (!type) {
        console.error('未知的消息类型：' + data);
        return;
      }
      // 2.2 消息类型：KEFU_MESSAGE_TYPE
      if (type === WebSocketMessageTypeConstants.KEFU_MESSAGE_TYPE) {
        // 刷新消息列表
        await messageListRef.value?.refreshMessageList(jsonParse(data.content));
        return;
      }
      // 2.3 消息类型：KEFU_MESSAGE_ADMIN_READ
      if (type === WebSocketMessageTypeConstants.KEFU_MESSAGE_ADMIN_READ) {
        console.log('管理员已读消息');
        // 更新消息已读状态
        sheep.$helper.toast(t('客服已读您的消息'));
      }
    },
  });
  const isReconnecting = toRefs(options).isReconnecting; // 重连状态
</script>

<style scoped lang="scss">
  .chat-wrap {
    .page-bg {
      width: 100%;
      position: absolute;
      top: 0;
      left: 0;
      background-color: var(--ui-BG, #fff);
      z-index: 1;
    }
  }
</style>

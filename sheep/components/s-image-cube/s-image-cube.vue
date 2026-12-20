<!-- 装修图文组件：广告魔方 -->
<template>
  <view v-if="visible" class="ss-cube-wrap">
    <view class="cube-spacer" :style="layout.spacer" aria-hidden="true" />
    <view class="cube-grid" :style="layout.grid">
      <view
        v-for="(item, index) in tiles"
        :key="item.key"
        class="cube-img-wrap"
        :class="{ 'cube-img-wrap--link': item.clickable }"
        :style="[item.position, layout.radius]"
        :role="item.clickable ? 'link' : 'img'"
        :tabindex="item.clickable ? 0 : undefined"
        :aria-label="item.alt || (item.clickable ? t('查看详情') : t('图片')) + ' ' + (index + 1)"
        @tap="openTile(item)"
        @keydown.enter.prevent="openTile(item)"
      >
        <image
          v-if="item.src && brokenImages[item.key] !== item.src"
          class="cube-img"
          :src="item.src"
          mode="aspectFill"
          aria-hidden="true"
          @error="brokenImages[item.key] = item.src"
        />
        <uni-icons v-else type="image" :size="20" color="var(--ui-TC-3)" aria-hidden="true" />
      </view>
    </view>
  </view>
</template>

<script setup>
  import { computed, inject, reactive, watchEffect } from 'vue';
  import sheep from '@/sheep';
  import { t } from '@/sheep/i18n';
  import { magicCubeLayout } from '@/sheep/helper/magic-cube.mjs';
  import { isHttpsDestination } from '@/sheep/helper/safe-navigation.mjs';

  const props = defineProps({ data: { type: Object, default: () => ({}) } });
  const layout = computed(() => magicCubeLayout(props.data));
  const brokenImages = reactive({});
  const tiles = computed(() =>
    layout.value.items.map((item) => ({
      ...item,
      src: sheep.$url.cdn(item.imgUrl),
      clickable:
        item.url.startsWith('/pages/') ||
        item.url === 'action:showShareModal' ||
        isHttpsDestination(item.url),
    })),
  );
  const visible = computed(() => tiles.value.some((item) => item.src));
  const setDiyBlockVisible = inject('setDiyBlockVisible', null);
  watchEffect(() => setDiyBlockVisible?.(visible.value));

  function openTile(item) {
    if (item.clickable) {
      sheep.$router.go(item.url);
    }
  }
</script>

<style lang="scss" scoped>
  .ss-cube-wrap {
    position: relative;
    width: 100%;
  }

  .cube-spacer {
    width: 100%;
  }

  .cube-grid {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    left: 0;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  .cube-img-wrap {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    background: var(--ui-BG-2);
  }

  .cube-img-wrap--link {
    cursor: pointer;
  }

  .cube-img-wrap--link:focus-visible {
    outline: 3px solid var(--shop-accent-text);
    outline-offset: -3px;
  }

  .cube-img {
    display: block;
    width: 100%;
    height: 100%;
  }
</style>

<template>
  <view class="u-page__item" v-if="tabbar?.items?.length > 0">
    <su-tabbar
      :value="path"
      :fixed="true"
      :placeholder="true"
      :safeAreaInsetBottom="true"
      :inactiveColor="followTheme ? 'var(--ui-TC-2)' : tabbar.style.color"
      :activeColor="followTheme ? 'var(--shop-accent-text)' : tabbar.style.activeColor"
      :midTabBar="tabbar.mode === 2"
      :customStyle="tabbarStyle"
    >
      <su-tabbar-item
        v-for="(item, index) in tabbar.items"
        :key="item.url"
        :text="decorationText(item.text, getLocale(), t)"
        :name="item.url.split('?')[0]"
        :badge="item.badge"
        :dot="item.dot"
        :badgeStyle="tabbar.badgeStyle"
        :isCenter="getTabbarCenter(index)"
        :centerImage="sheep.$url.cdn(item.iconUrl)"
        @click="sheep.$router.go(item.url)"
      >
        <template v-slot:active-icon>
          <uni-icons
            v-if="followTheme && tabIcon(item.activeIconUrl || item.iconUrl)"
            :type="tabIcon(item.activeIconUrl || item.iconUrl)"
            size="24"
            color="var(--shop-accent-text)"
          />
          <image
            v-else
            class="u-page__item__slot-icon"
            :src="sheep.$url.cdn(item.activeIconUrl)"
          ></image>
        </template>
        <template v-slot:inactive-icon>
          <uni-icons
            v-if="followTheme && tabIcon(item.iconUrl)"
            :type="tabIcon(item.iconUrl)"
            size="24"
            color="var(--ui-TC-2)"
          />
          <image v-else class="u-page__item__slot-icon" :src="sheep.$url.cdn(item.iconUrl)"></image>
        </template>
      </su-tabbar-item>
    </su-tabbar>
  </view>
</template>

<script setup>
  import { computed, unref } from 'vue';
  import { decorationText } from '@/sheep/i18n/decoration';
  import { getLocale, t } from '@/sheep/i18n';
  import sheep from '@/sheep';
  import { getThemeIcon } from '@/sheep/theme';
  import SuTabbar from '@/sheep/ui/su-tabbar/su-tabbar.vue';

  // The no-template fallback uses local uni-icons names, not CDN image paths.
  const tabIcon = (url) => ['home', 'list', 'cart', 'person'].includes(url) ? url : getThemeIcon(url);
  const tabbar = computed(() => {
    const configured = sheep.$store('app').localizedTemplate.basic?.tabbar;
    if (configured?.items?.length) return configured;
    return {
      style: { bgType: 'color', bgColor: '#ffffff', color: '#50555c', activeColor: '#c63b00' },
      items: [
        { url: '/pages/index/index', iconUrl: 'home', text: t('首页') },
        { url: '/pages/index/category', iconUrl: 'list', text: t('分类') },
        { url: '/pages/index/cart', iconUrl: 'cart', text: t('购物车') },
        { url: '/pages/index/user', iconUrl: 'person', text: t('我的') },
      ],
    };
  });

  const followTheme = computed(() => tabbar.value?.themeConfig?.followTheme !== false);
  const tabbarStyle = computed(() => {
    if (followTheme.value) return { background: 'var(--ui-BG)' };
    const backgroundStyle = tabbar.value.style;
    if (backgroundStyle.bgType === 'color') {
      return { background: backgroundStyle.bgColor };
    }
    if (backgroundStyle.bgType === 'img')
      return {
        background: `url(${sheep.$url.cdn(
          backgroundStyle.bgImg,
        )}) no-repeat top center / 100% auto`,
      };
  });

  const getTabbarCenter = (index) => {
    if (unref(tabbar).mode !== 2) return false;
    return unref(tabbar).items.length % 2 > 0
      ? Math.ceil(unref(tabbar).items.length / 2) === index + 1
      : false;
  };

  const props = defineProps({
    path: String,
    default: '',
  });
</script>

<style lang="scss">
  .u-page {
    padding: 0;

    &__item {
      &__title {
        color: var(--textSize);
        background-color: var(--ui-BG, #fff);
        padding: 15px;
        font-size: 15px;

        &__slot-title {
          color: var(--textSize);
          font-size: 14px;
        }
      }

      &__slot-icon {
        width: 25px;
        height: 25px;
      }
    }
  }
</style>

import { nextTick, onBeforeUnmount, reactive, watch } from 'vue';
import sheep from '@/sheep';

// 四种商品页共用页面级原生锚点，不从上一张卡片的高度推算下一段。
export function useProductSections(productId) {
  const sections = reactive({ active: 'goods', opacity: 0, reviewsVisible: false });
  const header = sheep.$platform.navbar;
  let scroll = 0;
  let timer;
  let sequence = 0;
  let pinned;
  let closed = false;

  function measure(target) {
    if (closed || !productId()) {
      return;
    }
    const current = ++sequence;
    const query = uni.createSelectorQuery();
    query.select('#goods-detail').boundingClientRect();
    query.select('#goods-reviews').boundingClientRect();
    query.selectViewport().fields({ size: true, scrollOffset: true });
    query.exec(([details, reviews, viewport]) => {
      if (closed || current !== sequence || !details || !reviews || !viewport) {
        return;
      }
      const top = viewport.scrollTop ?? scroll;
      const height = viewport.height || uni.getWindowInfo().windowHeight;
      const max = viewport.scrollHeight > 0 ? Math.max(0, viewport.scrollHeight - height) : null;
      if (target === 'comment' || (reviews.top < height && reviews.bottom >= 0)) {
        sections.reviewsVisible = true;
      }
      if (target) {
        let offset = 0;
        if (target !== 'goods') {
          const section = target === 'detail' ? details : reviews;
          offset = Math.max(0, Math.ceil(top + section.top - header));
        }
        // 末尾短评价不能滚到顶时，保留实际点击的标签，直到用户离开此位置。
        pinned = { id: target, top: max === null ? offset : Math.min(offset, max) };
        sections.active = target;
        uni.pageScrollTo({ scrollTop: offset, duration: 0 });
        return;
      }
      if (pinned && Math.abs(top - pinned.top) <= 2) {
        sections.active = pinned.id;
        return;
      }
      pinned = undefined;
      const atEnd = top > 1 && (max === null ? reviews.bottom <= height : top >= max - 2);
      if (reviews.top <= header + 1 || (atEnd && reviews.top < height)) {
        sections.active = 'comment';
      } else {
        sections.active = details.top <= header + 1 ? 'detail' : 'goods';
      }
    });
  }

  function refreshSections() {
    if (closed || timer !== undefined) {
      return;
    }
    timer = setTimeout(() => {
      timer = undefined;
      measure();
    }, 48);
  }

  function syncScroll(event) {
    scroll = event.scrollTop;
    sections.opacity = Math.min(1, Math.max(0, scroll / (header || 1)));
    refreshSections();
  }

  function goToSection(target) {
    clearTimeout(timer);
    timer = undefined;
    measure(target);
  }

  watch(
    productId,
    () => {
      sequence++;
      pinned = undefined;
      sections.active = 'goods';
      sections.reviewsVisible = false;
      nextTick(refreshSections);
    },
    { immediate: true, flush: 'post' },
  );
  onBeforeUnmount(() => {
    closed = true;
    clearTimeout(timer);
  });
  return { sections, goToSection, refreshSections, syncScroll };
}

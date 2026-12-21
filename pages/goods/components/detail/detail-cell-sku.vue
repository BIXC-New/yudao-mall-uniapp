<template>
  <!-- SKU 选择的提示框 -->
  <detail-cell :label="t('选择')" :value="value" />
</template>

<script setup>
  import { t } from '@/sheep/i18n';
  import { computed } from 'vue';
  import detailCell from './detail-cell.vue';

  const props = defineProps({
    modelValue: {
      type: Array,
      default() {
        return [];
      },
    },
    sku: {
      type: Object,
    },
  });
  const value = computed(() => {
    if (!props.sku?.id) {
      return t('请选择商品规格');
    }
    let str = '';
    props.sku.properties.forEach((property) => {
      str += property.propertyName + ':' + property.valueName + ' ';
    });
    return str;
  });
</script>

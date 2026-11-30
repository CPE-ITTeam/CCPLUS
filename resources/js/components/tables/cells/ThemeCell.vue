<!-- resources/js/components/tables/cells/ThemeCell.vue -->
<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { CONSORTIUM_THEMES } from '@/plugins/vuetify.js';

const props = defineProps({
  value: { type: [String, Object], default: '' },
  label: { type: String, default: '' },
});

const { t } = useI18n();

const themeId = computed(() => {
  const raw =
    typeof props.value === 'object' && props.value !== null
      ? (props.value.id ?? props.value.value ?? props.value.name)
      : props.value;
  return String(raw || 'light').trim();
});

const primaryColor = computed(
  () => CONSORTIUM_THEMES.find((item) => item.id === themeId.value)?.primary || '#0066a1'
);

const themeLabel = computed(() => {
  if (props.label) return props.label;
  const key = `account.theme_${themeId.value}`;
  const translated = t(key);
  return translated === key
    ? themeId.value.charAt(0).toUpperCase() + themeId.value.slice(1)
    : translated;
});
</script>

<template>
  <span
    v-if="value || label"
    class="d-inline-flex align-center px-3 py-1 rounded-md text-body-small font-weight-medium text-no-wrap"
    :style="{
      backgroundColor: primaryColor,
      color: '#ffffff',
    }"
  >
    {{ themeLabel }}
  </span>
</template>

<!-- components/tables/cells/HarvestResultCell.vue -->
<template>
  <span
    v-if="errorObj"
    class="d-inline-flex align-center justify-center ga-1"
    :class="`text-${errorObj.color || 'error'}`"
  >
    {{ errorObj.id }}
    <v-btn
      icon="mdi-dots-vertical"
      :color="errorObj.color || 'error'"
      :title="$t('tables.view_error_details')"
      :aria-label="$t('tables.view_error_details')"
      @click="$emit('viewDetails', errorObj)"
    />
  </span>

  <v-icon
    v-else-if="item.status === 'Success' || item.result === 'Success'"
    color="success"
    size="small"
    :title="item.d_status || 'Success'"
  >
    mdi-check-circle
  </v-icon>

  <v-icon
    v-else-if="item.result === 'No Harvests'"
    color="medium-emphasis"
    size="small"
    :title="item.result"
  >
    mdi-minus-circle-outline
  </v-icon>

  <span
    v-else-if="item.result"
    :class="Number(item.result) > 0 ? 'text-error font-weight-medium' : ''"
  >
    {{ item.result }}
  </span>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  item: { type: Object, required: true },
});

defineEmits(['viewDetails']);

const errorObj = computed(() => {
  if (props.item?.result && typeof props.item.result === 'object' && Number(props.item.result.id) > 0) {
    return props.item.result;
  }
  if (props.item?.error && typeof props.item.error === 'object' && Number(props.item.error.id) > 0) {
    return props.item.error;
  }
  return null;
});
</script>

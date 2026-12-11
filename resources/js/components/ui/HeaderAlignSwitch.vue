<!-- resources/js/components/ui/HeaderAlignSwitch.vue -->

<script setup>
import { computed } from 'vue';

const props = defineProps({
  modelValue: { type: [String, Object], default: 'start' },
  disabled: { type: Boolean, default: false },
});

const emit = defineEmits(['update:modelValue']);

const isHidden = computed(() => props.modelValue === null || props.modelValue === 'null');
const activeAlign = computed(() => {
  if (isHidden.value || !props.modelValue) return 'start';
  return props.modelValue;
});

const switchState = computed(() => {
  if (activeAlign.value === 'center') {
    return {
      modelValue: false,
      indeterminate: true,
      color: 'secondary',
      label: 'Center aligned (click for Right)',
    };
  }
  if (activeAlign.value === 'end') {
    return {
      modelValue: true,
      indeterminate: false,
      color: 'success',
      label: 'Right aligned (click for Left)',
    };
  }
  return {
    modelValue: false,
    indeterminate: false,
    color: 'primary',
    label: 'Left aligned (click for Center)',
  };
});

const tooltipText = computed(() => switchState.value.label);

function cycleAlignment() {
  if (props.disabled || isHidden.value) return;
  const next =
    activeAlign.value === 'start'
      ? 'center'
      : activeAlign.value === 'center'
        ? 'end'
        : 'start';
  emit('update:modelValue', next);
}

function toggleHidden() {
  if (props.disabled) return;
  emit('update:modelValue', isHidden.value ? 'start' : null);
}
</script>

<template>
  <div class="d-inline-flex align-center ga-1">
    <v-tooltip v-if="!isHidden" :text="tooltipText" location="top">
      <template #activator="{ props: tooltipProps }">
        <v-switch
          v-bind="tooltipProps"
          :model-value="switchState.modelValue"
          :indeterminate="switchState.indeterminate"
          :color="switchState.color"
          :base-color="switchState.color"
          false-icon="mdi-format-horizontal-align-left"
          indeterminate-icon="mdi-format-horizontal-align-center"
          true-icon="mdi-format-horizontal-align-right"
          :disabled="disabled"
          @click.stop.prevent="cycleAlignment"
        />
      </template>
    </v-tooltip>

    <v-tooltip :text="isHidden ? 'Show column (Left)' : 'Hide column from table'" location="top">
      <template #activator="{ props: hideTipProps }">
        <v-btn
          v-bind="hideTipProps"
          :icon="isHidden ? 'mdi-eye-off-outline' : 'mdi-eye-outline'"
          size="x-small"
          variant="text"
          :color="isHidden ? 'medium-emphasis' : 'primary'"
          :disabled="disabled"
          @click.stop="toggleHidden"
        />
      </template>
    </v-tooltip>
  </div>
</template>

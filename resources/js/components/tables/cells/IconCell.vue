<!-- resources/js/components/tables/cells/IconCell.vue -->
<script setup>
defineProps({
  icon: { type: String, required: true },
  colorClass: { type: String, default: '' },
  label: { type: String, default: '' },
  size: { type: [Number, String], default: 20 },
  clickable: { type: Boolean, default: false },
});

defineEmits(['click']);
</script>

<template>
  <button
    v-if="clickable"
    type="button"
    class="d-inline-flex align-center justify-center border-0 bg-transparent pa-0 cursor-pointer"
    :class="colorClass"
    :aria-label="label"
    :title="label"
    @click.stop="$emit('click')"
  >
    <i
      class="mdi"
      :class="icon"
      :style="{ fontSize: `${size}px`, lineHeight: 1 }"
      aria-hidden="true"
    />
  </button>

  <span
    v-else
    class="d-inline-flex align-center justify-center"
    :class="colorClass"
    role="img"
    :aria-label="label"
    :title="label"
  >
    <i
      class="mdi"
      :class="icon"
      :style="{ fontSize: `${size}px`, lineHeight: 1 }"
      aria-hidden="true"
    />
  </span>
</template>

<!-- components/dialogs/BaseDialogLayout.vue -->
<template>
  <v-card class="d-flex flex-column" max-height="90vh">
    <!-- Fixed Header -->
    <v-card-item class="flex-shrink-0 py-3 px-6">
      <v-card-title class="text-h6 font-weight-bold">
        <slot name="title" />
      </v-card-title>

      <v-card-subtitle v-if="$slots.subtitle" class="pt-1 opacity-80">
        <slot name="subtitle" />
      </v-card-subtitle>

      <template #append>
        <div class="d-flex align-center ga-2">
          <slot name="badge">
            <v-chip v-if="idBadge !== null && idBadge !== undefined && idBadge !== ''" size="small" variant="flat"
              color="white" prepend-icon="mdi-target" class="font-weight-semibold text-primary">
              {{ idLabel }}: {{ idBadge }}
            </v-chip>
          </slot>

          <v-btn icon="mdi-close" variant="text" density="comfortable" :aria-label="$t('dialogs.close_dialog_aria')"
            @click="$emit('close')" />
        </div>
      </template>
    </v-card-item>

    <v-divider class="flex-shrink-0" />

    <!-- Scrollable Form / Content Body -->
    <v-card-text :class="['overflow-y-auto flex-grow-1 px-6 py-4', props.contentClass]">
      <slot />
    </v-card-text>

    <!-- Fixed Footer Actions (supports #actions slot OR teleported child form actions) -->
    <div v-show="$slots.actions || hasTeleportedActions" class="flex-shrink-0">
      <v-divider />
      <v-card-actions class="px-6 py-3 ga-2">
        <slot name="actions" />
        <div ref="footerTarget" class="d-flex align-center ga-2 w-100" />
      </v-card-actions>
    </div>
  </v-card>
</template>

<script setup>
import { ref, provide } from 'vue';

const props = defineProps({
  contentClass: { type: String, default: '' },
  idBadge: { type: [String, Number], default: null },
  idLabel: { type: String, default: 'ID' },
});

defineEmits(['close']);

const footerTarget = ref(null);
const hasTeleportedActions = ref(false);

provide('dialogFooterTarget', footerTarget);
provide('setHasTeleportedActions', (val) => {
  hasTeleportedActions.value = Boolean(val);
});
</script>

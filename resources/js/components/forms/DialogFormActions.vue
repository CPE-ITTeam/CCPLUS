<!-- resources/js/components/forms/DialogFormActions.vue -->
<script setup>
import { useI18n } from 'vue-i18n';

defineProps({
  target: { type: Object, default: null },
  teleported: { type: Boolean, default: false },
  saveLabel: { type: String, default: '' },
  cancelLabel: { type: String, default: '' },
});

const emit = defineEmits(['submit', 'cancel']);
const { t } = useI18n();
</script>

<template>
  <Teleport v-if="teleported && target" :to="target">
    <v-btn color="primary" variant="flat" @click="emit('submit')">
      {{ saveLabel || t('common.save') }}
    </v-btn>
    <v-btn variant="text" @click="emit('cancel')">
      {{ cancelLabel || t('common.cancel') }}
    </v-btn>
    <v-spacer />
    <slot name="left" />
  </Teleport>

  <div v-else class="d-flex flex-wrap align-center ga-2 pt-4">
    <v-btn type="submit" color="primary" variant="flat">
      {{ saveLabel || t('common.save') }}
    </v-btn>
    <v-btn variant="text" @click="emit('cancel')">
      {{ cancelLabel || t('common.cancel') }}
    </v-btn>
    <v-spacer />
    <slot name="left" />
  </div>
</template>

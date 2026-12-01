// resources/js/composables/forms/useDialogForm.js
import { ref, computed, inject, watchEffect, onBeforeUnmount } from 'vue';
import { useI18n } from 'vue-i18n';

export function useDialogForm(schema) {
  const { t } = useI18n();
  const formRef = ref(null);

  const dialogFooterTarget = inject('dialogFooterTarget', null);
  const setHasTeleportedActions = inject('setHasTeleportedActions', null);
  const isTeleportReady = ref(false);

  const isEdit = computed(() => schema?.type === 'Edit');

  const requiredRule = (v) => {
    const val = String(v ?? '').trim();
    return (val !== '' && val !== '-required-') || t('validation.field_required');
  };

  async function validateForm() {
    if (!formRef.value) return true;
    const { valid } = await formRef.value.validate();
    return Boolean(valid);
  }

  watchEffect(() => {
    const ready = Boolean(dialogFooterTarget?.value);
    isTeleportReady.value = ready;
    setHasTeleportedActions?.(ready);
  });

  onBeforeUnmount(() => {
    setHasTeleportedActions?.(false);
  });

  return {
    formRef,
    isEdit,
    requiredRule,
    validateForm,
    dialogFooterTarget,
    isTeleportReady,
  };
}

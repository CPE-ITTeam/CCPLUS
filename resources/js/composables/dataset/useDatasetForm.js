// resources/js/composables/dataset/useDatasetForm.js
import { ref } from 'vue';
import { fyMonths } from '@/components/ui/YmInput.vue';
import { setAppLocale } from '@/plugins/i18n.js';
import { buildFiscalYearOptions } from '@/composables/dataset/useDatasetSchema.js';
import {
  hydrateEditItem,
  buildNewItemDefaults,
  resolveFiscalYearNumber,
  syncRecordInPools,
} from '@/utils/datasetHelpers.js';

export function useDatasetForm({
  datasetKey,
  datasetConfig,
  allItems,
  filteredItems,
  formSchema,
  saveItem,
  loadDataset,
  updateItems,
  dtKey,
  authStore,
  ccPlusStore,
  t,
  onAddConnection,
}) {
  const formDialogOpen = ref(false);
  const formDialogType = ref('');
  const formDialogTitle = ref('Item');
  const editingItem = ref(null);

  function handleEdit(item) {
    const activeKey = datasetKey();
    const config = datasetConfig[activeKey];
    formDialogType.value = 'Edit';
    if ((activeKey === 'formConfig' || activeKey === 'tableConfig') && item?.dataset) {
      const dsName = String(item.dataset)
        .replace(/([A-Z])/g, ' $1')
        .replace(/^./, (c) => c.toUpperCase())
        .trim();
      const fieldSuffix = item?.name ? `: ${item.name}` : '';
      formDialogTitle.value = t('dialogs.edit_item', { item: `${dsName} Config${fieldSuffix}` });
    } else {
      formDialogTitle.value = t('dialogs.edit_item', { item: config.title });
    }
    editingItem.value = hydrateEditItem(
      item,
      activeKey,
      config,
      buildFiscalYearOptions(),
    );
    formDialogOpen.value = true;
  }



  function handleAddItem() {
    const activeKey = datasetKey();
    const config = datasetConfig[activeKey];
    if (activeKey == 'connections') {
      onAddConnection?.();
      return;
    }

    formDialogType.value = 'Add';
    formDialogTitle.value = t('dialogs.add_new_item', { item: config.title });

    const defaultFy =
      formSchema.value.options?.defaultFiscalYr ||
      formSchema.value.defaultFiscalYr ||
      ccPlusStore?.fiscalYr ||
      authStore?.fiscalYr ||
      1;

    editingItem.value = buildNewItemDefaults(config, formSchema.value.options, defaultFy);
    formDialogOpen.value = true;
  }

  async function handleFormSubmit(updatedValues) {
    const activeKey = datasetKey();
    ccPlusStore.clearAlerts();

    const rawPayload = JSON.parse(JSON.stringify(updatedValues));
    rawPayload.fiscalYr = resolveFiscalYearNumber(rawPayload.fiscalYr, fyMonths);

    const isEdit = formDialogType.value === 'Edit';
    const targetId = isEdit ? editingItem.value?.id : undefined;

    let formPayload = rawPayload;
    if (isEdit && (activeKey === 'formConfig' || activeKey === 'tableConfig') && editingItem.value) {
      const orig = editingItem.value;
      const changed = {
        dataset: orig.dataset,
        name: orig.name,
      };
      Object.keys(rawPayload).forEach((k) => {
        if (k === 'dataset' || k === 'name' || k === 'id' || k === '_defaultKeys') return;
        const a = rawPayload[k] ?? '';
        const b = orig[k] ?? '';
        if (JSON.stringify(a) !== JSON.stringify(b)) {
          changed[k] = rawPayload[k];
        }
      });
      formPayload = changed;
    }

    const result = await saveItem(formPayload, formDialogType.value, targetId);

    if (!result.success) {
      ccPlusStore.notifyError(result.msg);
      return;
    }

    ccPlusStore.notifySuccess(result.msg);
    formDialogOpen.value = false;

    if (isEdit) {
      const finalizedRecord = {
        ...editingItem.value,
        ...rawPayload,
        ...(result.record || {}),
      };
      syncRecordInPools(targetId, finalizedRecord, allItems, filteredItems);
      updateItems();
      if (activeKey !== 'formConfig' && activeKey !== 'tableConfig') {
        dtKey.value++;
      }

      if (activeKey === 'consortia') {
        await ccPlusStore.getConsortia?.();
        if (finalizedRecord.ccp_key === authStore.ccp_key) {
          if (finalizedRecord.theme) {
            authStore.setTheme(finalizedRecord.theme);
          }
          if (finalizedRecord.language && !authStore.user?.language) {
            setAppLocale(finalizedRecord.language);
          }
        }
      }
    } else {
      await loadDataset(activeKey);
      if (activeKey === 'consortia') {
        await ccPlusStore.getConsortia?.();
      }
      dtKey.value++;
    }
  }


  function resetFormDialog() {
    formDialogOpen.value = false;
    editingItem.value = null;
  }

  return {
    formDialogOpen,
    formDialogType,
    formDialogTitle,
    editingItem,
    handleEdit,
    handleAddItem,
    handleFormSubmit,
    resetFormDialog,
  };
}

// resources/js/composablesdataset/useDatasetMutations.js

// resources/js/composables/dataset/useDatasetMutations.js
import { syncRecordInPools } from '@/utils/datasetHelpers.js';

export function useDatasetMutations({
  datasetKey,
  allItems,
  filteredItems,
  allOptions,
  filterOptions,
  dtLoading,
  dtKey,
  toggleStatusField,
  deleteItem,
  executeBulkAction,
  openBulkReportDialog,
  updateItems,
  ccPlusStore,
  t,
}) {

async function handleToggleUpdate(id, field, value) {
    const currentItem = allItems.find((item) => item.id === id);
    if (!currentItem) return;

    const result = await toggleStatusField(id, field, value, currentItem);
    if (result.success) {
      syncRecordInPools(id, result.record, allItems, filteredItems);
      updateItems();
    } else if (result.msg) {
      ccPlusStore.notifyError(result.msg);
    }
  }


  async function handleDelete(id) {
    const result = await deleteItem(id);
    if (result.success) {
      ccPlusStore.notifySuccess(result.msg);
      if (datasetKey() === 'connections') {
        const idx = allItems.findIndex((ii) => ii.id == id);
        if (idx >= 0) {
          const row = { ...allItems[idx], can_delete: false, conso: '' };
          for (const key of ['PR', 'DR', 'TR', 'IR']) {
            const prefix = key.toLowerCase();
            row[`${prefix}_insts`] = [];
            row[`${prefix}_groups`] = [];
            if (row[key] && typeof row[key] === 'object') {
              row[key] = {
                ...row[key],
                conso: false,
                insts: [],
                groups: [],
                requested: false,
                sortval: row[key].available ? 2 : 4,
              };
            }
          }
          allItems.splice(idx, 1, row);
        }
      } else {
        const aIdx = allItems.findIndex((ii) => ii.id == id);
        if (aIdx >= 0) allItems.splice(aIdx, 1);
      }
      updateItems();
      dtKey.value++;
    } else {
      ccPlusStore.notifyError(result.msg);
    }
  }


  async function handleBulk(data) {
    dtLoading.value = true;
    ccPlusStore.clearAlerts();

    const result = await executeBulkAction(data);

    if (result && result.success) {
      if (result.delegateGroupUi) {
        const { resData, data: originalData } = result;

        if (!allOptions.groups) {
          allOptions.groups = [];
        }

        const newGroupObj = { id: resData.group.id, name: resData.group.name };

        if (originalData.action === 'Create New Group') {
          if (filterOptions.groups && Array.isArray(filterOptions.groups.items)) {
            filterOptions.groups.items.push(newGroupObj);
          }
          if (Array.isArray(allOptions.groups)) {
            allOptions.groups.push(newGroupObj);
          }
        }
        allItems
          .filter((aitm) => resData.affectedIds.includes(aitm.id))
          .forEach((itm) => {
            const groupId = Number(resData.group.id);
            const groupName = String(resData.group.name).trim();

            const currentGroups = itm.group_string
              ? String(itm.group_string)
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean)
              : [];
            if (!currentGroups.includes(groupName)) {
              currentGroups.push(groupName);
            }
            itm.group_string = currentGroups.join(', ');

            if (Array.isArray(itm.group_ids)) {
              if (!itm.group_ids.map(Number).includes(groupId)) {
                itm.group_ids.push(groupId);
              }
            } else {
              itm.group_ids = [groupId];
            }

            if (Array.isArray(itm.groups)) {
              if (!itm.groups.some((g) => Number(g?.id ?? g) === groupId)) {
                itm.groups.push({ id: groupId, name: groupName });
              }
            } else {
              itm.groups = [{ id: groupId, name: groupName }];
            }
          });

      }

      updateItems();
      dtKey.value++;
      ccPlusStore.notifySuccess(result.msg || t('messages.bulk_assign_success'));
    } else if (result && result.openBulkReport && typeof openBulkReportDialog === 'function') {
      openBulkReportDialog(result.openBulkReport.rept, result.openBulkReport.ids);
    } else if (result && !result.handledByUi) {
      ccPlusStore.notifyError(result.msg || t('messages.bulk_assign_failed'));
    }

    dtLoading.value = false;
  }

  return {
    handleToggleUpdate,
    handleDelete,
    handleBulk,
  };
}

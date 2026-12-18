// resources/js/composables/dataset/useReportToggle.js
import { ref } from "vue";
import api from "@/services/api.js";

const EMPTY_FLAGS = {
  available: true,
  conso: false,
  groups: [],
  insts: [],
  requested: false,
  sortval: 1,
};

function computeRowScope(row) {
  const reportKeys = ["PR", "DR", "TR", "IR"];
  let hasConso = false;
  let hasGroup = false;
  let hasInst = false;

  for (const key of reportKeys) {
    const rpt = row[key];
    if (!rpt || typeof rpt !== "object") continue;
    if (rpt.conso || (Array.isArray(rpt.insts) && rpt.insts.includes(1))) {
      hasConso = true;
    } else {
      if (Array.isArray(rpt.groups) && rpt.groups.length > 0) hasGroup = true;
      if (Array.isArray(rpt.insts) && rpt.insts.length > 0) hasInst = true;
    }
  }

  const scopes = [];
  if (hasConso) scopes.push("Conso");
  if (hasGroup) scopes.push("Group");
  if (hasInst) scopes.push("Inst");
  return scopes.join(", ");
}

export function useReportToggle({
  datasetKey,
  allItems,
  filteredItems,
  updateItems,
  dtKey,
  ccPlusStore,
  t,
}) {

  const reptDialog = ref(false);
  const reptItem = ref({});
  const reptDialogSubtitle = ref("Item");

  function addConnection() {
    reptItem.value = {
      type: "Add",
      id: null,
      rept: "",
      repts: [],
      flags: { ...EMPTY_FLAGS },
      connections: [...allItems],
    };
    reptDialog.value = true;
  }

  function openBulkReportDialog(rept, ids) {
    reptItem.value = {
      type: 'Bulk',
      id: null,
      ids,
      rept,
      repts: [rept],
      flags: { ...EMPTY_FLAGS },
    };
    reptDialogSubtitle.value = t('dialogs.updating_count', { count: ids.length });
    reptDialog.value = true;
  }

  async function reportToggleSubmit(data) {
    if (data.type === 'Bulk' && Array.isArray(data.ids)) {
      try {
        const response = await api.post('/api/connections/bulk', {
          action: `Connect ${data.rept}`,
          ids: data.ids,
          rept: data.rept,
          flags: data.flags,
        });
        const resData = response?.data !== undefined ? response.data : response;
        if (resData?.result) {
          const affected = resData.affectedItems || resData.data?.affectedItems || [];
          affected.forEach((updatedRow) => {
            const a_idx = allItems.findIndex((ii) => ii.id == updatedRow.id);
            if (a_idx >= 0) allItems.splice(a_idx, 1, updatedRow);
            const f_idx = filteredItems.findIndex((fi) => fi.id == updatedRow.id);
            if (f_idx >= 0) filteredItems.splice(f_idx, 1, updatedRow);
          });
          if (typeof updateItems === 'function') updateItems();
          dtKey.value++;
          ccPlusStore.notifySuccess(resData.msg);
        } else {
          ccPlusStore.notifyError(resData?.msg || t('messages.bulk_action_failed'));
        }
      } catch (error) {
        console.error('Error applying bulk report toggle', error);
        ccPlusStore.notifyError(t('messages.unexpected_server_error'));
      }
      reptDialog.value = false;
      return;
    }


    const a_idx = allItems.findIndex((ii) => ii.id == data.id);
    if (a_idx >= 0) {
      const _item = { ...allItems[a_idx] };
      const targetReports =
        Array.isArray(data.repts) && data.repts.length > 0
          ? data.repts
          : data.rept
            ? [data.rept]
            : [];

      try {
        const response = await api.post('/api/connections/access', {
          id: data.id,
          rept: data.rept,
          repts: targetReports,
          flags: data.flags,
        });
        const resData = response.data || response;
        if (resData.result) {
          for (const rptName of targetReports) {
            const prefix = rptName.toLowerCase();
            _item[rptName] = { ...resData.record };
            _item[`${prefix}_insts`] = resData.record.conso ? [1] : [...(resData.record.insts || [])];
            _item[`${prefix}_groups`] = resData.record.conso ? [] : [...(resData.record.groups || [])];
          }
          _item.conso = computeRowScope(_item);
          _item.can_delete = _item.conso !== '';
          reptItem.value.flags = { ...data.flags };
          allItems.splice(a_idx, 1, _item);
          if (typeof updateItems === 'function') {
            updateItems();
          } else {
            const f_idx = filteredItems.findIndex((fi) => fi.id == data.id);
            if (f_idx >= 0) filteredItems.splice(f_idx, 1, _item);
          }
          dtKey.value++;
        } else {
          ccPlusStore.notifyError(resData.msg);
        }

      } catch (error) {
        console.error('Error updating report toggle', error);
        ccPlusStore.notifyError(t('messages.unexpected_server_error'));
      }
    }
    reptDialog.value = false;
  }

  async function reportToggleDelete(data) {
    await reportToggleSubmit({
      ...data,
      flags: {
        ...data.flags,
        conso: false,
        insts: [],
        groups: [],
      },
    });
  }

  async function handleReportToggle(id, rept) {
    const activeKey = datasetKey();
    const _idx = allItems.findIndex((ii) => ii.id == id);
    if (_idx < 0) return;

    const theItem = { ...allItems[_idx] };

    if (activeKey == "connections") {
      reptItem.value = { type: "Edit", id, rept, flags: { ...theItem[rept] } };
      reptDialogSubtitle.value =
        typeof theItem.platform !== "undefined" ? theItem.platform : "";
      reptDialog.value = true;
      return;
    }

    if (activeKey == "credentials") {
      const currentFlag = theItem[rept];
      if (!currentFlag || !currentFlag.available || currentFlag.conso) return;

      const nextFlag = { ...currentFlag, requested: !currentFlag.requested };
      const optimisticItem = { ...theItem, [rept]: nextFlag };
      allItems.splice(_idx, 1, optimisticItem);
      const f_idx = filteredItems.findIndex((fi) => fi.id == id);
      if (f_idx >= 0) filteredItems.splice(f_idx, 1, optimisticItem);

      try {
        const response = await api.patch(`/api/credentials/${id}`, {
          id,
          report_only: true,
          [rept]: nextFlag,
        });
        const resData = response?.data !== undefined ? response.data : response;
        if (resData?.result && resData?.record) {
          const updated = { ...theItem, ...resData.record };
          allItems.splice(_idx, 1, updated);
          if (f_idx >= 0) filteredItems.splice(f_idx, 1, updated);
        } else {
          allItems.splice(_idx, 1, theItem);
          if (f_idx >= 0) filteredItems.splice(f_idx, 1, theItem);
          ccPlusStore.notifyError(
            resData?.msg || t("messages.server_rejected"),
          );
        }
      } catch (error) {
        allItems.splice(_idx, 1, theItem);
        if (f_idx >= 0) filteredItems.splice(f_idx, 1, theItem);
        console.error("Error toggling credential report:", error);
        ccPlusStore.notifyError(t("messages.unexpected_server_error"));
      }
    }
  }

  function resetReportDialog() {
    reptDialog.value = false;
  }

  return {
    reptDialog,
    reptItem,
    reptDialogSubtitle,
    addConnection,
    openBulkReportDialog,
    reportToggleSubmit,
    reportToggleDelete,
    handleReportToggle,
    resetReportDialog,
  };
}

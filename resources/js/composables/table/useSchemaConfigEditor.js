// resources/js/composables/table/useSchemaConfigEditor.js
import { computed, ref } from 'vue';
import axios from 'axios';
import { useCCPlusStore } from '@/stores/useCCPlusStore.js';

export function useSchemaConfigEditor({ dataset, items, headers }) {
  const ccPlusStore = useCCPlusStore();
  const isSchemaConfig = computed(
    () => import.meta.env.DEV && ['formConfig', 'tableConfig'].includes(dataset.value)
  );

  // Drag-and-drop row reordering turns on automatically when filtered to a single dataset
  const singleDatasetName = computed(() => {
    if (!isSchemaConfig.value || !items.value.length) return null;
    const names = new Set(items.value.map((r) => r.dataset).filter(Boolean));
    return names.size === 1 ? [...names][0] : null;
  });

  const canDragReorder = computed(() => Boolean(singleDatasetName.value));
  const positionKey = computed(() =>
    dataset.value === 'tableConfig' ? 'tableOrder' : 'order'
  );

  const draggedId = ref(null);
  const dragOverId = ref(null);
  const editingCell = ref(null); // { id, key }
  const editingDraft = ref('');
  const pendingPatchTimers = new Map();

  function getFieldOptions(key) {
    const hdr = headers.value.find((h) => h.key === key);
    return Array.isArray(hdr?.options) ? hdr.options : [];
  }

  function saveInlinePatch(item, key, newVal, debounceMs = 500) {
    const patchKey = `${item.id}:${key}`;
    if (!pendingPatchTimers.has(patchKey)) {
      pendingPatchTimers.set(patchKey, { prevVal: item[key], timer: null });
    }
    const entry = pendingPatchTimers.get(patchKey);
    if (entry.timer) clearTimeout(entry.timer);

    // Update UI immediately so rapid clicks feel instant
    item[key] = newVal;
    if (Array.isArray(item._defaultKeys)) {
      item._defaultKeys = item._defaultKeys.filter((k) => k !== key);
    }

    entry.timer = setTimeout(async () => {
      pendingPatchTimers.delete(patchKey);
      try {
        const { data } = await axios.patch(`/api/config/update/${item.id}`, {
          dataset: item.dataset,
          name: item.name,
          labelKey: item.labelKey ?? '',
          [key]: newVal,
        });
        if (!data?.result) {
          item[key] = entry.prevVal;
          ccPlusStore.notifyError(data?.msg || 'Failed to save config change');
        } else {
          ccPlusStore.notifySuccess(data.msg);
        }
      } catch (err) {
        item[key] = entry.prevVal;
        ccPlusStore.notifyError(err?.response?.data?.msg || 'Failed to save config change');
      }
    }, debounceMs);
  }

  function toggleInlineBoolean(item, key) {
    if (!isSchemaConfig.value) return;
    const isCurrentlyTrue = item[key] === 'true' || item[key] === true;
    const nextBool = !isCurrentlyTrue;

    if (key === 'showOnAdd' || key === 'showOnEdit') {
      item[key] = nextBool ? 'true' : 'false';
      const addOn = item.showOnAdd === 'true' || item.showOnAdd === true;
      const editOn = item.showOnEdit === 'true' || item.showOnEdit === true;
      const nextVisible =
        addOn && editOn ? true : !addOn && !editOn ? false : addOn ? ['Add'] : ['Edit'];
      item.visible = Array.isArray(nextVisible) ? nextVisible.join(', ') : String(nextVisible);
      saveInlinePatch(item, 'visible', nextVisible);
      return;
    }

    saveInlinePatch(item, key, nextBool ? 'true' : 'false');
  }

  function startInlineEdit(item, key) {
    if (!isSchemaConfig.value) return;
    editingCell.value = { id: item.id, key };
    editingDraft.value = item[key] ?? '';
  }

  function cancelInlineEdit() {
    editingCell.value = null;
    editingDraft.value = '';
  }

  async function commitInlineEdit(item, key) {
    if (editingCell.value?.id !== item.id || editingCell.value?.key !== key) return;
    const nextVal = String(editingDraft.value ?? '').trim();
    const prevVal = String(item[key] ?? '').trim();
    cancelInlineEdit();
    if (nextVal !== prevVal) {
      saveInlinePatch(item, key, nextVal, 0);
    }
  }

  function onDragStart(item, event) {
    if (!canDragReorder.value) return;
    draggedId.value = item.id;
    if (event?.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', String(item.id));
    }
  }

  function onDragOver(item) {
    if (!canDragReorder.value || draggedId.value === null || draggedId.value === item.id) return;
    dragOverId.value = item.id;
  }

  function onDragLeave(item) {
    if (dragOverId.value === item.id) {
      dragOverId.value = null;
    }
  }

  async function onDrop(targetItem, currentOrderedList) {
    dragOverId.value = null;
    const fromId = draggedId.value;
    draggedId.value = null;
    if (!canDragReorder.value || fromId === null || fromId === targetItem.id) return;

    const list = [...currentOrderedList];
    const fromIdx = list.findIndex((r) => r.id === fromId);
    const toIdx = list.findIndex((r) => r.id === targetItem.id);
    if (fromIdx === -1 || toIdx === -1) return;

    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);

    const key = positionKey.value;
    const payloadItems = list.map((row, i) => {
      const pos = i + 1;
      row[key] = pos;
      return { name: row.name, position: pos };
    });

    try {
      const { data } = await axios.post('/api/config/reorder', {
        dataset: singleDatasetName.value,
        orderKey: key,
        items: payloadItems,
      });
      if (data?.result) {
        ccPlusStore.notifySuccess(data.msg);
      } else {
        ccPlusStore.notifyError(data?.msg || 'Failed to reorder fields');
      }
    } catch (err) {
      ccPlusStore.notifyError(err?.response?.data?.msg || 'Failed to reorder fields');
    }
  }

  return {
    isSchemaConfig,
    canDragReorder,
    positionKey,
    draggedId,
    dragOverId,
    editingCell,
    editingDraft,
    getFieldOptions,
    saveInlinePatch,
    toggleInlineBoolean,
    startInlineEdit,
    cancelInlineEdit,
    commitInlineEdit,
    onDragStart,
    onDragOver,
    onDragLeave,
    onDrop,
  };
}

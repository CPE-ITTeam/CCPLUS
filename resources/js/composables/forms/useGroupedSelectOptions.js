// resources/js/composables/forms/useGroupedSelectOptions.js
import { computed } from 'vue';

export function useGroupedSelectOptions({
  items,
  isPrimitive,
  itemTitle,
  itemValue,
  groupBy,
  unrestrictedLabel,
  model,
}) {
  const effectiveGroupBy = computed(() => {
    if (groupBy.value) return groupBy.value;
    if (
      !isPrimitive.value &&
      Array.isArray(items.value) &&
      items.value.some((i) => i && typeof i === 'object' && 'type_name' in i)
    ) {
      return 'type_name';
    }
    return null;
  });

  const sortedItems = computed(() => {
    if (!effectiveGroupBy.value || isPrimitive.value) return items.value;
    const gKey = effectiveGroupBy.value;
    const tKey = itemTitle.value || 'name';
    return [...items.value].sort((a, b) => {
      const ga = String(a?.[gKey] ?? '').trim();
      const gb = String(b?.[gKey] ?? '').trim();
      if ((ga === '') !== (gb === '')) return ga === '' ? 1 : -1;
      const cmpGroup = ga.localeCompare(gb, undefined, { sensitivity: 'base' });
      if (cmpGroup !== 0) return cmpGroup;
      return String(a?.[tKey] ?? '').localeCompare(String(b?.[tKey] ?? ''), undefined, {
        sensitivity: 'base',
      });
    });
  });

  const groupHeaderBeforeValue = computed(() => {
    const map = new Map();
    if (!effectiveGroupBy.value || isPrimitive.value || !itemValue.value) return map;
    let lastGroup = null;
    sortedItems.value.forEach((item) => {
      const rawGroup = String(item?.[effectiveGroupBy.value] ?? '').trim();
      const label = rawGroup || unrestrictedLabel.value;
      if (label !== lastGroup) {
        map.set(String(item[itemValue.value]), label);
        lastGroup = label;
      }
    });
    return map;
  });

  const groupValuesMap = computed(() => {
    const map = new Map();
    if (!effectiveGroupBy.value || isPrimitive.value || !itemValue.value) return map;
    sortedItems.value.forEach((item) => {
      const rawGroup = String(item?.[effectiveGroupBy.value] ?? '').trim();
      const label = rawGroup || unrestrictedLabel.value;
      if (!map.has(label)) map.set(label, []);
      map.get(label).push(item[itemValue.value]);
    });
    return map;
  });

  function isGroupAllSelected(groupLabel) {
    const vals = groupValuesMap.value.get(groupLabel) || [];
    if (vals.length === 0) return false;
    const selectedSet = new Set(model.value.map(String));
    return vals.every((v) => selectedSet.has(String(v)));
  }

  function isGroupIndeterminate(groupLabel) {
    const vals = groupValuesMap.value.get(groupLabel) || [];
    if (vals.length === 0) return false;
    const selectedSet = new Set(model.value.map(String));
    const count = vals.filter((v) => selectedSet.has(String(v))).length;
    return count > 0 && count < vals.length;
  }

  function toggleGroup(groupLabel) {
    const vals = groupValuesMap.value.get(groupLabel) || [];
    const valStrings = new Set(vals.map(String));
    if (isGroupAllSelected(groupLabel)) {
      model.value = model.value.filter((v) => !valStrings.has(String(v)));
    } else {
      const existingSet = new Set(model.value.map(String));
      const toAdd = vals.filter((v) => !existingSet.has(String(v)));
      model.value = [...model.value, ...toAdd];
    }
  }

  return {
    effectiveGroupBy,
    sortedItems,
    groupHeaderBeforeValue,
    isGroupAllSelected,
    isGroupIndeterminate,
    toggleGroup,
  };
}

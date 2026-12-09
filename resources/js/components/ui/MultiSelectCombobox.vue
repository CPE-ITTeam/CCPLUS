<!-- components/ui/MultiSelectCombobox.vue -->
<script setup>
import { computed, ref, toRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDataTableHelpers } from '@/composables/table/useDataTableHelpers.js';
import { useGroupedSelectOptions } from '@/composables/forms/useGroupedSelectOptions.js';

const { t } = useI18n();
const { formatTruncatedDisplay } = useDataTableHelpers();

const model = defineModel({
  type: Array,
  default: () => [],
  set(val) {
    return Array.isArray(val) ? val : [];
  },
});

const props = defineProps({
  label: { type: String, required: true },
  items: { type: Array, required: true },
  dataName: { type: String, default: undefined },
  itemTitle: { type: String, default: undefined },
  itemValue: { type: String, default: undefined },
  truncate: { type: Number, default: null },
  defaultAll: { type: Boolean, default: false },
  groupBy: { type: String, default: null },
  unrestrictedLabel: { type: String, default: 'Unrestricted' },
  shouldShowNoneOfTheAboveType: { type: Boolean, default: false },
  shouldShowNoneOfTheAboveGroup: { type: Boolean, default: false },
});

defineEmits(['update:selected']);

const userCleared = ref(false);
const showSelectedOnly = ref(false);
const menuOpen = ref(false);
const searchText = ref('');
const labelCache = new Map();

const isPrimitiveItems = computed(
  () => props.items.length > 0 && typeof props.items[0] !== 'object'
);
const item_title = computed(
  () => props.itemTitle || (isPrimitiveItems.value ? undefined : 'label')
);
const item_value = computed(
  () => props.itemValue || (isPrimitiveItems.value ? undefined : 'value')
);
const data_label = computed(() => props.dataName ?? props.label);

const {
  effectiveGroupBy,
  sortedItems,
  groupHeaderBeforeValue,
  isGroupAllSelected,
  isGroupIndeterminate,
  toggleGroup,
} = useGroupedSelectOptions({
  items: toRef(props, 'items'),
  isPrimitive: isPrimitiveItems,
  itemTitle: item_title,
  itemValue: item_value,
  groupBy: toRef(props, 'groupBy'),
  unrestrictedLabel: toRef(props, 'unrestrictedLabel'),
  model,
});

watch(
  () => model.value.length,
  (len) => {
    if (len === 0) showSelectedOnly.value = false;
  }
);

const displayedItems = computed(() => {
  if (!showSelectedOnly.value) return sortedItems.value;
  const selectedSet = new Set(model.value.map(String));
  return sortedItems.value.filter((item) => {
    const val =
      !isPrimitiveItems.value && item_value.value
        ? item[item_value.value]
        : item;
    return selectedSet.has(String(val));
  });
});

const allItemValues = computed(() => {
  if (!isPrimitiveItems.value && item_value.value && sortedItems.value?.[0]?.[item_value.value] !== undefined) {
    return sortedItems.value.map((item) => item[item_value.value]);
  }
  return [...sortedItems.value];
});

const visibleItemValues = computed(() => {
  const q = searchText.value.trim().toLowerCase();
  const list = q
    ? displayedItems.value.filter((item) => {
        const title =
          !isPrimitiveItems.value && item_title.value
            ? String(item[item_title.value] ?? '')
            : String(item ?? '');
        return title.toLowerCase().includes(q);
      })
    : displayedItems.value;

  if (!isPrimitiveItems.value && item_value.value && list?.[0]?.[item_value.value] !== undefined) {
    return list.map((item) => item[item_value.value]);
  }
  return [...list];
});

const allSelected = computed(() => {
  if (visibleItemValues.value.length === 0) return false;
  const selectedSet = new Set(model.value.map(String));
  return visibleItemValues.value.every((val) => selectedSet.has(String(val)));
});

const isTotalAllSelected = computed(
  () => sortedItems.value.length > 0 && model.value.length === sortedItems.value.length
);

const selectAllLabel = computed(() =>
  allSelected.value ? t('tables.clear_all') : t('common.select_all')
);

watch(
  () => props.items,
  (list) => {
    if (Array.isArray(list) && !isPrimitiveItems.value && item_value.value && item_title.value) {
      list.forEach((entry) => {
        if (entry && typeof entry === 'object' && entry[item_value.value] !== undefined) {
          labelCache.set(String(entry[item_value.value]), String(entry[item_title.value]));
        }
      });
    }
    if (props.defaultAll && !userCleared.value && Array.isArray(list) && list.length > 0 && model.value.length === 0) {
      model.value = [...allItemValues.value];
    }
  },
  { immediate: true }
);

function formatOptionLabel(text) {
  return props.truncate ? formatTruncatedDisplay(text, props.truncate) : text;
}

const selectionString = computed(() => {
  if (model.value.length === 0) return '';
  if (isTotalAllSelected.value) return t('common.all_items', { label: data_label.value });

  if (model.value.length === 1) {
    const firstVal = model.value[0];
    let text = String(firstVal);
    if (!isPrimitiveItems.value && item_value.value && item_title.value) {
      const found = props.items.find((ii) => String(ii[item_value.value]) === String(firstVal));
      if (found) text = found[item_title.value];
      else if (labelCache.has(String(firstVal))) text = labelCache.get(String(firstVal));
    }
    return formatOptionLabel(text);
  }

  return `${model.value.length} selected`;
});

function openSelectedOnly() {
  showSelectedOnly.value = true;
  menuOpen.value = true;
}

function toggleSelectAll() {
  const visibleSet = new Set(visibleItemValues.value.map(String));
  if (allSelected.value) {
    userCleared.value = true;
    model.value = model.value.filter((v) => !visibleSet.has(String(v)));
  } else {
    userCleared.value = false;
    const existingSet = new Set(model.value.map(String));
    const toAdd = visibleItemValues.value.filter((v) => !existingSet.has(String(v)));
    model.value = [...model.value, ...toAdd];
  }
}

function handleClear() {
  userCleared.value = true;
  showSelectedOnly.value = false;
  searchText.value = '';
  model.value = [];
}
</script>


<template>
  <v-autocomplete
    v-model="model"
    v-model:search="searchText"
    v-model:menu="menuOpen"
    :items="displayedItems"
    multiple
    clearable
    :return-object="false"
    :item-title="item_title"
    :item-value="item_value"
    :color="model.length > 0 ? 'primary' : undefined"
    :menu-props="{ maxWidth: 380, maxHeight: 280, location: 'bottom', scrollStrategy: 'reposition' }"    bg-color="surface"
    class="w-100 multi-select-box"
    @click:clear="handleClear"
  >

    <template #label>
      {{ data_label }}
    </template>

    <template #prepend-item>
      <div class="position-sticky top-0 bg-surface" style="z-index: 2;">
        <v-list-item @click.stop="toggleSelectAll">
          <template #prepend>
            <v-checkbox-btn
              :model-value="allSelected"
              :indeterminate="model.length > 0 && !allSelected"
              color="primary"
              class="me-3"
              style="pointer-events: none;"
              tabindex="-1"
            />
          </template>
          <v-list-item-title class="font-weight-medium">
            {{ selectAllLabel }}
          </v-list-item-title>
          <template v-if="model.length > 0 || showSelectedOnly" #append>
            <v-tooltip :text="showSelectedOnly ? $t('tables.show_all') : $t('tables.show_selected_only')">
              <template #activator="{ props: tooltipProps }">
                <v-chip
                  v-bind="tooltipProps"
                  size="x-small"
                  color="primary"
                  :variant="showSelectedOnly ? 'flat' : 'tonal'"
                  :prepend-icon="showSelectedOnly ? 'mdi-filter-off' : 'mdi-filter'"
                  class="font-weight-bold ms-2 cursor-pointer"
                  @click.stop="showSelectedOnly = !showSelectedOnly"
                >
                  {{ model.length }}
                </v-chip>
              </template>
            </v-tooltip>
          </template>
        </v-list-item>
        <v-divider class="mt-1" />
      </div>
    </template>

    <template #item="{ props: itemProps, item }">
      <template v-if="groupHeaderBeforeValue.has(String(itemProps.value ?? item.value))">
        <v-divider
          v-if="Array.from(groupHeaderBeforeValue.keys())[0] !== String(itemProps.value ?? item.value)"
          class="my-1"
        />
        <v-list-item
          density="compact"
          class="bg-surface-variant/40"
          @click.stop="toggleGroup(groupHeaderBeforeValue.get(String(itemProps.value ?? item.value)))"
        >
          <template #prepend>
            <v-checkbox-btn
              :model-value="isGroupAllSelected(groupHeaderBeforeValue.get(String(itemProps.value ?? item.value)))"
              :indeterminate="isGroupIndeterminate(groupHeaderBeforeValue.get(String(itemProps.value ?? item.value)))"
              color="primary"
              class="me-3"
              style="pointer-events: none;"
              tabindex="-1"
            />
          </template>
          <v-list-item-title class="text-caption text-uppercase font-weight-bold text-primary">
            {{ groupHeaderBeforeValue.get(String(itemProps.value ?? item.value)) }}
          </v-list-item-title>
        </v-list-item>
      </template>

      <v-list-item v-bind="itemProps" title="" :class="{ 'ps-7': Boolean(effectiveGroupBy) }">
        <template #prepend>
          <v-checkbox-btn
            :model-value="model.some((v) => String(v) === String(itemProps.value ?? item.value))"
            color="primary"
            class="me-3"
            style="pointer-events: none;"
            tabindex="-1"
          />
        </template>
        <v-list-item-title class="text-truncate" :title="itemProps.title">
          {{ formatOptionLabel(itemProps.title) }}
        </v-list-item-title>
      </v-list-item>
    </template>

    <template #selection="{ index }">
      <span v-if="index === 0" class="text-truncate d-inline-block" style="max-width: 170px;" :title="selectionString">
        {{ selectionString }}
      </span>
    </template>

    <template #append-item>
      <template v-if="shouldShowNoneOfTheAboveType">
        <v-divider class="my-0 py-0" />
        <v-list-item
          :title="$t('common.none_of_the_above')"
          value="No type assigned"
          @click="$emit('update:selected', ['No type assigned'])"
        />
      </template>
      <template v-else-if="shouldShowNoneOfTheAboveGroup">
        <v-divider class="my-0 py-0" />
        <v-list-item
          :title="$t('common.none_of_the_above')"
          value="No groups assigned"
          @click="$emit('update:selected', ['No groups assigned'])"
        />
      </template>
    </template>
  </v-autocomplete>
</template>

<style scoped>
.multi-select-box :deep(.v-field__input) {
  flex-wrap: nowrap;
  overflow: hidden;
}
</style>

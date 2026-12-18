<!-- components/tables/DataTable.vue -->

<script setup>
// Core & Plugins
import { ref, computed, toRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { SUPPORTED_LANGUAGES } from '@/plugins/i18n.js';
import { useRouter } from 'vue-router';
const router = useRouter();

// Config & Utils
import { tableSetup } from '@/config/datasetConfig.js';
import { sortDatasetItems } from '@/utils/datasetSort.js';

// Composables
import { useCredentialTest } from '@/composables/useCredentialTest.js';
import { useExternalLinks } from '@/composables/useExternalLinks.js';
import { useHarvestDownload } from '@/composables/useHarvestDownload.js';
import { useDataTableHelpers } from '@/composables/table/useDataTableHelpers.js';
import { useTableHeaders } from '@/composables/table/useTableHeaders.js';
import { useTableSelection } from '@/composables/table/useTableSelection.js';
import { useSchemaConfigEditor } from '@/composables/table/useSchemaConfigEditor.js';


// Components
import CredentialTestDialog from '@/components/dialogs/CredentialTestDialog.vue';
import DeleteConfirm from '@/components/dialogs/DeleteConfirm.vue';
import ErrorDetails from '@/components/dialogs/ErrorDetails.vue';
import StatusAlerts from '@/components/ui/StatusAlerts.vue';
import ToggleIcon from '@/components/ui/ToggleIcon.vue';
import HarvestResultCell from '@/components/tables/cells/HarvestResultCell.vue';
import HarvestIdCell from '@/components/tables/cells/HarvestIdCell.vue';
import IconCell from '@/components/tables/cells/IconCell.vue';
import ThemeCell from './cells/ThemeCell.vue';
import TableRowActions from '@/components/tables/cells/TableRowActions.vue';
import TableSelectionMenu from '@/components/tables/cells/TableSelectionMenu.vue';
import HeaderAlignSwitch from '@/components/ui/HeaderAlignSwitch.vue';

const { t } = useI18n();
const { openUrl, openRegistryPlatform } = useExternalLinks();
const { ccRawJson } = useHarvestDownload();

const {
  copiedCell,
  copyCellValue,
  formatDateDisplay,
  formatDateTimeTooltip,
  formatTruncatedDisplay,
} = useDataTableHelpers();

function formatLanguageCell(code) {
  if (!code) return '';
  const match = SUPPORTED_LANGUAGES.find((l) => l.code === String(code).toLowerCase());
  return match ? match.label : String(code).toUpperCase();
}

const {
  isTesting,
  testingRowId,
  testDialog,
  testPassed,
  testStatus,
  testRows,
  testTargetLabel,
  runCredentialTest,
} = useCredentialTest();

const emit = defineEmits([
  'update:selectedRows',
  'update:toggle',
  'update:report',
  'edit',
  'delete',
  'update:toggleSelectedOnly',
  'update:truncated',
]);

const props = defineProps({
  headers: { type: Array, required: true },
  items: { type: Array, required: true },
  search: { type: [String, null], default: '' },
  dataset: { type: String, required: true },
  showSelectedOnly: { type: Boolean, required: true },
  searchFields: { type: Array, required: true },
  selectedRows: { type: Array, required: true },
  editableFields: { type: Array, required: true },
  isLoading: { type: Boolean, required: true },
  loadingColor: { type: String, default: 'info' },
  truncated: { type: Boolean, required: true },
  selectableRows: { type: Boolean, required: true },
});


const currentPage = ref(1);
const itemsPerPage = ref(10);
const sortBy = ref([]);
const currentPageItems = ref([]);

const filteredItems = computed(() => {
  const searchTerm = (props.search ?? '').trim().toLowerCase();
  let list = props.items;

  if (props.showSelectedOnly) {
    const idSet = selectedIdSet.value;
    list = list.filter((item) => idSet.has(item.id));
  } else if (searchTerm) {
    list = list.filter((item) =>
      props.searchFields.some((field) => {
        const value = field.includes('.')
          ? field.split('.').reduce((obj, part) => obj?.[part], item)
          : item[field];
        return typeof value === 'string' && value.toLowerCase().includes(searchTerm);
      })
    );

  }

  return sortDatasetItems(list, tableSetup[props.dataset]?.sortby);
});

watch(
  () => props.items.length,
  () => {
    currentPage.value = 1;
  }
);

function isInactiveCell(item, key) {
  const flag =
    key === 'platform' || key === 'prov_name'
      ? item.plat_active
      : item.inst_active;
  if (flag === undefined || flag === null) return false;
  return flag === false || flag === 0 || flag === '0';
}

function isConfigDefault(item, key) {
  return (
    ['tableConfig', 'formConfig'].includes(props.dataset) &&
    Array.isArray(item?._defaultKeys) &&
    item._defaultKeys.includes(key)
  );
}

function canToggleFilter(item) {
  if (!item) return false;
  if (item.isFilter === 'true' || item.isFilter === true) return true;
  if (item.name?.includes('.')) return false;
  return ['toggle', 'ymrange', 'select', 'mselect'].includes(item.type);
}


const {
  selectedIdSet,
  areAllVisibleSelected,
  isAllSelected,
  isSomeSelected,
  selectVisibleRows,
  selectAllFilteredRows,
  clearRowSelection,
  toggleSelectAllRows,
  toggleSingleRow,
} = useTableSelection(
  filteredItems,
  currentPageItems,
  toRef(props, 'selectedRows'),
  (rows) => emit('update:selectedRows', rows)
);

const {
  showActions,
  computedHeaders,
  dateHeaders,
  truncatedHeaders,
} = useTableHeaders(
  toRef(props, 'headers'),
  toRef(props, 'items'),
  toRef(props, 'selectableRows'),
  toRef(props, 'loadingColor'),
  toRef(props, 'dataset')
);

const booleanHeaders = computed(() =>
  props.headers.filter((h) => h.type === 'boolean')
);

const {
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
} = useSchemaConfigEditor({
  dataset: toRef(props, 'dataset'),
  items: filteredItems,
  headers: computedHeaders,
});

function getConfigRowProps({ item }) {
  if (!canDragReorder.value) return {};
  return {
    draggable: true,
    class: [
      'cursor-grab',
      dragOverId.value === item.id ? 'bg-primary-lighten-4' : '',
      draggedId.value === item.id ? 'opacity-50' : '',
    ].filter(Boolean).join(' '),
    onDragstart: (e) => onDragStart(item, e),
    onDragover: (e) => {
      e.preventDefault();
      onDragOver(item);
    },
    onDragleave: () => onDragLeave(item),
    onDrop: (e) => {
      e.preventDefault();
      onDrop(item, filteredItems.value);
    },
  };
}


function handleCredentialTest(item) {
  runCredentialTest(
    {
      type: 'test',
      credentials_id: props.dataset === 'credentials' ? item.id : item.credentials_id,
      inst_id: item.inst_id,
      prov_id: item.prov_id,
    },
    `${item.inst_name || item.institution || ''} — ${item.prov_name || item.platform || ''}`
  );
}

const deleteDialog = ref(false);
const curItem = ref({});
const errorDialog = ref(false);
const current_error = ref({ id: null, message: '', explanation: '', detail: '', process_step: '', help_url: '' });

const reportSort = (a, b) => a.sortval - b.sortval;

function resultSortRank(val) {
  if (!val) return Number.MAX_SAFE_INTEGER;
  if (typeof val === 'object') {
    const id = Number(val.id ?? val.error_id);
    if (val.status === 'Success' || val.message === 'Success' || id === 0) return -1;
    if (Number.isFinite(id) && id > 0) return id;
    return Number.MAX_SAFE_INTEGER;
  }
  if (val === 'Success') return -1;
  if (val === 'No Harvests') return Number.MAX_SAFE_INTEGER;
  const num = Number(val);
  return Number.isFinite(num) ? num : Number.MAX_SAFE_INTEGER - 1;
}

const customKeySort = {
  DR: (a, b) => reportSort(a, b),
  PR: (a, b) => reportSort(a, b),
  TR: (a, b) => reportSort(a, b),
  IR: (a, b) => reportSort(a, b),
  result: (a, b) => resultSortRank(a) - resultSortRank(b),
  error: (a, b) => resultSortRank(a) - resultSortRank(b),
};



const refreshDataset = computed(() => {
  return props.dataset === 'harvests' || props.dataset === 'jobs' || props.dataset === 'audit';
});

const noDataMessage = computed(() => {
  if (!refreshDataset.value) return t('tables.no_data_default');
  return props.dataset === 'jobs'
    ? t('tables.no_data_jobs')
    : t('tables.no_data_refresh');
});

function enableDeleteDialog(item) {
  curItem.value = { ...item };
  deleteDialog.value = true;
}

function closeDeleteDialog() {
  curItem.value = {};
  deleteDialog.value = false;
}

function enableErrorDialog(error) {
  current_error.value = { ...error };
  errorDialog.value = true;
}

function closeErrorDialog() {
  current_error.value = { id: null, message: '', explanation: '', detail: '', process_step: '', help_url: '' };
  errorDialog.value = false;
}
</script>


<template>
  <div class="w-100">
    <!-- Top Table Header Utility Bar Area -->
    <div class="d-flex flex-column ga-2 mb-4">
      <StatusAlerts v-if="truncated" mode="page" container-class="font-weight-bold mb-0"
        :info="$t('tables.truncated_warning')" @update:warning="$emit('update:truncated', false)" />

      <div v-if="props.selectableRows && (selectedRows.length > 0 || props.showSelectedOnly)"
        class="align-self-start ms-4">
        <v-tooltip :text="props.showSelectedOnly ? $t('tables.show_all') : $t('tables.show_selected_only')">
          <template #activator="{ props: tooltipProps }">
            <v-chip v-bind="tooltipProps" :variant="props.showSelectedOnly ? 'flat' : 'tonal'"
              prepend-icon="mdi-check-circle" :append-icon="props.showSelectedOnly ? 'mdi-filter-off' : 'mdi-filter'"
              class="font-weight-bold cursor-pointer"
              :aria-label="props.showSelectedOnly ? $t('tables.show_all') : $t('tables.show_selected_only')"
              @click="$emit('update:toggleSelectedOnly', !props.showSelectedOnly)">
              {{ $t('tables.items_selected', { count: selectedRows.length }, selectedRows.length) }}
            </v-chip>
          </template>
        </v-tooltip>
      </div>
    </div>

    <!-- Core Interactive Data Grid Matrix -->
    <v-data-table v-model:page="currentPage" v-model:items-per-page="itemsPerPage" v-model:sort-by="sortBy"
      :density="['tableConfig', 'formConfig'].includes(props.dataset) ? 'compact' : 'comfortable'"
      :headers="computedHeaders" :header-props="{ class: `bg-${props.loadingColor} text-white` }" :items="filteredItems"
      :row-props="getConfigRowProps" item-key="id" item-value="id"
      :loading="props.isLoading ? props.loadingColor : false" :custom-key-sort="customKeySort"
      class="elevation-4 bg-surface rounded-lg overflow-hidden w-100"
      @update:current-items="currentPageItems = $event.map((e) => e?.raw ?? e)">


      <template #loader="{ isActive }">

        <v-progress-linear :active="isActive" :color="props.loadingColor" height="2" indeterminate />
      </template>

      <template #no-data>
        <v-alert type="info" variant="tonal" density="compact" icon="mdi-alert-circle-outline" class="ma-4"
          :text="noDataMessage" />
      </template>

      <template #header.row_select>
        <TableSelectionMenu :show-menu="itemsPerPage !== -1 && filteredItems.length > currentPageItems.length"
          :is-all-selected="isAllSelected" :is-some-selected="isSomeSelected"
          :are-all-visible-selected="areAllVisibleSelected" :visible-count="currentPageItems.length"
          :total-count="filteredItems.length" :selected-count="selectedIdSet.size" @selectVisible="selectVisibleRows"
          @selectAll="selectAllFilteredRows" @clear="clearRowSelection" @toggleAll="toggleSelectAllRows" />
      </template>


      <template #item.row_select="{ item }">
        <input type="checkbox" :checked="selectedIdSet.has(item.id)" :aria-label="$t('tables.select_row', 'Select row')"
          class="cursor-pointer" style="width: 18px; height: 18px; accent-color: rgb(var(--v-theme-primary));"
          @change="toggleSingleRow(item)" />
      </template>

      <!-- 1. REUSABLE TOGGLE ENGINE LOOP -->
      <template v-for="col in ['status', 'connected', 'inst_valid', 'plat_valid']" :key="col"
        #[`item.${col}`]="{ item }">
        <ToggleIcon v-model="item[col]" :toggleable="col === 'status' ? props.dataset !== 'audit' : true"
          @update:modelValue="$emit('update:toggle', item.id, col, $event)" />
      </template>

      <!-- 2. COUNTER REPORT SLOT ENGINE LOOP -->
      <template v-for="report in ['PR', 'DR', 'TR', 'IR']" :key="report" #[`item.${report}`]="{ item }">
        <ToggleIcon v-model="item[report]" :toggleable="true" :size="24"
          @update:modelValue="$emit('update:report', item.id, report)" />
      </template>

      <!-- 3. ACCESSIBILITY INPUT VALIDATOR LOOP -->
      <template v-for="field in ['customer_id', 'requestor_id', 'api_key']" :key="field" #[`item.${field}`]="{ item }">
        <IconCell v-if="item[field] === '-required-'" icon="mdi-asterisk" color-class="text-warning"
          :label="$t('fields.required', 'Required')" />
        <IconCell v-else-if="item[field] != null && String(item[field]).trim() !== ''"
          :icon="copiedCell === `${item.id}-${field}` ? 'mdi-check' : 'mdi-key-chain'"
          :color-class="copiedCell === `${item.id}-${field}` ? 'text-primary' : 'text-success'" :size="24" clickable
          :label="copiedCell === `${item.id}-${field}`
            ? $t('common.copied', 'Copied!')
            : `${$t(`fields.${field}`)}: ${item[field]} (${$t('common.click_to_copy', 'Click to copy')})`
            " @click="copyCellValue(`${item.id}-${field}`, item[field])" />
        <span v-else class="text-medium-emphasis">&mdash;</span>
      </template>


      <!-- 4. INACTIVE RECORD ENTRIES & TRUNCATED NAMES LOOP -->
      <template v-for="key in ['platform', 'prov_name', 'institution', 'inst_name']" :key="key"
        #[`item.${key}`]="{ item }">
        <span :title="item[key]" :class="{ 'text-disabled font-italic': isInactiveCell(item, key) }">
          {{ formatTruncatedDisplay(item[key], 30) }}
        </span>
      </template>

      <template #item.harvest_id="{ item }">
        <HarvestIdCell :item="item" @download="ccRawJson" @retry="openUrl" />
      </template>

      <template #item.theme="{ value }">
        <ThemeCell :value="value" />
      </template>

      <template #item.language="{ value }">
        <span>{{ formatLanguageCell(value) }}</span>
      </template>

      <template #item.groups="{ item }">
        <span v-if="typeof item.group_string === 'string' && item.group_string.trim() !== ''">
          {{ item.group_string }}
        </span>
        <span v-else-if="Array.isArray(item.groups)">
          {{
            item.groups
              .map((g) => (typeof g === 'object' && g !== null ? (g.name ?? g.title ?? g.id) : g))
              .filter(Boolean)
              .join(', ')
          }}
        </span>
      </template>

      <template v-for="col in ['error', 'result']" :key="col" #[`item.${col}`]="{ item }">
        <HarvestResultCell :item="item" @viewDetails="enableErrorDialog" />
      </template> <!-- Dynamic Date Interceptor Loop -->
      <template v-for="header in dateHeaders" :key="header.key" #[`item.${header.key}`]="{ value }">
        <span v-if="value" :title="formatDateTimeTooltip(value)">{{ formatDateDisplay(value) }}</span>
      </template>

      <!-- Drag-and-Drop Position Cell (formConfig & tableConfig) -->
      <template v-for="posCol in ['order', 'tableOrder']" :key="posCol" #[`item.${posCol}`]="{ item, value }">
        <div :draggable="canDragReorder" class="d-inline-flex align-center ga-1 px-1 rounded select-none" :class="{
          'cursor-grab': canDragReorder,
          'bg-primary-lighten-4': dragOverId === item.id,
          'opacity-50': draggedId === item.id,
        }" @dragstart="onDragStart(item, $event)" @dragover.prevent="onDragOver(item)" @dragleave="onDragLeave(item)"
          @drop.prevent="onDrop(item, filteredItems)">
          <v-icon v-if="canDragReorder" icon="mdi-drag-vertical" size="16" class="text-medium-emphasis" />
          <span>{{ value }}</span>
        </div>
      </template>

      <!-- Inline Type Dropdown (formConfig & tableConfig) -->
      <template #item.type="{ item, value }">
        <template v-if="isSchemaConfig">
          <v-select v-if="editingCell?.id === item.id && editingCell?.key === 'type'" :model-value="value"
            :items="getFieldOptions('type')" item-title="title" item-value="value" density="compact" variant="plain"
            hide-details autofocus menu style="min-width: 135px;"
            @update:modelValue="(v) => { cancelInlineEdit(); if (v) saveInlinePatch(item, 'type', v); }"
            @blur="cancelInlineEdit" />
          <span v-else class="cursor-pointer" :class="{ 'text-disabled font-italic': isConfigDefault(item, 'type') }"
            title="Click to change type" @click="startInlineEdit(item, 'type')">
            {{ value }}
          </span>
        </template>
        <span v-else>{{ value }}</span>
      </template>

      <!-- Inline Stacked-Caret Stepper for Cols (formConfig) -->
      <template #item.cols="{ item, value }">
        <div v-if="isSchemaConfig" class="d-inline-flex align-center ga-1">
          <span class="font-weight-medium text-center" style="min-width: 20px;"
            :class="{ 'text-disabled font-italic': isConfigDefault(item, 'cols') }">
            {{ value || 12 }}
          </span>
          <div class="d-flex flex-column" style="line-height: 1;">
            <v-btn icon="mdi-chevron-up" size="x-small" variant="text" density="compact"
              :disabled="Number(value || 12) >= 12" style="height: 14px; width: 18px;" aria-label="Increase columns"
              @click.stop="saveInlinePatch(item, 'cols', Math.min(12, Number(value || 12) + 1))" />
            <v-btn icon="mdi-chevron-down" size="x-small" variant="text" density="compact"
              :disabled="Number(value || 12) <= 1" style="height: 14px; width: 18px;" aria-label="Decrease columns"
              @click.stop="saveInlinePatch(item, 'cols', Math.max(1, Number(value || 12) - 1))" />
          </div>
        </div>
        <span v-else>{{ value }}</span>
      </template>
      <!-- Inline Stacked-Caret Stepper for Truncate (tableConfig) -->
      <template #item.truncate="{ item, value }">
        <div v-if="isSchemaConfig" class="d-inline-flex align-center ga-1">
          <span class="font-weight-medium text-center" style="min-width: 24px;"
            :class="{ 'text-disabled font-italic': isConfigDefault(item, 'truncate') }">
            {{ Number(value || 0) > 0 ? value : '—' }}
          </span>
          <div class="d-flex flex-column" style="line-height: 1;">
            <v-btn icon="mdi-chevron-up" size="x-small" variant="text" density="compact"
              style="height: 14px; width: 18px;" aria-label="Increase truncate length"
              @click.stop="saveInlinePatch(item, 'truncate', Math.max(0, Number(value || 0)) + 5)" />
            <v-btn icon="mdi-chevron-down" size="x-small" variant="text" density="compact"
              :disabled="Number(value || 0) <= 0" style="height: 14px; width: 18px;"
              aria-label="Decrease truncate length"
              @click.stop="saveInlinePatch(item, 'truncate', Math.max(0, Number(value || 0) - 5))" />
          </div>
        </div>
        <span v-else>{{ value }}</span>
      </template>

      <!-- Inline Short Text (shortLabel) -->
      <template #item.shortLabel="{ item, value }">
        <template v-if="isSchemaConfig">
          <v-text-field v-if="editingCell?.id === item.id && editingCell?.key === 'shortLabel'" v-model="editingDraft"
            type="text" density="compact" variant="underlined" hide-details autofocus style="width: 110px;"
            @keyup.enter="commitInlineEdit(item, 'shortLabel')" @keyup.esc="cancelInlineEdit"
            @blur="commitInlineEdit(item, 'shortLabel')" />
          <span v-else class="cursor-pointer d-inline-block px-1"
            :class="{ 'text-disabled font-italic': isConfigDefault(item, 'shortLabel') }"
            @click="startInlineEdit(item, 'shortLabel')">
            {{ value !== '' && value !== null && value !== undefined ? value : '—' }}
          </span>
        </template>
        <span v-else>{{ value }}</span>
      </template>

      <!-- Clickable chip -->
      <template #item.count="{ item, value }">
        <v-chip v-if="props.dataset === 'types'" size="small" color="primary" variant="tonal"
          class="font-weight-medium cursor-pointer"
          @click="router.push({ path: '/institutions', query: { type_id: item.id } })">
          {{ value ?? 0 }}
        </v-chip>
        <span v-else>{{ value }}</span>
      </template>

      <!-- Dynamic Boolean Interceptor Loop -->
      <template v-for="header in booleanHeaders" :key="header.key" #[`item.${header.key}`]="{ item, value }">
        <div v-if="isSchemaConfig" class="d-inline-flex align-center justify-center">
          <v-switch :model-value="value === 'true' || value === true || value === 'Add' || value === 'Edit'"
            :disabled="header.key === 'isFilter' && !canToggleFilter(item)" color="primary" density="compact"
            hide-details @update:modelValue="toggleInlineBoolean(item, header.key)" />
        </div>
        <div v-else class="d-inline-flex align-center justify-center">
          <v-switch :model-value="value === true || value === 'true' || value === 1 || value === '1'"
            :readonly="header.editable === false" color="primary" density="compact" hide-details
            @update:modelValue="$emit('update:toggle', item.id, header.key, $event)" />
        </div>
      </template>
      <!-- Saved Reports Format Switch (COUNTER = ON, Compact = OFF) -->
      <template #item.format="{ item, value }">
        <div v-if="props.dataset === 'savedreports'" class="d-inline-flex align-center justify-center">
          <v-switch :model-value="value === 'COUNTER'" true-icon="mdi-alpha-c-circle" false-icon="mdi-plus-circle"
            :title="value === 'COUNTER' ? $t('reports.counter_format') : $t('reports.compact_format')"
            @update:modelValue="(v) => $emit('update:toggle', item.id, 'format', v ? 'COUNTER' : 'Compact')" />
        </div>
        <span v-else>{{ value }}</span>
      </template>

      <!-- Inline Alignment Dropdown (tableConfig) -->
      <!-- Inline 3-Way Alignment Switch (tableConfig) -->
      <template #item.header="{ item, value }">
        <HeaderAlignSwitch v-if="props.dataset === 'tableConfig'" :model-value="value || ''"
          @update:model-value="(v) => saveInlinePatch(item, 'header', v, 250)" />
        <span v-else>{{ value }}</span>
      </template>

      <!-- Dynamic Truncated Interceptor Loop -->
      <template v-for="header in truncatedHeaders.filter(
        (h) => !['breakBefore', 'cols', 'count', 'editable', 'error', 'format', 'groups', 'header', 'isFilter', 'language', 'order', 'required', 'result', 'searchable', 'shortLabel', 'tableOrder', 'theme', 'truncate', 'type', 'visible'].includes(h.key)
      )" :key="header.key" #[`item.${header.key}`]="{ item, value }">

        <IconCell v-if="value === '-required-'" icon="mdi-asterisk" color-class="text-warning"
          :label="$t('fields.required', 'Required')" />
        <span v-else :title="String(value ?? '').length > Number(header.truncate) ? value : undefined"
          :class="{ 'text-disabled font-italic': isInactiveCell(item, header.key) || isConfigDefault(item, header.key) }">
          {{ formatTruncatedDisplay(value, header.truncate) }}
        </span>
      </template>

      <!-- Row Level Operations Action Matrix Column -->
      <template #item.actions="{ item }">
        <TableRowActions :item="item" :dataset="props.dataset" :show-actions="showActions" :is-testing="isTesting"
          :testing-row-id="testingRowId" @testCredential="handleCredentialTest" @openRegistry="openRegistryPlatform"
          @edit="$emit('edit', $event)" @delete="enableDeleteDialog" />
      </template>

    </v-data-table>

    <v-dialog v-model="deleteDialog" width="auto">
      <DeleteConfirm :item="curItem" :dataset="props.dataset" @confirm="$emit('delete', curItem.id)"
        @close="closeDeleteDialog" />
    </v-dialog>

    <v-dialog v-model="errorDialog" width="auto">
      <ErrorDetails :error="current_error" @close="closeErrorDialog" />
    </v-dialog>

    <CredentialTestDialog v-model="testDialog" :is-testing="isTesting" :passed="testPassed" :status="testStatus"
      :rows="testRows" :target-label="testTargetLabel" />
  </div>
</template>


<style scoped>
:deep(th.compact-col),
:deep(td.compact-col) {
  padding-inline: 0 !important;
  text-align: center !important;
}

:deep(th.report-group-col),
:deep(td.report-group-col) {
  width: 52px !important;
  min-width: 52px !important;
  max-width: 52px !important;
}

:deep(th.cred-group-col),
:deep(td.cred-group-col) {
  width: 68px !important;
  min-width: 68px !important;
  max-width: 68px !important;
}

:deep(th.compact-col) {
  position: relative;
}

:deep(th.compact-col .v-data-table-header__content) {
  display: flex;
  justify-content: center;
  align-items: center;
  width: 100%;
  margin: 0 !important;
}

:deep(th.compact-col .v-data-table-header__content > span) {
  display: block;
  width: 100%;
  text-align: center;
  white-space: nowrap;
}

:deep(th.compact-col .v-data-table-header__sort-icon) {
  position: absolute;
  right: 1px;
  font-size: 14px;
  pointer-events: none;
}

:deep(.group-border-start) {
  border-inline-start: 1px solid rgba(var(--v-border-color), 0.28) !important;
}

:deep(.group-border-end) {
  border-inline-end: 1px solid rgba(var(--v-border-color), 0.28) !important;
}

:deep(th.group-border-start) {
  border-inline-start: 1px solid rgba(255, 255, 255, 0.4) !important;
}

:deep(th.group-border-end) {
  border-inline-end: 1px solid rgba(255, 255, 255, 0.4) !important;
}

:deep(th.cred-group-col) {
  background-color: color-mix(in srgb, rgb(var(--v-theme-success)) 85%, black 15%) !important;
}

:deep(th.report-group-col) {
  background-color: color-mix(in srgb, rgb(var(--v-theme-secondary)) 85%, black 15%) !important;
}

:deep(td.report-group-col) {
  background-color: rgba(var(--v-theme-secondary), 0.04);
}

:deep(td.cred-group-col) {
  background-color: rgba(var(--v-theme-success), 0.04);
}

:deep(.v-data-table__tbody > tr) {
  content-visibility: auto;
  contain-intrinsic-size: 44px;
}
</style>

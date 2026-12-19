<!-- components/dialogs/ImportDialog.vue -->
<script setup>
import { ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import axios from 'axios';
import { useAuthStore } from '@/stores/useAuthStore.js';
import BaseDialogLayout from '@/components/dialogs/BaseDialogLayout.vue';
import StatusAlerts from '@/components/ui/StatusAlerts.vue';
import { getImportSchema } from '@/config/importSchemas.js';
import { downloadImportTemplate } from '@/utils/excelJsExporter.js';
import { prepareImportPayloadFile } from '@/utils/excelJsImporter.js';

const props = defineProps({
  dataset: { type: String, required: true },
});

const emit = defineEmits(['close', 'imported']);

const { t } = useI18n();
const authStore = useAuthStore();

const csv_upload = ref(null);
const failure = ref('');
const import_type = ref(null);
const parsing = ref(false);
const importing = ref(false);
const parsedPreview = ref(null);
const preparedFile = ref(null);
const showGuide = ref(false);

const requiredRule = (v) => !!v || t('validation.field_required');

const activeSchema = computed(() => getImportSchema(props.dataset));

const datasets = computed(() => ({
  institutions: {
    title: t('imports.institutions_title'),
    intro: t('imports.institutions_intro'),
    lockedHint: t('imports.institutions_locked_hint'),
    rows: [
      t('imports.backup_instruction', { dataset: t('routes.institutions') }),
      t('imports.destructive_warning'),
    ],
    import_types: [
      { title: t('imports.additions_and_updates'), value: 'Additions & Updates' },
    ],
  },
  types: {
    title: t('imports.types_title'),
    intro: t('imports.types_intro'),
    rows: [
      t('imports.backup_instruction', { dataset: t('routes.institution_types') }),
      t('imports.destructive_warning'),
    ],
    import_types: [
      { title: t('imports.full_replacement'), value: 'Full Replacement' },
      { title: t('imports.additions_and_updates'), value: 'Additions & Updates' },
    ],
  },
  groups: {
    title: t('imports.groups_title'),
    intro: t('imports.groups_intro'),
    rows: [
      t('imports.backup_instruction', { dataset: t('routes.institution_groups') }),
      t('imports.destructive_warning'),
    ],
    import_types: [
      { title: t('imports.full_replacement'), value: 'Full Replacement' },
      { title: t('imports.additions_and_updates'), value: 'Additions & Updates' },
    ],
  },
  users: {
    title: t('imports.users_title'),
    intro: t('imports.users_intro'),
    lockedHint: t('imports.users_locked_hint'),
    rows: [
      t('imports.backup_instruction', { dataset: t('routes.users') }),
      t('imports.destructive_warning'),
    ],
    import_types: [
      { title: t('imports.additions_and_updates'), value: 'Additions & Updates' },
    ],
  },
  connections: {
    title: t('imports.connections_title'),
    intro: t('imports.connections_intro'),
    rows: [
      t('imports.backup_instruction', { dataset: t('routes.connections') }),
      t('imports.connections_consortium_note'),
      t('imports.destructive_warning'),
    ],
    import_types: [
      { title: t('imports.full_replacement'), value: 'Full Replacement' },
      { title: t('imports.additions_and_updates'), value: 'Additions & Updates' },
    ],
  },
  credentials: {
    title: t('imports.credentials_title'),
    intro: t('imports.credentials_intro'),
    lockedHint: t('imports.credentials_locked_hint'),
    rows: [
      t('imports.backup_instruction', { dataset: t('routes.credentials') }),
      t('imports.destructive_warning'),
    ],
    import_types: [
      { title: t('imports.additions_and_updates'), value: 'Additions & Updates' },
    ],
  },
  platforms: {
    title: t('imports.platforms_title'),
    intro: t('imports.platforms_intro'),
    lockedHint: t('imports.platforms_locked_hint'),
    rows: [
      t('imports.backup_instruction', { dataset: t('routes.platforms') }),
      t('imports.destructive_warning'),
    ],
    import_types: [
      { title: t('imports.additions_and_updates'), value: 'Additions & Updates' },
    ],
  },
}));

const strategyHint = computed(() => {
  const cfg = datasets.value[props.dataset];
  if (!cfg) return '';
  if ((cfg.import_types || []).length === 1) {
    return cfg.lockedHint || t('imports.locked_safe_update_hint');
  }
  return import_type.value === 'Full Replacement'
    ? t('imports.full_replacement_hint')
    : t('imports.additions_and_updates_hint');
});

watch(
  () => props.dataset,
  (newDataset) => {
    csv_upload.value = null;
    preparedFile.value = null;
    parsedPreview.value = null;
    failure.value = '';
    showGuide.value = false;

    const activeDataset = datasets.value[newDataset];
    if (activeDataset) {
      const types = activeDataset.import_types;
      const defaultOpt = types.find((opt) => opt.value === 'Additions & Updates') || types[0];
      import_type.value = defaultOpt ? defaultOpt.value : null;
    } else {
      import_type.value = null;
    }
  },
  { immediate: true }
);

async function handleFileSelected(fileInput) {
  const file = Array.isArray(fileInput) ? fileInput[0] : fileInput;
  preparedFile.value = null;
  parsedPreview.value = null;
  failure.value = '';

  if (!file) return;

  parsing.value = true;
  try {
    const result = await prepareImportPayloadFile(file, activeSchema.value?.sheetName || '');
    preparedFile.value = result.uploadFile;
    parsedPreview.value = {
      sheetName: result.sheetName,
      dataRowCount: result.dataRowCount,
      headers: result.headers,
    };
    if (result.dataRowCount === 0) {
      failure.value = t('imports.empty_file_warning', 'The selected worksheet contains no data rows.');
    }
  } catch (err) {
    failure.value = err.message || t('imports.parse_failed', 'Unable to read the uploaded spreadsheet.');
  } finally {
    parsing.value = false;
  }
}

async function handleDownloadTemplate() {
  await downloadImportTemplate(props.dataset, activeSchema.value?.sheetName || '');
}

async function runImport() {
  if (!csv_upload.value || !preparedFile.value) {
    failure.value = t('imports.csv_file_required');
    return;
  }
  if (!import_type.value) {
    failure.value = t('imports.import_type_required');
    return;
  }

  failure.value = '';
  importing.value = true;

  const formData = new FormData();
  formData.append('csvfile', preparedFile.value);
  formData.append('type', import_type.value);

  const importUrl = `/api/${props.dataset}/import`;

  try {
    const token = authStore.token || localStorage.getItem('user-token');
    const response = await axios.post(importUrl, formData, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
        'Content-Type': 'multipart/form-data',
      },
      withCredentials: true,
    });

    if (response.data && response.data.result) {
      emit('imported', response.data.msg);
    } else {
      failure.value = response.data?.msg || t('imports.import_failed');
    }
  } catch (err) {
    failure.value =
      err.response?.data?.message ||
      err.response?.data?.msg ||
      err.message ||
      t('imports.network_failure');
  } finally {
    importing.value = false;
  }
}
</script>

<!-- components/dialogs/ImportDialog.vue -->
<template>
  <BaseDialogLayout @close="emit('close')">
    <template #title>
      {{ datasets[props.dataset]?.title }}
    </template>

    <v-form @submit.prevent="runImport">
      <v-container class="pa-0">
        <!-- Info Guidance Section -->
        <div v-if="datasets[props.dataset]?.intro" class="mb-2 text-body-1 font-weight-bold">
          {{ datasets[props.dataset].intro }}
        </div>

        <div
          v-for="(row, idx) in datasets[props.dataset]?.rows"
          :key="idx"
          class="text-body-2 text-medium-emphasis mb-2"
        >
          {{ row }}
        </div>

        <!-- Template Download & Live Column Reference Bar -->
        <div v-if="activeSchema" class="d-flex flex-wrap align-center ga-2 my-3">
          <v-btn
            size="small"
            variant="tonal"
            color="primary"
            prepend-icon="mdi-microsoft-excel"
            @click="handleDownloadTemplate"
          >
            {{ $t('imports.download_template', 'Download Blank Template (.xlsx)') }}
          </v-btn>

          <v-btn
            size="small"
            variant="text"
            color="secondary"
            :prepend-icon="showGuide ? 'mdi-chevron-up' : 'mdi-information-outline'"
            @click="showGuide = !showGuide"
          >
            {{ showGuide ? $t('imports.hide_column_guide', 'Hide Column Guide') : $t('imports.view_column_guide', 'View Column & Format Guide') }}
          </v-btn>
        </div>

                <!-- Expandable Live Column & Rules Reference -->
        <v-expand-transition>
          <v-sheet v-if="showGuide && activeSchema" border rounded class="pa-3 mb-4 bg-surface-variant/20">
            <ul class="text-caption text-medium-emphasis ps-4 mb-3">
              <li v-for="(note, nIdx) in activeSchema.notes" :key="nIdx" class="mb-1">
                {{ note }}
              </li>
            </ul>

            <v-table density="compact" class="text-caption">
              <thead>
                <tr>
                  <th>{{ $t('imports.col_header', 'Column Header') }}</th>
                  <th>{{ $t('imports.col_type', 'Type') }}</th>
                  <th>{{ $t('imports.col_required', 'Required') }}</th>
                  <th>{{ $t('imports.col_default', 'Default') }}</th>
                  <th>{{ $t('imports.col_notes', 'Notes') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="col in activeSchema.columns" :key="col.field">
                  <td class="font-weight-bold">{{ col.header }}</td>
                  <td>{{ col.type }}</td>
                  <td :class="String(col.required).startsWith('Yes') ? 'text-error font-weight-bold' : ''">
                    {{ col.required }}
                  </td>
                  <td>{{ col.defaultVal }}</td>
                  <td>{{ col.notes }}</td>
                </tr>
              </tbody>
            </v-table>
          </v-sheet>
        </v-expand-transition>

        <v-divider class="my-4" />
        <!-- Input Configurations Row -->
        <v-row no-gutters class="ga-3">
          <v-col cols="12">
            <v-file-input
              v-model="csv_upload"
              show-size
              :loading="parsing"
              :label="$t('imports.xlsx_or_csv_label', 'Select Excel (.xlsx) or CSV (.csv) File')"
              accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              prepend-icon="mdi-file-excel-outline"
              :rules="[requiredRule]"
              @update:model-value="handleFileSelected"
            />
          </v-col>

          <v-col v-if="parsedPreview" cols="12">
            <v-alert type="info" variant="tonal" density="compact">
              Detected worksheet <strong>{{ parsedPreview.sheetName }}</strong> with
              <strong>{{ parsedPreview.dataRowCount }}</strong> data row(s) and
              <strong>{{ parsedPreview.headers.length }}</strong> column(s).
            </v-alert>
          </v-col>

          <v-col cols="12">
            <v-select
              v-model="import_type"
              :items="datasets[props.dataset]?.import_types || []"
              item-title="title"
              item-value="value"
              :label="$t('imports.import_strategy_label')"
              :readonly="datasets[props.dataset]?.import_types?.length === 1"
              :hint="strategyHint"
              persistent-hint
              :rules="[requiredRule]"
            />
          </v-col>
        </v-row>

        <StatusAlerts v-model:failure="failure" mode="modal" />
      </v-container>
      <button type="submit" class="d-none" aria-hidden="true"></button>
    </v-form>

    <template #actions>
      <v-spacer />
      <v-btn
        color="primary"
        variant="flat"
        :loading="importing"
        :disabled="parsing || !preparedFile"
        @click="runImport"
      >
        {{ $t('imports.run_import') }}
      </v-btn>
      <v-btn variant="text" @click="emit('close')">
        {{ $t('common.cancel') }}
      </v-btn>
    </template>
  </BaseDialogLayout>
</template>

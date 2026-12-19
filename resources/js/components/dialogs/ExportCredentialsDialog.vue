<!-- components/dialogs/ExportCredentialsDialog.vue -->
<script setup>
import { ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import BaseDialogLayout from '@/components/dialogs/BaseDialogLayout.vue';

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  isConsoAdmin: { type: Boolean, default: false },
  homeInstId: { type: Number, default: 0 },
  institutions: { type: Array, default: () => [] },
  groups: { type: Array, default: () => [] },
  selectedInstIds: { type: Array, default: () => [] },
  selectedGroupIds: { type: Array, default: () => [] },
  isConsoFilterActive: { type: Boolean, default: false },
  filteredRowCount: { type: Number, default: 0 },
  selectedRowCount: { type: Number, default: 0 },
  loading: { type: Boolean, default: false },
});

const emit = defineEmits(['update:modelValue', 'export']);

const { t } = useI18n();

const exportMode = ref('filtered'); // 'filtered' | 'setup'
const scopeType = ref('home'); // 'filtered' | 'home' | 'consortium' | 'institution' | 'group'
const selectedInstId = ref(null);
const selectedGroupId = ref(null);

const singleInstChoices = computed(() =>
  props.institutions.filter((i) => Number(i.id) > 1)
);

const activeFilterSummary = computed(() => {
  const parts = [];
  if (props.isConsoFilterActive) {
    parts.push('Consortium-Wide (ID 1)');
  }
  if (props.selectedInstIds.length > 0) {
    const names = props.selectedInstIds
      .map((id) => singleInstChoices.value.find((i) => Number(i.id) === Number(id))?.name || `#${id}`)
      .join(', ');
    parts.push(`Institutions: ${names}`);
  }
  if (props.selectedGroupIds.length > 0) {
    const names = props.selectedGroupIds
      .map((id) => props.groups.find((g) => Number(g.id) === Number(id))?.name || `#${id}`)
      .join(', ');
    parts.push(`Groups: ${names}`);
  }
  return parts.join(' • ');
});

const scopeOptions = computed(() => {
  const opts = [];
  if (activeFilterSummary.value) {
    opts.push({
      title: `${t('exports.scope_active_filters', 'Active Filter Selection')} (${activeFilterSummary.value})`,
      value: 'filtered',
    });
  }
  if (props.homeInstId > 1) {
    opts.push({
      title: t('imports.scope_home_inst', 'My Home Institution'),
      value: 'home',
    });
  }
  if (props.isConsoAdmin) {
    opts.push({
      title: t('imports.scope_consortium', 'Consortium-Wide (All Institutions)'),
      value: 'consortium',
    });
    if (props.groups.length > 0) {
      opts.push({
        title: t('imports.scope_group', 'Institution Group (Member Institutions)'),
        value: 'group',
      });
    }
  }
  if (singleInstChoices.value.length > 0) {
    opts.push({
      title: t('imports.scope_institution', 'Specific Institution'),
      value: 'institution',
    });
  }
  return opts;
});

const filteredRadioLabel = computed(() => {
  const countText =
    props.selectedRowCount > 0
      ? `${props.selectedRowCount} selected`
      : `${props.filteredRowCount} rows`;
  return `${t('exports.filtered_credentials', 'Current Filtered Credentials')} (${countText})`;
});

watch(
  () => props.modelValue,
  (isOpen) => {
    if (!isOpen) return;

    if (activeFilterSummary.value) {
      scopeType.value = 'filtered';
    } else if (props.isConsoFilterActive && props.isConsoAdmin) {
      scopeType.value = 'consortium';
    } else if (props.selectedInstIds.length === 1 && Number(props.selectedInstIds[0]) > 1) {
      scopeType.value = 'institution';
      selectedInstId.value = Number(props.selectedInstIds[0]);
    } else if (props.selectedGroupIds.length === 1 && props.isConsoAdmin) {
      scopeType.value = 'group';
      selectedGroupId.value = Number(props.selectedGroupIds[0]);
    } else if (props.homeInstId > 1) {
      scopeType.value = 'home';
      selectedInstId.value = Number(props.homeInstId);
    } else if (singleInstChoices.value.length > 0) {
      scopeType.value = 'institution';
      selectedInstId.value = Number(singleInstChoices.value[0].id);
    }

    if (!selectedInstId.value && singleInstChoices.value.length > 0) {
      selectedInstId.value = Number(singleInstChoices.value[0].id);
    }
    if (!selectedGroupId.value && props.groups.length > 0) {
      selectedGroupId.value = Number(props.groups[0].id);
    }

    exportMode.value = props.filteredRowCount === 0 ? 'setup' : 'filtered';
  }
);

function submitExport() {
  emit('export', {
    mode: exportMode.value,
    scopeType: scopeType.value,
    instId: selectedInstId.value,
    groupId: selectedGroupId.value,
  });
}
</script>

<template>
  <v-dialog
    :model-value="modelValue"
    max-width="560"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <BaseDialogLayout @close="emit('update:modelValue', false)">
      <template #title>
        {{ $t('exports.credentials_title', 'Export Credentials / Setup Sheet (.xlsx)') }}
      </template>

      <v-radio-group v-model="exportMode" class="mt-1">
        <v-radio value="filtered" :label="filteredRadioLabel" />
        <v-radio
          value="setup"
          :label="$t('exports.all_platforms_setup', 'All Active Platforms — Onboarding Setup Sheet')"
        />
      </v-radio-group>

      <div v-if="exportMode === 'setup'" class="ps-7 mt-1">
        <div class="text-caption text-medium-emphasis mb-3">
          {{
            $t(
              'exports.setup_scope_hint',
              'Generates one row per active platform for the selected institution(s) or group with supported reports (Y) and required credential slots marked.'
            )
          }}
        </div>

        <v-select
          v-model="scopeType"
          :items="scopeOptions"
          item-title="title"
          item-value="value"
          :label="$t('imports.setup_scope_label', 'Target Scope')"
          density="compact"
          class="mb-3"
        />

        <v-autocomplete
          v-if="scopeType === 'group'"
          v-model="selectedGroupId"
          :items="groups"
          item-title="name"
          item-value="id"
          :label="$t('fields.institution_group', 'Institution Group')"
          density="compact"
        />

        <v-autocomplete
          v-if="scopeType === 'institution'"
          v-model="selectedInstId"
          :items="singleInstChoices"
          item-title="name"
          item-value="id"
          :label="$t('fields.institution', 'Institution')"
          density="compact"
        />
      </div>

      <template #actions>
        <v-spacer />
        <v-btn
          color="primary"
          variant="flat"
          prepend-icon="mdi-microsoft-excel"
          :loading="loading"
          @click="submitExport"
        >
          {{ $t('common.export', 'Export') }}
        </v-btn>
        <v-btn variant="text" @click="emit('update:modelValue', false)">
          {{ $t('common.cancel') }}
        </v-btn>
      </template>
    </BaseDialogLayout>
  </v-dialog>
</template>

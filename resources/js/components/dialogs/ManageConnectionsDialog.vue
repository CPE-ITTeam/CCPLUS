<!-- resources/js/components/dialogs/ManageConnectionsDialog.vue -->
<script setup>
import { onMounted, onBeforeUnmount, inject, ref, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAuthStore } from '@/stores/useAuthStore.js';
import MultiSelectCombobox from '@/components/ui/MultiSelectCombobox.vue';
import InstitutionScopeSwitch from '@/components/ui/InstitutionScopeSwitch.vue';

const { t } = useI18n();
const authStore = useAuthStore();
const is_conso_admin = authStore.is_conso_admin;

const SCOPE_STORAGE_KEY = 'ccplus_last_add_connection_scope';

function getLastAddScope() {
  try {
    const raw = sessionStorage.getItem(SCOPE_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return {
    consoEnabled: false,
    useInstGroups: null,
    instIds: [],
    groupIds: [],
  };
}

function saveLastAddScope(scope) {
  try {
    sessionStorage.setItem(SCOPE_STORAGE_KEY, JSON.stringify(scope));
  } catch {}
}

const props = defineProps({
  item: { type: Object, required: true },
  options: { type: Object, required: true },
});

const emit = defineEmits(['submit', 'delete', 'cancel']);

const dialogFooterTarget = inject('dialogFooterTarget', null);
const setHasTeleportedActions = inject('setHasTeleportedActions', null);
const isTeleportReady = ref(false);

const formRef = ref(null);
const consoEnabled = ref(false);
const useInstGroups = ref(true);
const selectedInstIds = ref([]);
const selectedGroupIds = ref([]);
const reportOptions = ref([]);
const selectedPlatform = ref(null);
const selectedReports = ref([]);
const mutableItem = { ...props.item, flags: { ...props.item.flags } };

const instOptions = computed(() =>
  (props.options.institutions || []).filter((inst) => inst.id > 1)
);
const groupOptions = computed(() => props.options.groups || []);
const hasGroups = computed(() => groupOptions.value.length > 0);

const requiredRule = (v) =>
  (Array.isArray(v) ? v.length > 0 : !!v) || t('validation.field_required');

const isReportDisabled = computed(() => !selectedPlatform.value);
const isScopeDisabled = computed(() => false);

function onConsoSwitchChange(enabled) {
  if (enabled) {
    selectedInstIds.value = [];
    selectedGroupIds.value = [];
  } else {
    useInstGroups.value = hasGroups.value;
  }
}

function onScopeModeChange(isGroups) {
  if (isGroups) {
    selectedInstIds.value = [];
  } else {
    selectedGroupIds.value = [];
  }
}

function resetForm() {
  if (props.item.type === 'Add') {
    const saved = getLastAddScope();
    consoEnabled.value = saved.consoEnabled;
    useInstGroups.value =
      saved.useInstGroups !== null ? saved.useInstGroups : hasGroups.value;
    selectedInstIds.value = [...(saved.instIds || [])];
    selectedGroupIds.value = [...(saved.groupIds || [])];
    selectedReports.value = [];
    selectedPlatform.value = null;
    reportOptions.value = [];
    return;
  }

  consoEnabled.value = Boolean(props.item.flags?.conso);
  if (consoEnabled.value) {
    useInstGroups.value = hasGroups.value;
    selectedInstIds.value = [];
    selectedGroupIds.value = [];
  } else {
    selectedInstIds.value = [...(props.item.flags?.insts || [])];
    selectedGroupIds.value = [...(props.item.flags?.groups || [])];
    if (selectedGroupIds.value.length > 0) {
      useInstGroups.value = true;
    } else if (selectedInstIds.value.length > 0) {
      useInstGroups.value = false;
    } else {
      useInstGroups.value = hasGroups.value;
    }
  }
}

function updatePlatform(plat) {
  selectedReports.value = [];
  mutableItem.rept = '';
  mutableItem.repts = [];
  if (!plat) {
    reportOptions.value = [];
    return;
  }
  mutableItem.id = plat.id;

  const allRptNames = (props.options.reports || []).map((rpt) => rpt.name);
  if (Array.isArray(plat.reports) && plat.reports.length > 0) {
    reportOptions.value = (props.options.reports || [])
      .filter((rpt) => plat.reports.includes(rpt.id))
      .map((rpt) => rpt.name);
  } else {
    const availFromFlags = ['PR', 'DR', 'TR', 'IR'].filter(
      (key) => plat[key] && typeof plat[key] === 'object' && plat[key].available !== false
    );
    reportOptions.value = availFromFlags.length > 0 ? availFromFlags : allRptNames;
  }

  // Pre-select all available reports from the platform definition
  selectedReports.value = [...reportOptions.value];
  mutableItem.repts = [...selectedReports.value];
  mutableItem.rept = selectedReports.value[0] || '';

  // Restore last-chosen institution/group scope for Add mode
  const saved = getLastAddScope();
  consoEnabled.value = saved.consoEnabled;
  useInstGroups.value =
    saved.useInstGroups !== null ? saved.useInstGroups : hasGroups.value;
  selectedInstIds.value = [...(saved.instIds || [])];
  selectedGroupIds.value = [...(saved.groupIds || [])];
}

function updateReports(names) {
  const list = Array.isArray(names) ? names : names ? [names] : [];
  mutableItem.repts = list;
  mutableItem.rept = list[0] || '';

  if (list.length !== 1 || !selectedPlatform.value) return;

  const name = list[0];
  const instKey = `${name.toLowerCase()}_insts`;
  const platInsts = selectedPlatform.value[instKey] || [];
  if (platInsts.includes(1)) {
    consoEnabled.value = true;
    useInstGroups.value = hasGroups.value;
    selectedInstIds.value = [];
    selectedGroupIds.value = [];
    return;
  }

  consoEnabled.value = false;
  selectedInstIds.value = instOptions.value
    .filter((inst) => platInsts.includes(inst.id))
    .map((inst) => inst.id);

  const groupKey = `${name.toLowerCase()}_groups`;
  const platGroups = selectedPlatform.value[groupKey] || [];
  selectedGroupIds.value = groupOptions.value
    .filter((grp) => platGroups.includes(grp.id))
    .map((grp) => grp.id);

  if (selectedGroupIds.value.length > 0) {
    useInstGroups.value = true;
  } else if (selectedInstIds.value.length > 0) {
    useInstGroups.value = false;
  } else {
    useInstGroups.value = hasGroups.value;
  }
}

async function submitForm() {
  if (formRef.value) {
    const { valid } = await formRef.value.validate();
    if (!valid) return;
  }
  mutableItem.flags.conso = consoEnabled.value;
  mutableItem.flags.insts = consoEnabled.value || useInstGroups.value ? [] : [...selectedInstIds.value];
  mutableItem.flags.groups = consoEnabled.value || !useInstGroups.value ? [] : [...selectedGroupIds.value];

  if (props.item.type === 'Add') {
    saveLastAddScope({
      consoEnabled: consoEnabled.value,
      useInstGroups: useInstGroups.value,
      instIds: [...selectedInstIds.value],
      groupIds: [...selectedGroupIds.value],
    });
  }

  emit('submit', mutableItem);
}

const hasActiveConnection = computed(() =>
  Boolean(
    consoEnabled.value ||
      selectedInstIds.value.length > 0 ||
      selectedGroupIds.value.length > 0 ||
      props.item.flags?.conso ||
      (props.item.flags?.insts || []).length > 0 ||
      (props.item.flags?.groups || []).length > 0
  )
);

function deleteConnection() {
  emit('delete', mutableItem);
}

onMounted(() => {
  resetForm();
  if (dialogFooterTarget?.value) {
    isTeleportReady.value = true;
    setHasTeleportedActions?.(true);
  }
});

onBeforeUnmount(() => {
  setHasTeleportedActions?.(false);
});
</script>


<template>
  <v-form ref="formRef" @submit.prevent="submitForm">
    <div class="d-flex flex-column ga-3">
      <v-switch
 v-if="is_conso_admin"
 v-model="consoEnabled"
 :label="$t('connections.enable_for_consortium')"
 class="px-0"
 @update:model-value="onConsoSwitchChange"
 />

      <v-autocomplete
        v-if="props.item.type === 'Add'"
        v-model="selectedPlatform"
        :items="props.item.connections"
        :label="$t('fields.platform')"
        return-object
        item-title="platform"
        item-value="id"
        :rules="[requiredRule]"
        @update:model-value="updatePlatform"
      />

      <v-select
        v-if="props.item.type === 'Add'"
        v-model="selectedReports"
        :items="reportOptions"
        :label="$t('connections.report_to_connect')"
        :disabled="isReportDisabled"
        :rules="[requiredRule]"
        multiple
        chips
        closable-chips
        @update:model-value="updateReports"
      />

      <template v-if="!consoEnabled">
        <InstitutionScopeSwitch
          v-if="instOptions.length > 0 && groupOptions.length > 0"
          v-model="useInstGroups"
          :disabled="isScopeDisabled"
          class="px-0 mb-n2"
          @update:model-value="onScopeModeChange"
        />

        <MultiSelectCombobox
          v-if="!useInstGroups && instOptions.length > 0"
          v-model="selectedInstIds"
          :items="instOptions"
          :label="$t('connections.enable_institutions')"
          :disabled="isScopeDisabled"
          item-title="name"
          item-value="id"
        />

        <MultiSelectCombobox
          v-else-if="groupOptions.length > 0"
          v-model="selectedGroupIds"
          :items="groupOptions"
          :label="$t('connections.enable_groups')"
          :disabled="isScopeDisabled"
          group-by="type_name"
          item-title="name"
          item-value="id"
        />
      </template>
    </div>

    <Teleport v-if="isTeleportReady && dialogFooterTarget" :to="dialogFooterTarget">
      <v-btn
        v-if="props.item.type === 'Edit' && hasActiveConnection"
        variant="tonal"
        color="error"
        prepend-icon="mdi-delete-outline"
        @click="deleteConnection"
      >
        {{ $t('common.delete', 'Delete') }}
      </v-btn>
      <v-spacer />
      <v-btn variant="tonal" color="secondary" @click="emit('cancel')">
        {{ $t('common.cancel', 'Cancel') }}
      </v-btn>
      <v-btn color="primary" class="px-6" @click="submitForm">
        {{ $t('common.save', 'Save') }}
      </v-btn>
    </Teleport>

    <div v-else class="d-flex align-center ga-2 mt-6">
      <v-btn
        v-if="props.item.type === 'Edit' && hasActiveConnection"
        variant="tonal"
        color="error"
        prepend-icon="mdi-delete-outline"
        @click="deleteConnection"
      >
        {{ $t('common.delete', 'Delete') }}
      </v-btn>
      <v-spacer />
      <v-btn variant="tonal" color="secondary" @click="emit('cancel')">
        {{ $t('common.cancel', 'Cancel') }}
      </v-btn>
      <v-btn type="submit" color="primary" class="px-6">
        {{ $t('common.save', 'Save') }}
      </v-btn>
    </div>

  </v-form>
</template>

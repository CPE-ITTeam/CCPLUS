<!-- components/forms/CredentialsForm.vue -->
<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import api from '@/services/api.js';
import { useDialogForm } from '@/composables/forms/useDialogForm.js';
import DialogFormActions from '@/components/forms/DialogFormActions.vue';
import StatusAlerts from '@/components/ui/StatusAlerts.vue';

const { t } = useI18n();

const props = defineProps({
  initialValues: {
    validator: (value) => {
      const isString = typeof value === 'string';
      const isObject = typeof value === 'object' && value !== null;
      return isString || isObject;
    },
  },
  schema: { type: Object, required: true },
});

const emit = defineEmits(['submit', 'cancel']);

const {
  formRef,
  isEdit,
  requiredRule,
  validateForm,
  dialogFooterTarget,
  isTeleportReady,
} = useDialogForm(props.schema);

const formValues = reactive(
  typeof props.initialValues === 'object' && props.initialValues !== null
    ? { ...props.initialValues }
    : {}
);

const instOptions = ref([]);
const platOptions = ref([]);
const unsetPlatIds = ref(null);
const unsetInstIds = ref(null);
const loadingUnset = ref(false);

const success = ref('');
const failure = ref('');
const showTest = ref(false);
const testingType = ref('');
const testData = ref([]);
const testStatus = ref('');
const testPassed = ref(null);

const allConnectors = computed(() => props.schema.options?.all_connectors || []);
const allPlatforms = computed(() => props.schema.options?.platforms || []);
const allInstitutions = computed(() => props.schema.options?.institutions || []);

const fieldColsMap = computed(() => {
  const map = {};
  (props.schema.fields || []).forEach((f) => {
    if (f.cols) map[f.name] = f.cols;
  });
  return map;
});

const curPlatform = computed(() => {
  return Number(formValues.prov_id) > 0
    ? allPlatforms.value.find((p) => Number(p.id) === Number(formValues.prov_id)) || null
    : null;
});

const requiredCnx = computed(() => {
  const map = {};
  allConnectors.value.forEach((cnx) => {
    map[cnx.name] = false;
  });
  if (!curPlatform.value || !curPlatform.value.connectors) return map;
  return { ...map, ...curPlatform.value.connectors };
});

const visibleConnectors = computed(() =>
  allConnectors.value.filter((cnx) => Boolean(requiredCnx.value[cnx.name]))
);

const filteredInstOptions = computed(() => {
  if (isEdit.value || !Array.isArray(unsetInstIds.value)) {
    return instOptions.value;
  }
  const allowed = new Set(unsetInstIds.value.map(Number));
  return instOptions.value.filter((i) => allowed.has(Number(i.id)));
});

const filteredPlatOptions = computed(() => {
  if (isEdit.value || !Array.isArray(unsetPlatIds.value)) {
    return platOptions.value;
  }
  const allowed = new Set(unsetPlatIds.value.map(Number));
  return platOptions.value.filter((p) => allowed.has(Number(p.id)));
});

function clearPlaceholderMarker(fieldName) {
  if (formValues[fieldName] === '-required-') {
    formValues[fieldName] = '';
  }
}

watch(
  () => formValues.prov_id,
  async (newProvId) => {
    allConnectors.value.forEach((cnx) => {
      if (formValues[cnx.name] === undefined) {
        formValues[cnx.name] = '';
      }
    });

    if (isEdit.value) return;
    formValues.inst_id = null;
    if (!newProvId) {
      unsetInstIds.value = null;
      return;
    }
    loadingUnset.value = true;
    try {
      const res = await api.post('/api/credentials/unset', { plat_id: newProvId });
      const data = res?.data ?? res;
      if (data?.result && Array.isArray(data.unset_ids)) {
        unsetInstIds.value = data.unset_ids;
      }
    } catch (e) {
      console.error('Error fetching unset institutions:', e);
    } finally {
      loadingUnset.value = false;
    }
  }
);

async function testSettings(type) {
  failure.value = '';
  success.value = '';
  testData.value = [];
  testStatus.value = '';
  testPassed.value = null;
  testingType.value = type;
  showTest.value = true;

  const testArgs = { type, prov_id: formValues.prov_id };
  allConnectors.value.forEach((cnx) => {
    if (requiredCnx.value[cnx.name]) {
      testArgs[cnx.name] = formValues[cnx.name] === '-required-' ? '' : formValues[cnx.name];
    }
  });

  try {
    const res = await api.post('/api/credentials/test', testArgs);
    const data = res?.data ?? res;
    testPassed.value = Boolean(data?.result);
    testStatus.value = data?.msg || '';
    const rows = Array.isArray(data?.rows)
      ? data.rows
      : data?.rows
        ? [String(data.rows)]
        : [];
    testData.value = rows.length > 0 ? rows : [data?.result ? 'OK' : 'Test Failed'];
  } catch (e) {
    testPassed.value = false;
    testStatus.value = t('credentials.status_request_failed');
    testData.value = [e?.response?.data?.msg || e.message || 'Test Failed'];
  } finally {
    testingType.value = '';
  }
}

async function submitForm() {
  if (!(await validateForm())) return;
  emit('submit', { ...formValues });
}

onMounted(() => {
  allConnectors.value.forEach((cnx) => {
    if (formValues[cnx.name] === undefined) {
      formValues[cnx.name] = '';
    }
  });

  if (isEdit.value) {
    instOptions.value = allInstitutions.value.filter(
      (inst) => Number(inst.id) === Number(formValues.inst_id)
    );
    platOptions.value = allPlatforms.value.filter(
      (plat) => Number(plat.id) === Number(formValues.prov_id)
    );
  } else {
    instOptions.value = [...allInstitutions.value];
    platOptions.value = [...allPlatforms.value];
    if (platOptions.value.length === 1 && !formValues.prov_id) {
      formValues.prov_id = platOptions.value[0].id;
    }
    if (instOptions.value.length === 1 && !formValues.inst_id) {
      formValues.inst_id = instOptions.value[0].id;
    }
  }
});
</script>

<template>
  <v-form ref="formRef" @submit.prevent="submitForm">
    <div class="d-flex flex-column ga-3">
      <!-- 1. Platform (First) -->
      <div>
        <v-sheet v-if="isEdit || platOptions.length === 1" border rounded="lg" class="pa-3 bg-grey-lighten-5">
          <div class="text-caption text-medium-emphasis">
            {{ $t('fields.platform') }}
          </div>
          <div class="text-subtitle-1 font-weight-semibold">
            {{ platOptions[0]?.name || formValues.platform }}
          </div>
        </v-sheet>
        <v-autocomplete
          v-else
          v-model="formValues.prov_id"
          :items="filteredPlatOptions"
          :label="$t('fields.platform')"
          :loading="loadingUnset"
          :rules="[requiredRule]"
          item-title="name"
          item-value="id"
          hide-details="auto"
        />

        <!-- Platform Service URL Hint -->
        <div
          v-if="curPlatform?.service_url || formValues.service_url"
          class="text-caption text-medium-emphasis mt-1 d-flex align-center ga-1"
        >
          <v-icon size="15" color="primary">mdi-link-variant</v-icon>
          <span class="text-truncate">{{ curPlatform?.service_url || formValues.service_url }}</span>
        </div>
      </div>

      <!-- 2. Institution (Second — disabled until Platform is chosen in Add mode) -->
      <div>
        <v-sheet v-if="isEdit || instOptions.length === 1" border rounded="lg" class="pa-3 bg-grey-lighten-5">
          <div class="text-caption text-medium-emphasis">
            {{ $t('fields.institution') }}
          </div>
          <div class="text-subtitle-1 font-weight-semibold">
            {{ instOptions[0]?.name || formValues.institution }}
          </div>
        </v-sheet>
        <v-autocomplete
          v-else
          v-model="formValues.inst_id"
          :items="filteredInstOptions"
          :label="$t('fields.institution')"
          :disabled="!formValues.prov_id"
          :loading="loadingUnset"
          :rules="[requiredRule]"
          item-title="name"
          item-value="id"
          hide-details="auto"
        />
      </div>

      <!-- 3. Dynamic Platform Connector Fields -->
      <template v-if="Number(formValues.prov_id) > 0">
        <v-row v-if="visibleConnectors.length > 0" density="compact">
          <v-col
            v-for="cnx in visibleConnectors"
            :key="cnx.id || cnx.name"
            cols="12"
            :sm="fieldColsMap[cnx.name] || (visibleConnectors.length > 1 ? 6 : 12)"
          >
            <v-text-field
              :id="cnx.name"
              v-model="formValues[cnx.name]"
              :label="cnx.label"
              :placeholder="$t('credentials.leave_blank_placeholder')"
              persistent-placeholder
              @focus="clearPlaceholderMarker(cnx.name)"
            />
          </v-col>
        </v-row>

        <v-alert v-else type="info" variant="tonal">
          {{ $t('credentials.no_connectors_required') }}
        </v-alert>
      </template>

      <StatusAlerts v-model:success="success" v-model:failure="failure" mode="modal" />

      <!-- Test Output Panel -->
      <v-sheet v-if="showTest" border rounded="lg" class="pa-3 bg-grey-lighten-5">
        <div class="d-flex align-center justify-space-between mb-2">
          <div class="d-flex align-center ga-2">
            <v-progress-circular v-if="testingType !== ''" indeterminate size="18" width="2" color="primary" />
            <v-icon v-else-if="testPassed === true" color="success" size="20">
              mdi-check-circle-outline
            </v-icon>
            <v-icon v-else-if="testPassed === false" color="error" size="20">
              mdi-alert-circle-outline
            </v-icon>
            <span class="text-subtitle-2 font-weight-semibold">
              {{ testingType !== '' ? $t('common.working') : testStatus }}
            </span>
          </div>
          <v-btn icon="mdi-close" size="x-small" variant="text" @click="showTest = false" />
        </div>

        <pre
          v-if="testData.length > 0"
          class="text-caption overflow-auto pa-2 rounded bg-surface border"
          style="max-height: 220px; white-space: pre-wrap; word-break: break-all;"
        >{{ testData.join('\n') }}</pre>
      </v-sheet>
    </div>

    <DialogFormActions
      :target="dialogFooterTarget"
      :teleported="isTeleportReady"
      @submit="submitForm"
      @cancel="emit('cancel')"
    >
      <template v-if="formValues.inst_id != null && formValues.prov_id != null" #left>
        <div class="d-flex flex-wrap align-center ga-2">
          <v-btn
            color="info"
            variant="tonal"
            prepend-icon="mdi-heart-pulse"
            :loading="testingType === 'status'"
            :disabled="testingType !== '' && testingType !== 'status'"
            @click="testSettings('status')"
          >
            {{ $t('credentials.service_status') }}
          </v-btn>
          <v-btn
            color="info"
            variant="tonal"
            prepend-icon="mdi-connection"
            :loading="testingType === 'test'"
            :disabled="testingType !== '' && testingType !== 'test'"
            @click="testSettings('test')"
          >
            {{ $t('credentials.test_credentials') }}
          </v-btn>
        </div>
      </template>
    </DialogFormActions>
  </v-form>
</template>

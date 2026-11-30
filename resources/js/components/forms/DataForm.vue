<!-- components/forms/DataForm.vue -->
<script setup>
import { computed, ref, reactive, onMounted, onUnmounted, inject } from 'vue';
import { useAuthStore } from '@/stores/useAuthStore.js';
import { useCCPlusStore } from '@/stores/useCCPlusStore.js';
import ToggleIcon from '@/components/ui/ToggleIcon.vue';
import MultiSelectCombobox from '@/components/ui/MultiSelectCombobox.vue';
import { isFieldVisible, isFieldEditable } from '@/config/dataTableConfig.js';
import { useI18n } from 'vue-i18n';
import StatusAlerts from '@/components/ui/StatusAlerts.vue';
import ThemeCell from '@/components/tables/cells/ThemeCell.vue';


const { t } = useI18n();
const ccPlusStore = useCCPlusStore();

const props = defineProps({
  initialValues: {
    validator: (value) => {
      const isString = typeof value === 'string';
      const isObject = typeof value === 'object' && value !== null;
      if (!isString && !isObject) {
        console.warn('Invalid prop: "initialValues" must be a string or an object.');
      }
      return isString || isObject;
    },
  },
  schema: { type: Object, required: true },
});

const emit = defineEmits(['submit', 'cancel']);

const dialogFooterTarget = inject('dialogFooterTarget', null);
const setHasTeleportedActions = inject('setHasTeleportedActions', null);

const { ccPost } = useAuthStore();
const formRef = ref();

const pw_show = ref(false);
const pwc_show = ref(false);
const requiredRule = (v) => !!v || t('validation.field_required');
const emailRule = (v) => {
  if (!v) return true;
  const val = String(v).trim();
  if (val === 'Administrator' || val === 'ServerAdmin') return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val) || t('validation.email');
};
const opType = ref(props.schema.type);
const consoFlag = ref(false);

const dialog_error = ref('');
const dialog_success = ref('');

function clearAlerts() {
  dialog_error.value = '';
  dialog_success.value = '';
  if (ccPlusStore) {
    ccPlusStore.tableErrorMessage = '';
    ccPlusStore.tableSuccessMessage = '';
  }
}

const m_schema = reactive(JSON.parse(JSON.stringify(props.schema)));

const normalizedSource =
  typeof props.initialValues === 'string'
    ? { value: props.initialValues }
    : { ...props.initialValues };

Object.keys(normalizedSource).forEach((key) => {
  const propertyPayload = normalizedSource[key];
  if (Array.isArray(propertyPayload)) {
    normalizedSource[key] = propertyPayload.map((entry) =>
      entry && typeof entry === 'object' && 'id' in entry ? entry.id : entry
    );
  } else if (
    propertyPayload &&
    typeof propertyPayload === 'object' &&
    'id' in propertyPayload
  ) {
    normalizedSource[key] = propertyPayload.id;
  }
});


const formValues = reactive(normalizedSource);

const mainFields = computed(() =>
  m_schema.fields.filter((f) => f.name !== 'status')
);

const statusField = computed(() =>
  m_schema.fields.find((f) => f.name === 'status') || null
);

const showBottomStatus = computed(
  () => Boolean(statusField.value && isFieldVisible(statusField.value, opType.value))
);

const canEditStatus = computed(
  () => Boolean(statusField.value && isFieldEditable(statusField.value, opType.value))
);

const isStatusActive = computed(() => {
  const val = formValues.status;
  return val === 'Active' || val === true || val === 1 || val === '1';
});

function toggleBottomStatus(checked) {
  formValues.status = checked ? 'Active' : 'Inactive';
  if ('is_active' in formValues) {
    formValues.is_active = checked ? 1 : 0;
  }
}

const showConfirm = computed(() => {
  const passwordKey = Object.keys(formValues).find(
    (key) => key === 'password' || key === 'admin_pass'
  );
  if (passwordKey && formValues[passwordKey] !== null) {
    return formValues[passwordKey].length > 0;
  }
  return false;
});

function isToggleField(field) {
  return (
    field.type === 'toggle' ||
    typeof formValues[field.name] === 'boolean' ||
    isComplexToggle(formValues[field.name])
  );
}

function isComplexToggle(value) {
  return (
    typeof value === 'object' &&
    value !== null &&
    'available' in value &&
    'requested' in value &&
    'conso' in value
  );
}

function isToggleEditable(value) {
  if (isComplexToggle(value)) {
    return !value.conso && value.available;
  }
  return true;
}

function toggleChanged(fieldName) {
  if (fieldName == 'conso') {
    consoFlag.value = !consoFlag.value;
    let _idx = m_schema.fields.findIndex((f) => f.name == 'institution');
    if (_idx >= 0) m_schema.fields[_idx]['visible'] = !consoFlag.value;
    if (typeof formValues['institution'] != 'undefined')
      formValues['institution'] = consoFlag.value ? 1 : null;
    _idx = m_schema.fields.findIndex((f) => f.name == 'group');
    if (_idx >= 0) m_schema.fields[_idx]['visible'] = !consoFlag.value;
    if (typeof formValues['group'] != 'undefined') formValues['group'] = null;
  } else if (
    fieldName == 'PR' ||
    fieldName == 'DR' ||
    fieldName == 'TR' ||
    fieldName == 'IR'
  ) {
    if (typeof formValues[fieldName] == 'undefined') return;
    if (formValues[fieldName]['conso']) return;
    if (typeof formValues['inst_id'] != 'undefined') {
      if (
        typeof formValues[fieldName]['insts'] != 'undefined' &&
        typeof formValues[fieldName]['requested'] != 'undefined'
      ) {
        let ridx = formValues[fieldName]['insts'].findIndex(
          (ii) => ii.id == formValues['inst_id']
        );
        if (ridx >= 0) {
          formValues[fieldName]['insts'].splice(ridx, 1);
        } else {
          formValues[fieldName]['insts'].push(formValues['inst_id']);
        }
        formValues[fieldName]['requested'] = !formValues[fieldName]['requested'];
      }
    }
  }
}

async function selectChanged(fieldName) {
  if (m_schema.dataset == 'credentials') {
    if (fieldName == 'institutions' || fieldName == 'platforms') {
      let optionsKey = fieldName == 'platforms' ? 'institutions' : 'platforms';
      let arg =
        fieldName == 'platforms'
          ? { plat_id: formValues['platforms'] }
          : { inst_id: formValues['institutions'] };
      const response = await ccPost('/api/credentials/unset', arg);
      if (response.result) {
        m_schema.options[optionsKey] = props.schema.options[optionsKey].filter((opt) =>
          response.unset_ids.includes(opt.id)
        );
      }
    }
  }
  if (fieldName == 'institution') {
    let _idx = m_schema.fields.findIndex((f) => f.name == 'group');
    if (_idx >= 0) m_schema.fields[_idx]['visible'] = false;
    if (typeof formValues['group'] != 'undefined') formValues['group'] = null;
  } else if (fieldName == 'institutions') {
    let _idx = m_schema.fields.findIndex((f) => f.name == 'inst_id');
    if (_idx >= 0) formValues['inst_id'] = formValues['institutions'];
  } else if (fieldName == 'platforms') {
    let _idx = m_schema.fields.findIndex((f) => f.name == 'prov_id');
    if (_idx >= 0) formValues['prov_id'] = formValues['platforms'];
  } else if (fieldName == 'group') {
    let _idx = m_schema.fields.findIndex((f) => f.name == 'institution');
    if (_idx >= 0) m_schema.fields[_idx]['visible'] = false;
    if (typeof formValues['institution'] != 'undefined')
      formValues['institution'] = null;
  } else {
    let _cf = fieldName + '_id';
    let _ci = m_schema.fields.findIndex((f) => f.name == _cf);
    if (_ci >= 0) {
      let emittedValue = formValues[fieldName];
      if (emittedValue && typeof emittedValue === 'object' && 'id' in emittedValue) {
        formValues[_cf] = emittedValue.id;
      } else {
        formValues[_cf] = emittedValue;
      }
    }
  }
}

async function submitForm() {
  let i_idx = m_schema.fields.findIndex((f) => f.name == 'inst_id');
  if (
    i_idx > 0 &&
    typeof formValues['institutions'] != 'undefined' &&
    !Array.isArray(formValues['institutions'])
  ) {
    formValues['inst_id'] = formValues['institutions'];
  }
  let p_idx = m_schema.fields.findIndex((f) => f.name == 'prov_id');
  if (
    p_idx > 0 &&
    typeof formValues['platforms'] != 'undefined' &&
    !Array.isArray(formValues['platforms'])
  ) {
    formValues['prov_id'] = formValues['platforms'];
  }

  m_schema.fields.forEach((fld) => {
    if (fld.filterCol && typeof formValues[fld.name] !== 'undefined') {
      const val = formValues[fld.name];
      if (Array.isArray(val)) {
        formValues[fld.filterCol] = val;
      } else if (
        typeof val === 'number' ||
        (typeof val === 'string' && val !== '' && !isNaN(Number(val)))
      ) {
        formValues[fld.filterCol] = Number(val);
      }
    }
  });

  if (formRef.value) {
    const { valid } = await formRef.value.validate();
    if (valid) {
      clearAlerts();
      emit('submit', formValues);
    }
  }
}

onMounted(() => {
  clearAlerts();
  setHasTeleportedActions?.(true);
  m_schema.fields.forEach((fld) => {
    if (
      fld.type == 'select' &&
      typeof m_schema.options[fld.name] != 'undefined' &&
      typeof formValues[fld.name] != 'undefined'
    ) {
      if (fld.name == 'role') {
        let _options = m_schema.options.role.filter(
          (opt) => !opt.includes('Consortium')
        );
        m_schema.options.role = [..._options];
      }
      if (m_schema.options[fld.name].length == 1) {
        formValues[fld.name] = m_schema.options[fld.name][0][fld.optVal];
        if (
          fld.name == 'institutions' &&
          typeof formValues['inst_id'] != 'undefined'
        ) {
          formValues['inst_id'] = formValues['institutions'];
        }
        if (
          fld.name == 'platforms' &&
          typeof formValues['prov_id'] != 'undefined'
        ) {
          formValues['prov_id'] = formValues['platforms'];
        }
        if (fld.name == 'types' && typeof formValues['type_id'] != 'undefined') {
          formValues['types'] = formValues['type_id'];
        }
      }
    }
  });
});

onUnmounted(() => {
  setHasTeleportedActions?.(false);
});
</script>

<template>
  <div>
    <v-form v-if="m_schema.fields.length" ref="formRef" @submit.prevent="submitForm">
      <v-row dense>
        <!-- Dynamic Form Fields Loop (excluding status, rendered at bottom) -->
        <template v-for="field in mainFields" :key="field.name">
          <!-- FORCE LINE BREAK -->
          <v-col v-if="field.breakBefore" cols="12" class="pa-0" />

          <!-- UNIFIED VISIBILITY & EDITABILITY -->
          <v-col v-if="isFieldVisible(field, opType)" cols="12" :sm="field.cols || 12">
            <!-- Read-only text mode when field is not editable in current opType -->
            <div v-if="!isFieldEditable(field, opType) || field.renderAsText" class="text-body-1 py-1">
              <strong>{{ field.label }}:</strong> &nbsp;
              <span class="text-medium-emphasis">
                {{
                  formValues[field.name] && typeof formValues[field.name] === 'object'
                    ? formValues[field.name][field.optTxt] ||
                      formValues[field.name].name ||
                      formValues[field.name]
                    : formValues[field.name]
                }}
              </span>
            </div>

            <div
              v-else-if="
                opType == 'Add' &&
                m_schema.dataset == 'credentials' &&
                (field.name == 'institutions' || field.name == 'platforms') &&
                m_schema.options[field.name].length == 0
              "
              class="text-body-1 py-1"
            >
              <strong>{{ field.label }}:</strong> &nbsp;
              <span class="text-medium-emphasis">
                {{ $t('tables.no_items_can_be_added', { items: field.label.toLowerCase() }) }}
              </span>
            </div>

            <!-- ToggleIcon inputs layout -->
            <div v-else-if="isToggleField(field)" class="d-flex align-center h-100">
              <ToggleIcon
                v-model="formValues[field.name]"
                :toggleable="isToggleEditable(formValues[field.name])"
                :size="36"
                @update:modelValue="toggleChanged(field.name)"
              />
              <strong class="text-body-2 ms-2 text-medium-emphasis">{{ field.label }}</strong>
            </div>

            <!-- Password Fields -->
            <v-text-field
              v-else-if="field.type === 'password'"
              v-model="formValues[field.name]"
              :label="field.label"
              :type="pw_show ? 'text' : 'password'"
              autocomplete="new-password"
              :append-inner-icon="pw_show ? 'mdi-eye' : 'mdi-eye-off'"
              :hint="field.helperText"
              :rules="field.required ? [requiredRule] : []"
              @click:append-inner="pw_show = !pw_show"
            />

            <v-text-field
              v-else-if="field.type === 'passconf' && showConfirm"
              v-model="formValues[field.name]"
              :label="field.label"
              :hint="field.helperText"
              :type="pwc_show ? 'text' : 'password'"
              autocomplete="new-password"
              :append-inner-icon="pwc_show ? 'mdi-eye' : 'mdi-eye-off'"
              :rules="field.required ? [requiredRule] : []"
              @click:append-inner="pwc_show = !pwc_show"
            />

            <!-- Textareas -->
            <v-textarea
              v-else-if="field.type === 'textarea'"
              v-model="formValues[field.name]"
              :label="field.label"
              rows="3"
              auto-grow
              :rules="field.required ? [requiredRule] : []"
              :prepend-inner-icon="field.icon"
              :hint="field.helperText"
            />

            <!-- Standard Select Fields -->
            <v-select
              v-else-if="field.type === 'select'"
              v-model="formValues[field.name]"
              :label="field.label"
              :items="m_schema.options[field.name]"
              :item-title="field.optTxt"
              :item-value="field.optVal"
              :prepend-inner-icon="field.icon"
              :hint="field.helperText"
              :clearable="!field.required"
              :rules="field.required ? [requiredRule] : []"
              @update:modelValue="selectChanged(field.name)"
            >
              <template v-if="field.name === 'theme'" #selection="{ item }">
                <ThemeCell
                  :value="item?.value || formValues.theme || 'light'"
                  :label="item?.title"
                />
              </template>

              <template v-if="field.name === 'theme'" #item="{ item, props: itemProps }">
                <v-list-item v-bind="itemProps" :title="undefined">
                  <ThemeCell
                    :value="itemProps?.value ?? item?.value"
                    :label="item?.title || itemProps?.title"
                    class="my-1"
                  />
                </v-list-item>
              </template>
            </v-select>


            <!-- Rich Object Select Strings -->
            <v-select
              v-else-if="field.type === 'selectObj'"
              v-model="formValues[field.name]"
              :label="field.label"
              :items="m_schema.options[field.name]"
              :item-title="field.optTxt"
              :item-value="field.optVal"
              :prepend-inner-icon="field.icon"
              :hint="field.helperText"
              return-object
              :clearable="!field.required"
              :rules="field.required ? [requiredRule] : []"
            />

            <!-- Multi-Select Dropdowns -->
            <MultiSelectCombobox
              v-else-if="field.type === 'mselect'"
              v-model="formValues[field.name]"
              :label="field.label"
              :items="m_schema.options[field.name] || []"
              :item-title="field.optTxt"
              :item-value="field.optVal"
              :group-by="field.groupBy || null"
            />

            <!-- Boolean Switch -->
            <v-switch
              v-else-if="field.type === 'boolean'"
              :model-value="formValues[field.name] === true || formValues[field.name] === 'true'"
              :label="field.label"
              color="primary"
              hide-details
              @update:modelValue="formValues[field.name] = $event ? 'true' : 'false'"
            />

            <!-- Universal Fallback text, email & number inputs -->
            <v-text-field
              v-else-if="field.type != 'passconf'"
              v-model="formValues[field.name]"
              :label="field.label"
              :type="field.type === 'number' ? 'number' : 'text'"
              :name="`${m_schema.dataset}_${field.name}`"
              autocomplete="off"
              :prepend-inner-icon="field.icon"
              :hint="field.helperText"
              :clearable="field.type !== 'number'"
              :rules="[
                ...(field.required ? [requiredRule] : []),
                ...(field.type === 'email' ? [emailRule] : []),
              ]"
            />
          </v-col>

          <!-- Group Switch Configuration Block -->
          <v-col
            v-if="
              m_schema.dataset == 'groups' &&
              field.name == 'count' &&
              opType == 'Edit' &&
              formValues['types'] != null
            "
            cols="12"
          >
            <v-switch
              v-model="formValues['reset_type']"
              :label="$t('tables.clear_restriction')"
              color="primary"
              hide-details
            />
          </v-col>
        </template>

        <!-- Bottom Status Switch -->
        <v-col v-if="showBottomStatus" cols="12" class="pt-2">
          <v-switch
            v-if="canEditStatus"
            :model-value="isStatusActive"
            :label="`${statusField.label}: ${isStatusActive ? $t('statuses.active', 'Active') : $t('statuses.inactive', 'Inactive')}`"
            color="success"
            hide-details
            @update:modelValue="toggleBottomStatus"
          />
          <div v-else class="text-body-2">
            <strong>{{ statusField.label }}:</strong>
            <span class="ms-1 text-medium-emphasis">{{ formValues.status }}</span>
          </div>
        </v-col>

        <!-- Form Status Alerts -->
        <v-col
          v-if="
            dialog_success ||
            ccPlusStore?.tableSuccessMessage ||
            dialog_error ||
            ccPlusStore?.tableErrorMessage
          "
          cols="12"
        >
          <StatusAlerts v-model:success="dialog_success" v-model:failure="dialog_error" mode="modal" />
        </v-col>

        <!-- Metadata indicator tracking -->
        <v-col v-if="formValues['updated']?.length > 0" cols="12" class="text-caption text-disabled pt-1">
          {{ $t('tables.last_updated', { date: formValues['updated'] }) }}
        </v-col>
      </v-row>

      <!-- Footer Actions Teleported into BaseDialogLayout -->
      <Teleport v-if="dialogFooterTarget" :to="dialogFooterTarget">
        <v-btn color="primary" variant="flat" @click="submitForm">
          {{ $t('common.save') }}
        </v-btn>
        <v-btn variant="text" @click="emit('cancel')">
          {{ $t('common.cancel') }}
        </v-btn>
      </Teleport>

      <!-- Fallback inline actions if mounted outside BaseDialogLayout -->
      <div v-else class="d-flex align-center ga-2 pt-4">
        <v-btn type="submit" color="primary" variant="flat">
          {{ $t('common.save') }}
        </v-btn>
        <v-btn variant="text" @click="emit('cancel')">
          {{ $t('common.cancel') }}
        </v-btn>
      </div>
    </v-form>

    <div v-else class="text-center py-6 text-medium-emphasis">
      {{ $t('tables.no_editable_fields') }}
    </div>
  </div>
</template>

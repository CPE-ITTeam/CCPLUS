<!-- components/forms/DataForm.vue -->
<script setup>
import { computed, ref, reactive, onMounted, onUnmounted, inject } from 'vue';
import { useAuthStore } from '@/stores/useAuthStore.js';
import { useCCPlusStore } from '@/stores/useCCPlusStore.js';
import ToggleIcon from '@/components/ui/ToggleIcon.vue';
import MultiSelectCombobox from '@/components/ui/MultiSelectCombobox.vue';
import { isFieldVisible, isFieldEditable } from '@/config/datasetConfig.js';
import { useI18n } from 'vue-i18n';
import StatusAlerts from '@/components/ui/StatusAlerts.vue';
import NumberStepper from '@/components/ui/NumberStepper.vue';
import ThemeCell from '@/components/tables/cells/ThemeCell.vue';
import { formatPhone } from '@/config/localization.js';
import { buildFiscalYearOptions } from '@/composables/dataset/useDatasetSchema.js';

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
function getSelectItems(field) {
  const raw =
    field.name === 'fiscalYr'
      ? buildFiscalYearOptions()
      : Array.isArray(field.options)
        ? field.options
        : (m_schema.options?.[field.name] || []);
  const valKey = field.optVal || 'value';
  const txtKey = field.optTxt || 'title';
  const current = formValues[field.name];

  if (current !== null && current !== undefined && current !== '') {
    const matched = raw.find((opt) => {
      const optV = typeof opt === 'object' && opt !== null ? opt[valKey] : opt;
      return String(optV).toLowerCase() === String(current).toLowerCase();
    });
    if (matched && typeof matched === 'object' && matched[valKey] !== current) {
      formValues[field.name] = matched[valKey];
    } else if (!matched && raw.length > 0 && typeof raw[0] === 'object') {
      return [...raw, { [valKey]: current, [txtKey]: String(current) }];
    }
  }
  return raw;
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
  if ((m_schema.dataset === 'formConfig' || m_schema.dataset === 'tableConfig') && !formValues.type) {
    formValues.type = 'text';
  }


  m_schema.fields.forEach((fld) => {
    if (fld.type !== 'select') return;

    const opts = Array.isArray(fld.options)
      ? fld.options
      : (m_schema.options?.[fld.name] || []);
    const valKey = fld.optVal || 'value';
    let cur = formValues[fld.name];

    if (Array.isArray(cur)) {
      cur = cur[0] ?? null;
      formValues[fld.name] = cur;
    }

    if (cur !== null && cur !== undefined && cur !== '') {
      const match = opts.find((o) => {
        const ov = typeof o === 'object' && o !== null ? o[valKey] : o;
        return String(ov).trim().toLowerCase() === String(cur).trim().toLowerCase();
      });
      if (match !== undefined) {
        formValues[fld.name] = typeof match === 'object' && match !== null ? match[valKey] : match;
      }
    }

    if (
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
      <v-row density="compact">
        <!-- Dynamic Form Fields Loop (excluding status, rendered at bottom) -->
        <template v-for="field in mainFields" :key="field.name">
          <!-- FORCE LINE BREAK -->
          <v-col v-if="field.breakBefore" cols="12" class="pa-0" />

          <!-- UNIFIED VISIBILITY & EDITABILITY -->
          <v-col v-if="
            isFieldVisible(field, opType) &&
            (!field.visibleIf ||
              (formValues[field.visibleIf] !== null &&
                formValues[field.visibleIf] !== undefined &&
                formValues[field.visibleIf] !== '')) &&
            !(
              (m_schema.dataset === 'formConfig' || m_schema.dataset === 'tableConfig') &&
              field.name === 'name'
            ) &&
            !(
              m_schema.dataset === 'formConfig' &&
              ['required', 'editableBy', 'addValue'].includes(field.name) &&
              (formValues.editable === false || formValues.editable === 'false' || !formValues.editable)
            ) &&
            !(
              (!isFieldEditable(field, opType) || field.renderAsText) &&
              field.hideIfEmpty &&
              (formValues[field.name] === null ||
                formValues[field.name] === undefined ||
                formValues[field.name] === '' ||
                (Array.isArray(formValues[field.name]) && formValues[field.name].length === 0))
            )
          " cols="12" :sm="field.cols || 12">

            <!-- Read-Only Chip -->
            <div v-if="field.type === 'chip'" class="d-flex align-center h-100">
              <v-chip :prepend-icon="field.icon || undefined">
                {{ formValues[field.name] ?? 0 }} {{ field.label }}
              </v-chip>
            </div>

            <!-- Read-only text mode when field is not editable in current opType -->
            <v-sheet v-else-if="field.renderAsText" border rounded="lg"
              class="px-3 py-2 bg-grey-lighten-5 h-100 d-flex flex-column justify-center">
              <div class="text-caption text-medium-emphasis">
                {{ field.label }}
              </div>
              <div class="text-body-2 font-weight-semibold text-truncate">
                {{
                  formValues[field.name] && typeof formValues[field.name] === 'object'
                    ? formValues[field.name][field.optTxt] ||
                    formValues[field.name].name ||
                    formValues[field.name]
                    : formValues[field.name]
                }}
              </div>
            </v-sheet>
            <div v-else-if="
              opType == 'Add' &&
              m_schema.dataset == 'credentials' &&
              (field.name == 'institutions' || field.name == 'platforms') &&
              m_schema.options[field.name].length == 0
            " class="text-body-1 py-1">
              <strong>{{ field.label }}:</strong> &nbsp;
              <span class="text-medium-emphasis">
                {{ $t('tables.no_items_can_be_added', { items: field.label.toLowerCase() }) }}
              </span>
            </div>

            <!-- ToggleIcon inputs layout -->
            <div v-else-if="isToggleField(field)" class="d-flex align-center h-100">
              <ToggleIcon v-model="formValues[field.name]" :toggleable="isToggleEditable(formValues[field.name])"
                :size="36" @update:modelValue="toggleChanged(field.name)" />
              <strong class="text-body-2 ms-2 text-medium-emphasis">{{ field.label }}</strong>
            </div>

            <!-- Phone Fields -->
            <v-text-field v-else-if="field.type === 'phone'" v-model="formValues[field.name]" :label="field.label"
              type="tel" :prepend-inner-icon="field.icon" :hint="field.helperText"
              :rules="field.required ? [requiredRule] : []"
              @blur="formValues[field.name] = formatPhone(formValues[field.name])" />

            <!-- Password Fields -->
            <v-text-field v-else-if="field.type === 'password'" v-model="formValues[field.name]" :label="field.label"
              :type="pw_show ? 'text' : 'password'" autocomplete="new-password"
              :append-inner-icon="pw_show ? 'mdi-eye' : 'mdi-eye-off'" :hint="field.helperText"
              :rules="field.required ? [requiredRule] : []" @click:append-inner="pw_show = !pw_show" />

            <v-text-field v-else-if="field.type === 'passconf' && showConfirm" v-model="formValues[field.name]"
              :label="field.label" :hint="field.helperText" :type="pwc_show ? 'text' : 'password'"
              autocomplete="new-password" :append-inner-icon="pwc_show ? 'mdi-eye' : 'mdi-eye-off'"
              :rules="field.required ? [requiredRule] : []" @click:append-inner="pwc_show = !pwc_show" />

            <!-- Textareas -->
            <v-textarea v-else-if="field.type === 'textarea'" v-model="formValues[field.name]" :label="field.label"
              rows="3" auto-grow :rules="field.required ? [requiredRule] : []" :prepend-inner-icon="field.icon"
              :hint="field.helperText" />

            <!-- Standard Select Fields -->
            <v-select v-else-if="field.type === 'select'" v-model="formValues[field.name]" :label="field.label"
              :items="getSelectItems(field)" :item-title="field.optTxt || 'title'" :item-value="field.optVal || 'value'"
              :prepend-inner-icon="field.icon" :hint="field.helperText" :clearable="!field.required"
              :rules="field.required ? [requiredRule] : []" @update:modelValue="selectChanged(field.name)">

              <template v-if="field.name === 'theme'" #selection="{ item }">
                <ThemeCell :value="item?.value || formValues.theme || 'light'" :label="item?.title" />
              </template>

              <template v-if="field.name === 'theme'" #item="{ item, props: itemProps }">
                <v-list-item v-bind="itemProps" :title="undefined">
                  <ThemeCell :value="itemProps?.value ?? item?.value" :label="item?.title || itemProps?.title"
                    class="my-1" />
                </v-list-item>
              </template>
            </v-select>

            <!-- Rich Object Select Strings -->
            <v-select v-else-if="field.type === 'selectObj'" v-model="formValues[field.name]" :label="field.label"
              :items="m_schema.options[field.name]" :item-title="field.optTxt" :item-value="field.optVal"
              :prepend-inner-icon="field.icon" :hint="field.helperText" return-object :clearable="!field.required"
              :rules="field.required ? [requiredRule] : []" />

            <!-- Multi-Select Dropdowns -->
            <MultiSelectCombobox v-else-if="field.type === 'mselect'" v-model="formValues[field.name]"
              :label="field.label" :items="m_schema.options[field.name] || []" :item-title="field.optTxt"
              :item-value="field.optVal" :group-by="field.groupBy || null" />

            <!-- Boolean Switch -->
            <v-switch v-else-if="field.type === 'boolean'" :model-value="field.name === 'readOnlyFormat'
              ? formValues[field.name] === 'lines' || formValues[field.name] === true
              : formValues[field.name] === true ||
              formValues[field.name] === 'true' ||
              formValues[field.name] === 'Add' ||
              formValues[field.name] === 'Edit'
              " :label="field.label" @update:modelValue="
                formValues[field.name] =
                field.name === 'readOnlyFormat'
                  ? ($event ? 'lines' : '')
                  : ($event ? 'true' : 'false')
                " />

            <!-- Adaptive Default on Add (formConfig) -->
            <template v-else-if="m_schema.dataset === 'formConfig' && field.name === 'addValue'">
              <v-switch v-if="formValues.type === 'toggle' || formValues.type === 'boolean'"
                :model-value="formValues.addValue === 'Active' || formValues.addValue === 'true' || formValues.addValue === true"
                :label="`${field.label}: ${formValues.addValue === 'Active' || formValues.addValue === 'true' || formValues.addValue === true
                  ? (formValues.type === 'toggle' ? 'Active' : 'true')
                  : (formValues.type === 'toggle' ? 'Inactive' : 'false')
                  }`" @update:modelValue="
                    formValues.addValue =
                    formValues.type === 'toggle'
                      ? ($event ? 'Active' : 'Inactive')
                      : ($event ? 'true' : 'false')
                    " />
              <NumberStepper v-else-if="formValues.type === 'number'" v-model="formValues.addValue"
                :label="field.label" />
              <v-text-field v-else v-model="formValues.addValue" :label="field.label" clearable />
            </template>

            <!-- Number Stepper Input -->
            <NumberStepper v-else-if="field.type === 'number'" v-model="formValues[field.name]" :label="field.label"
              :min="field.min ?? 0" :max="field.max ?? 9999" :rules="field.required ? [requiredRule] : []" />

            <!-- Universal Fallback text & email inputs -->
            <v-text-field v-else-if="field.type != 'passconf'" v-model="formValues[field.name]" :label="field.label"
              type="text" :name="`${m_schema.dataset}_${field.name}`" autocomplete="off"
              :prepend-inner-icon="field.icon" :hint="field.helperText" :readonly="!isFieldEditable(field, opType)"
              :clearable="isFieldEditable(field, opType)"
              :bg-color="!isFieldEditable(field, opType) ? 'grey-lighten-4' : undefined" :rules="isFieldEditable(field, opType) ? [
                ...(field.required ? [requiredRule] : []),
                ...(field.type === 'email' ? [emailRule] : []),
              ] : []" />
          </v-col>

        </template>

        <!-- Form Status Alerts -->
        <v-col v-if="
          dialog_success ||
          ccPlusStore?.tableSuccessMessage ||
          dialog_error ||
          ccPlusStore?.tableErrorMessage
        " cols="12">
          <StatusAlerts v-model:success="dialog_success" v-model:failure="dialog_error" mode="modal" />
        </v-col>

        <!-- Metadata indicator tracking -->
        <v-col v-if="formValues['updated']?.length > 0" cols="12" class="text-caption text-disabled pt-1">
          {{ $t('tables.last_updated', { date: formValues['updated'] }) }}
        </v-col>
      </v-row>


      <!-- Footer Actions Teleported into BaseDialogLayout -->
      <Teleport v-if="dialogFooterTarget" :to="dialogFooterTarget">
        <div v-if="showBottomStatus" class="d-flex align-center">
          <v-switch v-if="canEditStatus" :model-value="isStatusActive"
            :label="`${statusField.label}: ${isStatusActive ? $t('status.active', 'Active') : $t('status.inactive', 'Inactive')}`"
            color="success" class="px-0" style="transform-origin: left center;"
            @update:modelValue="toggleBottomStatus" />
          <div v-else class="text-body-2">
            <strong>{{ statusField.label }}:</strong>
            <span class="ms-1 text-medium-emphasis">{{ formValues.status }}</span>
          </div>
        </div>

        <div class="d-flex align-center ga-2 ms-auto">
          <v-btn color="primary" variant="flat" @click="submitForm">
            {{ $t('common.save') }}
          </v-btn>
          <v-btn variant="text" @click="emit('cancel')">
            {{ $t('common.cancel') }}
          </v-btn>
        </div>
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

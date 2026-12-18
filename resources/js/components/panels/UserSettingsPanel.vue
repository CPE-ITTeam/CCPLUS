<!-- resources/js/components/panels/UserSettingsPanel.vue -->
<script setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useValidationRules } from '@/composables/useValidationRules.js';
import SettingsPanelShell from '@/components/ui/SettingsPanelShell.vue';
import LockTip from '@/components/ui/LockTip.vue';
import NumberStepper from '@/components/ui/NumberStepper.vue';
import { formatDurationMinutes } from '@/utils/datasetHelpers.js';
import ThemeCell from '@/components/tables/cells/ThemeCell.vue';
import {
  getLanguageOptions,
  getThemeOptions,
  getTimezoneOptions,
  formatLanguageLabel,
  formatThemeLabel,
  formatPhone,
} from '@/config/localization.js';

const props = defineProps({
  modelValue: { type: Object, required: true },
  title: { type: String, required: true },
  fyOptions: { type: Array, default: () => [] },
  languageOptions: { type: Array, default: () => [] },
  themeOptions: { type: Array, default: () => [] },
  timezoneOptions: { type: Array, default: () => [] },
  defaultFy: { type: Number, default: null },
  defaultLanguage: { type: String, default: '' },
  defaultTheme: { type: String, default: 'light' },
  defaultTimezone: { type: String, default: '' },
  defaultSessionTimeout: { type: Number, default: 120 },
  isAdmin: { type: Boolean, default: false },
  isServerAdmin: { type: Boolean, default: false },
  loading: { type: Boolean, default: false },
  success: { type: String, default: '' },
  failure: { type: String, default: '' },
});

const emit = defineEmits(['update:modelValue', 'submit']);

const { t } = useI18n();
const { required, emailRule, numberRule } = useValidationRules();
const formValid = ref(true);
const pw_show = ref(false);
const pwc_show = ref(false);

const resolvedLanguageOptions = computed(() =>
  props.languageOptions.length > 0 ? props.languageOptions : getLanguageOptions()
);

const resolvedThemeOptions = computed(() =>
  props.themeOptions.length > 0 ? props.themeOptions : getThemeOptions()
);

const resolvedTimezoneOptions = computed(() =>
  props.timezoneOptions.length > 0 ? props.timezoneOptions : getTimezoneOptions()
);

const updateField = (key, value) => {
  const next = { ...props.modelValue, [key]: value };
  if (key === 'password' && !value) {
    next.confirm_pass = null;
  }
  emit('update:modelValue', next);
};

const passwordConfirmRules = computed(() => {
  if (!props.modelValue.password) return [];
  return [
    (v) => !!v || t('validation.field_required'),
    (v) => v === props.modelValue.password || t('validation.passwords_must_match'),
  ];
});

const defaultFyLabel = computed(() => {
  if (!props.defaultFy) return '';
  return props.fyOptions.find((o) => o.value === props.defaultFy)?.label || '';
});

const defaultLangLabel = computed(() => {
  if (!props.defaultLanguage) return '';
  return (
    resolvedLanguageOptions.value.find((o) => o.id === props.defaultLanguage)?.name ||
    formatLanguageLabel(props.defaultLanguage)
  );
});

const defaultThemeLabel = computed(() => {
  if (!props.defaultTheme) return '';
  return (
    resolvedThemeOptions.value.find((o) => o.id === props.defaultTheme)?.name ||
    formatThemeLabel(props.defaultTheme)
  );
});
</script>

<template>
  <SettingsPanelShell v-model:valid="formValid" :title="title" icon="mdi-account-cog-outline"
    :submit-label="$t('account.save_settings')" :loading="loading" :success="success" :failure="failure"
    @submit="$emit('submit')">
    <v-row class="mt-0">
      <!-- Column 1: Name, Email, Phone, Password -->
      <v-col cols="12" md="6" lg="4" class="pt-0">
        <SectionHeading>
          <v-icon start size="22" class="me-2" aria-hidden="true">mdi-card-account-details-outline</v-icon>
          {{ $t('account.profile_details') }}
        </SectionHeading>

        <v-text-field :model-value="modelValue.name" :label="$t('common.name')" :rules="[required]" class="mb-4"
          @update:model-value="updateField('name', $event)" />

        <v-text-field :model-value="modelValue.email" :label="$t('auth.email')"
          :rules="isServerAdmin ? [required] : [required, emailRule]" class="mb-4"
          @update:model-value="updateField('email', $event)" />

        <v-text-field :model-value="modelValue.phone" :label="$t('fields.phone_number')" type="tel" class="mb-4"
          @update:model-value="updateField('phone', $event)"
          @blur="updateField('phone', formatPhone(modelValue.phone))" />

        <v-text-field :model-value="modelValue.password" :label="$t('fields.password')"
          :type="pw_show ? 'text' : 'password'" autocomplete="new-password"
          :append-inner-icon="pw_show ? 'mdi-eye' : 'mdi-eye-off'" @update:model-value="updateField('password', $event)"
          @click:append-inner="pw_show = !pw_show" />

        <v-text-field v-if="modelValue.password" :model-value="modelValue.confirm_pass"
          :label="$t('fields.confirm_password')" :type="pwc_show ? 'text' : 'password'" autocomplete="new-password"
          :append-inner-icon="pwc_show ? 'mdi-eye' : 'mdi-eye-off'" :rules="passwordConfirmRules" class="mt-4"
          @update:model-value="updateField('confirm_pass', $event)" @click:append-inner="pwc_show = !pwc_show" />
      </v-col>

      <!-- Column 2: Home Institution & Roles -->
      <v-col cols="12" md="6" lg="4" class="pt-0">
        <SectionHeading>
          <v-icon start size="22" class="me-2" aria-hidden="true">mdi-shield-account-outline</v-icon>
          {{ $t('account.organization_and_roles') }}
        </SectionHeading>

        <v-text-field :model-value="modelValue.inst_name || $t('account.na')" :label="$t('fields.home_institution')"
          :clearable="false" readonly class="mb-4">
          <template #append-inner>
            <LockTip :text="$t('account.home_institution_hint')" />
          </template>
        </v-text-field>

        <div class="d-flex align-center justify-space-between mb-2">
          <span class="text-label-medium text-uppercase font-weight-bold text-medium-emphasis">
            {{ $t('account.user_roles') }}
          </span>
          <router-link v-if="isAdmin" to="/users/roles"
            class="text-caption text-primary text-decoration-none font-weight-medium">
            {{ $t('account.manage_roles') }} →
          </router-link>
        </div>

        <v-list v-if="modelValue.roles && modelValue.roles.length > 0" class="mb-4">
          <template v-for="(role, idx) in modelValue.roles" :key="idx">
            <v-list-item>
              <template #prepend>
                <v-icon size="18" color="success" class="me-2">mdi-shield-check-outline</v-icon>
              </template>

              <v-list-item-title class="text-body-medium">
                <strong>{{ role.role?.name }}</strong> —
                <span v-if="role.role?.name === 'ServerAdmin'">All Consortia (Global)</span>
                <span v-else-if="role.inst_id == 1">{{ $t('account.consortium_wide') }}</span>
                <span v-else-if="role.inst_id > 1">{{ role.institution?.name }}</span>
                <span v-else-if="role.group_id > 0">{{ role.institutiongroup?.name }}</span>
              </v-list-item-title>
            </v-list-item>
            <v-divider v-if="idx < modelValue.roles.length - 1" />
          </template>
        </v-list>

        <CodeBlock v-else class="text-body-medium text-medium-emphasis mb-4">
          {{ $t('account.no_roles_assigned') }}
        </CodeBlock>
      </v-col>

      <!-- Column 3: Preferences (FY, Language, Theme, Time Zone & Session Timeout) -->
      <v-col cols="12" md="12" lg="4" class="pt-0">
        <SectionHeading>
          <v-icon start size="22" class="me-2" aria-hidden="true">mdi-tune-variant</v-icon>
          {{ $t('account.preferences') }}
        </SectionHeading>

        <v-select :model-value="modelValue.fiscalYr" :label="$t('fields.fiscal_year_start')" :items="fyOptions"
          item-title="label" item-value="value" clearable :placeholder="defaultFyLabel"
          :persistent-placeholder="!!defaultFyLabel"
          :hint="modelValue.fiscalYr ? $t('account.override_active') : $t('account.using_inherited_default')"
          persistent-hint class="mb-4" @update:model-value="updateField('fiscalYr', $event)" />

        <v-select :model-value="modelValue.language" :label="$t('fields.default_language')"
          :items="resolvedLanguageOptions" item-title="name" item-value="id" clearable :placeholder="defaultLangLabel"
          :persistent-placeholder="!!defaultLangLabel"
          :hint="modelValue.language ? $t('account.override_active') : $t('account.using_inherited_default')"
          persistent-hint class="mb-4" @update:model-value="updateField('language', $event)" />

        <v-select :model-value="modelValue.theme" :label="$t('fields.color_theme', 'Color Theme')"
          :items="resolvedThemeOptions" item-title="name" item-value="id" clearable :placeholder="defaultThemeLabel"
          :persistent-placeholder="!!defaultThemeLabel"
          :hint="modelValue.theme ? $t('account.override_active') : $t('account.using_inherited_default')"
          persistent-hint class="mb-4" @update:model-value="updateField('theme', $event)">
          <template v-if="modelValue.theme" #selection="{ item }">
            <ThemeCell :value="item?.value || modelValue.theme" :label="item?.title" />
          </template>

          <template #item="{ item, props: itemProps }">
            <v-list-item v-bind="itemProps" :title="undefined">
              <ThemeCell :value="itemProps?.value ?? item?.value" :label="item?.title || itemProps?.title"
                class="my-1" />
            </v-list-item>
          </template>
        </v-select>
        <v-autocomplete :model-value="modelValue.time_zone" :label="$t('server.time_zone')"
          :items="resolvedTimezoneOptions" item-title="name" item-value="id" clearable
          :placeholder="defaultTimezone" :persistent-placeholder="!!defaultTimezone"
          :hint="modelValue.time_zone ? $t('account.override_active') : $t('account.using_inherited_default')"
          persistent-hint class="mb-4" @update:model-value="updateField('time_zone', $event)" />

        <NumberStepper :model-value="modelValue.session_timeout ?? defaultSessionTimeout"
          :label="$t('server.session_timeout', 'Session Timeout')"
          :display-text="formatDurationMinutes(modelValue.session_timeout ?? defaultSessionTimeout)"
          :clearable="modelValue.session_timeout !== null && modelValue.session_timeout !== undefined"
          :rules="[numberRule]" :min="15" :max="defaultSessionTimeout" :step="15"
          @update:model-value="updateField('session_timeout', $event)"
          @click:clear="updateField('session_timeout', null)" />

        <div class="text-caption text-medium-emphasis mt-1">
          {{ modelValue.session_timeout ? $t('account.override_active') : `${$t('account.using_inherited_default')} (${defaultSessionTimeout}m)` }}
        </div>
      </v-col>
    </v-row>
  </SettingsPanelShell>
</template>

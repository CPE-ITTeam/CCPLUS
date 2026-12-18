<!-- views/account/AccountSettings.vue -->
<script setup>
// 1. Framework & Libraries
import { ref, computed, watch, onMounted, nextTick } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useTheme } from 'vuetify';

// 2. Services, Stores & Config
import api from '@/services/api.js';
import { useAuthStore } from '@/stores/useAuthStore.js';
import { tableSetup } from '@/config/datasetConfig.js';
import { buildLocalizedFyMonths, parseFiscalMonth } from '@/utils/fiscalMonths.js';
import {
  CONSORTIUM_THEMES,
  getLanguageOptions,
  getTimezoneOptions,
  getServerDefaults,
} from '@/config/localization.js';

// 3. Components
import UserSettingsPanel from '@/components/panels/UserSettingsPanel.vue';
import HomeInstPanel from '@/components/panels/HomeInstPanel.vue';
import ApiSettingsPanel from '@/components/panels/ApiSettingsPanel.vue';

const route = useRoute();
const { t, locale } = useI18n();
const authStore = useAuthStore();

const VALID_THEMES = CONSORTIUM_THEMES.map((th) => th.id);
const vuetifyTheme = useTheme();
const applyTheme = (themeName) => {
  const valid = VALID_THEMES.includes(themeName) ? themeName : 'light';
  if (typeof vuetifyTheme.change === 'function') {
    vuetifyTheme.change(valid);
  } else {
    vuetifyTheme.global.name.value = valid;
  }
};

const activeTab = computed(() => route.meta?.tab || 'profile');
const isConsortiumTab = computed(() => activeTab.value === 'consortium');

const serverDefaults = getServerDefaults();
const success = ref('');
const failure = ref('');
const loadingUser = ref(false);
const inheritedFy = ref(null);
const inheritedLang = ref(serverDefaults.language);
const inheritedTheme = ref(serverDefaults.theme);
const inheritedTimeZone = ref(serverDefaults.timezone);
const serverDefaultTimeout = ref(120);
const inheritedTimeout = ref(120);
const acctSettings = ref({
  name: '',
  email: '',
  phone: '',
  fiscalYr: null,
  language: null,
  theme: null,
  time_zone: null,
  session_timeout: null,
  password: null,
  confirm_pass: null,
  access_token: null,
  token_expires: null,
  inst_name: '',
  roles: [],
});

const homeInstSuccess = ref('');
const homeInstFailure = ref('');
const loadingHomeInst = ref(false);
const homeInstSettings = ref({});
const optionsMap = ref({
  fiscalYr: [],
  language: [],
  time_zone: [],
  type: [],
  groups: [],
});

const canEditHomeInst = computed(() => {
  if (isConsortiumTab.value) {
    return Boolean(authStore.is_conso_admin);
  }
  if (!authStore.is_admin) return false;
  if (authStore.is_conso_admin) return true;
  const instId = authStore.user_inst_id;
  if (!instId) return false;
  return (
    authStore.adminInsts.includes(instId) ||
    authStore.roles.some((r) => r.name === 'Admin' && r.inst_id === instId)
  );
});

const activeHomeDataset = computed(() =>
  isConsortiumTab.value ? tableSetup.consortia : tableSetup.institutions
);

const homePanelTitle = computed(() =>
  isConsortiumTab.value
    ? t('account.conso_settings_title')
    : t('account.home_institution_title')
);

const homePanelSubmitLabel = computed(() =>
  isConsortiumTab.value
    ? t('account.save_conso_settings')
    : t('account.save_institution_settings')
);

const localizedFyMonths = computed(() =>
  buildLocalizedFyMonths(locale.value)
);

const languageOptions = computed(() => getLanguageOptions());
const timezoneOptions = computed(() => getTimezoneOptions());

const buildOptionsMap = () => {
  optionsMap.value.fiscalYr = localizedFyMonths.value.map((m) => ({
    id: m.value,
    name: m.label,
  }));
  optionsMap.value.language = languageOptions.value;
  optionsMap.value.time_zone = timezoneOptions.value;
};

const getSettings = async () => {
  if (!authStore.user?.id) return;
  try {
    const response = await api.get('/api/users/settings/' + authStore.user.id);
    const resData = response?.data !== undefined ? response.data : response;
    const records = resData?.records;
    if (records) {
      inheritedFy.value = parseFiscalMonth(resData?.defaultFiscalYr);
      inheritedLang.value = resData?.defaultLanguage || serverDefaults.language;
      if (resData?.defaultTheme) {
        inheritedTheme.value = resData.defaultTheme;
      }
      if (resData?.defaultTimeZone) {
        inheritedTimeZone.value = resData.defaultTimeZone;
      }
      if (resData?.defaultSessionTimeout) {
        inheritedTimeout.value = Number(resData.defaultSessionTimeout) || 120;
      }
      acctSettings.value = {
        ...records,
        fiscalYr: parseFiscalMonth(records.fiscalYr),
        language: records.language || null,
        theme: records.theme || null,
        time_zone: records.time_zone || null,
        session_timeout: records.session_timeout ?? null,
        password: null,
        confirm_pass: null,
      };
      if (!isConsortiumTab.value && records.institution) {
        homeInstSettings.value = { ...records.institution };
      }
    }
  } catch (error) {
    console.error('Error fetching user settings:', error.message);
  }
};
const getHomeInstSettings = async () => {
  buildOptionsMap();

  if (isConsortiumTab.value) {
    try {
      const response = await api.get('/api/consortia/current');
      const resData = response?.data !== undefined ? response.data : response;
      const consortium = resData?.consortium;
      if (resData?.defaultSessionTimeout) {
        serverDefaultTimeout.value = Number(resData.defaultSessionTimeout) || 120;
      }
      if (consortium) {
        homeInstSettings.value = {
          status: consortium.status || 'Active',
          ccp_key: consortium.ccp_key || '',
          name: consortium.name || '',
          admin_name: consortium.admin_name || '',
          email: consortium.email || '',
          fiscalYr: consortium.fiscalYr || resData?.defaultFiscalYr || serverDefaults.fiscalYr,
          language: consortium.language || resData?.defaultLanguage || serverDefaults.language,
          theme: consortium.theme || serverDefaults.theme,
          time_zone: consortium.time_zone || resData?.defaultTimeZone || serverDefaults.timezone,
          session_timeout: consortium.session_timeout ?? null,
        };
        inheritedTheme.value = homeInstSettings.value.theme;
        inheritedLang.value = homeInstSettings.value.language;
        inheritedTimeZone.value = homeInstSettings.value.time_zone;
        inheritedTimeout.value = consortium.session_timeout || serverDefaultTimeout.value;
        applyTheme(acctSettings.value.theme || homeInstSettings.value.theme);
      }
    } catch (error) {
      console.error('Error fetching consortium settings:', error.message);
    }
    return;
  }

  if (authStore.user_inst_id) {
    try {
      const roleParam = authStore.is_admin ? 'Admin' : 'User';
      const response = await api.get('/api/institutions', { params: { role: roleParam } });
      const resData = response?.data !== undefined ? response.data : response;
      const list = resData?.institutions || resData?.records || [];
      const found = list.find((inst) => inst.id === authStore.user_inst_id);
      if (found) {
        homeInstSettings.value = { ...found };
      }
      if (resData?.types) optionsMap.value.type = resData.types;
      if (resData?.groups) optionsMap.value.groups = resData.groups;
    } catch (error) {
      console.error('Error fetching home institution settings:', error.message);
    }
  }
};

async function userSubmit() {
  success.value = '';
  failure.value = '';
  loadingUser.value = true;
  try {
    const url = '/api/users/' + authStore.user.id;
    const response = await api.patch(url, acctSettings.value);
    const resData = response?.data !== undefined ? response.data : response;
    if (resData?.result) {
      await getSettings();
      if (authStore.user) {
        authStore.user.name = acctSettings.value.name;
        authStore.user.email = acctSettings.value.email;
        authStore.user.phone = acctSettings.value.phone;
        authStore.user.fiscalYr = acctSettings.value.fiscalYr;
        authStore.user.language = acctSettings.value.language;
        authStore.user.theme = acctSettings.value.theme;
        authStore.user.time_zone = acctSettings.value.time_zone;
      }
      authStore.applyEffectiveLocalization(true);
      applyTheme(authStore.effective_theme);
      authStore.setSessionTimeout(acctSettings.value.session_timeout || inheritedTimeout.value || 120);
      await nextTick();
      success.value = resData.msg || t('account.update_success');
    } else {
      failure.value = resData?.msg || t('account.update_failed');
    }
  } catch (error) {
    console.error('Error updating profile configuration:', error);
    failure.value = t('account.update_exception');
  } finally {
    loadingUser.value = false;
  }
}

async function homeInstSubmit() {
  if (!canEditHomeInst.value) return;
  homeInstSuccess.value = '';
  homeInstFailure.value = '';
  loadingHomeInst.value = true;
  try {
    if (isConsortiumTab.value) {
      const response = await api.patch('/api/consortia/current', {
        name: homeInstSettings.value.name,
        admin_name: homeInstSettings.value.admin_name,
        email: homeInstSettings.value.email,
        fiscalYr: homeInstSettings.value.fiscalYr,
        language: homeInstSettings.value.language,
        theme: homeInstSettings.value.theme || serverDefaults.theme,
        time_zone: homeInstSettings.value.time_zone || null,
        session_timeout: homeInstSettings.value.session_timeout ?? null,
      });
      const resData = response?.data !== undefined ? response.data : response;
      if (resData?.result) {
        const savedTheme = homeInstSettings.value.theme || serverDefaults.theme;
        inheritedTheme.value = savedTheme;
        inheritedLang.value = homeInstSettings.value.language || serverDefaults.language;
        inheritedTimeZone.value = homeInstSettings.value.time_zone || serverDefaults.timezone;

        authStore.consortium = {
          ...authStore.consortium,
          fiscalYr: homeInstSettings.value.fiscalYr,
          language: homeInstSettings.value.language,
          theme: savedTheme,
          time_zone: homeInstSettings.value.time_zone || serverDefaults.timezone,
        };
        authStore.applyEffectiveLocalization(true);
        applyTheme(authStore.effective_theme);

        const effectiveConsoTimeout = homeInstSettings.value.session_timeout || serverDefaultTimeout.value || 120;
        inheritedTimeout.value = effectiveConsoTimeout;
        if (!acctSettings.value.session_timeout) {
          authStore.setSessionTimeout(effectiveConsoTimeout);
        }
        await nextTick();
        homeInstSuccess.value = resData.msg || t('account.conso_update_success');
      } else {
        homeInstFailure.value = resData?.msg || t('account.update_failed');
      }
    } else {
      const instId = homeInstSettings.value.id || authStore.user_inst_id;
      const response = await api.patch(`/api/institutions/${instId}`, {
        name: homeInstSettings.value.name,
        local_id: homeInstSettings.value.local_id,
        fte: homeInstSettings.value.fte,
        notes: homeInstSettings.value.notes,
      });
      const resData = response?.data !== undefined ? response.data : response;
      if (resData?.result) {
        acctSettings.value.inst_name = homeInstSettings.value.name;
        await nextTick();
        homeInstSuccess.value = resData.msg || t('account.inst_update_success');
      } else {
        homeInstFailure.value = resData?.msg || t('account.update_failed');
      }
    }
  } catch (error) {
    console.error('Error updating home institution settings:', error);
    homeInstFailure.value = t('account.update_exception');
  } finally {
    loadingHomeInst.value = false;
  }
}

const makeToken = async () => {
  try {
    const response = await api.post('/api/tokens/store');
    const resData = response?.data !== undefined ? response.data : response;
    if (resData?.result) {
      acctSettings.value.access_token = resData.access_token;
      acctSettings.value.token_expires = resData.token_expires;
    } else {
      failure.value = resData?.msg || t('account.token_create_failed');
    }
  } catch (error) {
    console.error('Error creating token:', error.message);
  }
};
const destroyToken = async () => {
  try {
    const response = await api.delete('/api/tokens/destroy');
    const resData = response?.data !== undefined ? response.data : response;
    if (resData?.result) {
      acctSettings.value.access_token = null;
      acctSettings.value.token_expires = null;
    } else {
      failure.value = resData?.msg || t('account.token_destroy_failed');
    }
  } catch (error) {
    console.error('Error destroying token:', error.message);
  }
};

watch(
  acctSettings,
  () => {
    success.value = '';
    failure.value = '';
  },
  { deep: true }
);

watch(
  homeInstSettings,
  () => {
    homeInstSuccess.value = '';
    homeInstFailure.value = '';
  },
  { deep: true }
);

const loadTabData = async (tab) => {
  homeInstSettings.value = {};
  if (tab === 'profile') {
    await getSettings();
  } else if (tab === 'institution' || tab === 'consortium') {
    await getSettings();
    await getHomeInstSettings();
  } else if (tab === 'api') {
    await getSettings();
  }
};

watch(
  () => homeInstSettings.value.theme,
  (newTheme) => {
    if (isConsortiumTab.value && !acctSettings.value.theme && newTheme) {
      applyTheme(newTheme);
    }
  }
);

watch(activeTab, (newTab) => {
  loadTabData(newTab);
});

onMounted(() => {
  loadTabData(activeTab.value);
});
</script>

<template>
  <div v-if="authStore?.user">
    <UserSettingsPanel
      v-if="activeTab === 'profile'"
      v-model="acctSettings"
      :title="$t('account.title', { name: authStore.user.name })"
      :fy-options="localizedFyMonths"
      :language-options="languageOptions"
      :timezone-options="timezoneOptions"
      :default-fy="inheritedFy"
      :default-language="inheritedLang"
      :default-theme="inheritedTheme"
      :default-timezone="inheritedTimeZone"
      :default-session-timeout="inheritedTimeout"
      :is-admin="authStore.is_admin"
      :is-server-admin="authStore.is_serveradmin"
      :loading="loadingUser"
      :success="success"
      :failure="failure"
      @submit="userSubmit"
    />
        <HomeInstPanel
      v-else-if="activeTab === 'institution' || activeTab === 'consortium'"
      v-model="homeInstSettings"
      :dataset="activeHomeDataset"
      :title="homePanelTitle"
      :icon="isConsortiumTab ? 'mdi-lan' : 'mdi-domain'"
      :submit-label="homePanelSubmitLabel"
      :options-map="optionsMap"
      :default-session-timeout="serverDefaultTimeout"
      :is-server-admin="authStore.is_serveradmin"
      :is-conso-admin="authStore.is_conso_admin"
      :can-edit-org="canEditHomeInst"
      :loading="loadingHomeInst"
      :success="homeInstSuccess"
      :failure="homeInstFailure"
      @submit="homeInstSubmit"
    />

    <ApiSettingsPanel
      v-else-if="activeTab === 'api'"
      :access-token="acctSettings.access_token"
      :token-expires="acctSettings.token_expires"
      :failure="failure"
      @make-token="makeToken"
      @destroy-token="destroyToken"
    />
  </div>
</template>

<!-- views/account/AccountDashboard.vue -->
<script setup>
import { ref, computed, watch, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import api from '@/services/api.js';
import { useAuthStore } from '@/stores/useAuthStore.js';
import { useCCPlusStore } from '@/stores/useCCPlusStore.js';
import SettingsPanelShell from '@/components/ui/SettingsPanelShell.vue';
import ThemeCell from '@/components/tables/cells/ThemeCell.vue';
import { formatLanguageLabel, getServerDefaults } from '@/config/localization.js';
import { useRegistryProgress } from '@/composables/useRegistryProgress.js';

const router = useRouter();
const authStore = useAuthStore();
const ccPlusStore = useCCPlusStore();
const { consortia } = storeToRefs(ccPlusStore);
const { lastRefreshSummary, clearRegistrySummary } = useRegistryProgress();

const serverDefaults = getServerDefaults();

function refreshRowColor(status) {
  if (status === 'Failed' || status === 'Orphan') return 'error';
  if (status === 'Warning' || status === 'Skipped') return 'warning';
  if (status === 'New') return 'info';
  return 'success';
}

const loadingReports = ref(false);
const loadingHarvests = ref(false);
const loadingOrgCounts = ref(false);

const savedReports = ref([]);
const recentHarvests = ref([]);
const queuedCount = ref(0);
const badCredsCount = ref(0);

const orgCounts = ref({
  institutions: 0,
  groups: 0,
  types: 0,
  users: 0,
});

const canViewHarvests = computed(
  () => authStore.is_admin || authStore.is_conso_admin || authStore.is_serveradmin
);

const canViewOrgCounts = computed(
  () =>
    authStore.is_conso_admin ||
    (authStore.is_admin && orgCounts.value.institutions > 1)
);

const failedRecentCount = computed(() =>
  recentHarvests.value.filter((h) => isFailedHarvest(h)).length
);

const activeConsortia = computed(() =>
  (consortia.value || []).filter(
    (c) => Number(c.is_active ?? 1) !== 0 && String(c.status || '').toLowerCase() !== 'inactive'
  )
);

function extractList(response, keys = ['records']) {
  const data = response?.data !== undefined ? response.data : response;
  if (Array.isArray(data)) return data;
  for (const key of keys) {
    if (Array.isArray(data?.[key])) return data[key];
  }
  return [];
}

function isFailedHarvest(item) {
  const status = String(item?.status || item?.result || '').toLowerCase();
  return (
    status.includes('fail') ||
    status.includes('error') ||
    Number(item?.error_id || 0) > 0
  );
}

function harvestStatusColor(item) {
  const status = String(item?.status || item?.result || '').toLowerCase();
  if (isFailedHarvest(item)) return 'error';
  if (status.includes('success') || status.includes('complete')) return 'success';
  if (status.includes('queue') || status.includes('pend') || status.includes('run')) {
    return 'warning';
  }
  return 'default';
}

function harvestStatusLabel(item) {
  return item?.status || item?.result || (isFailedHarvest(item) ? 'Failed' : 'Completed');
}

async function fetchOrgCounts() {
  if (!canViewOrgCounts.value) return;
  loadingOrgCounts.value = true;
  try {
    const [instRes, userRes] = await Promise.allSettled([
      api.get('/api/institutions'),
      api.get('/api/users'),
    ]);

    if (instRes.status === 'fulfilled') {
      const data = instRes.value?.data !== undefined ? instRes.value.data : instRes.value;
      const records = Array.isArray(data?.records) ? data.records : [];
      const groups = Array.isArray(data?.options?.groups) ? data.options.groups : [];
      const types = Array.isArray(data?.options?.types) ? data.options.types : [];
      orgCounts.value.institutions = records.length;
      orgCounts.value.groups = groups.length;
      orgCounts.value.types = types.length;
    }
    if (userRes.status === 'fulfilled') {
      const users = extractList(userRes.value, ['records', 'users', 'data']);
      orgCounts.value.users = users.length;
    }
  } catch (err) {
    console.error('Failed to load organization counts:', err);
  } finally {
    loadingOrgCounts.value = false;
  }
}

async function fetchConsortiaIfNeeded() {
  if (!authStore.is_serveradmin) return;
  if ((consortia.value || []).length === 0) {
    try {
      await ccPlusStore.getConsortia();
    } catch (err) {
      console.error('Failed to load consortia list:', err);
    }
  }
}

async function switchConsortium(conso) {
  if (!conso?.id || !conso?.ccp_key || conso.ccp_key === authStore.ccp_key) return;
  try {
    await authStore.setConso(conso.id, conso.ccp_key, conso.theme);
    window.location.reload();
  } catch (err) {
    console.error('Failed to switch consortium:', err);
  }
}

async function fetchSavedReports() {
  loadingReports.value = true;
  try {
    const res = await api.get('/api/savedreports/get');
    savedReports.value = extractList(res, ['records', 'savedreports', 'reports']);
  } catch (err) {
    console.error('Failed to load saved reports:', err);
    savedReports.value = [];
  } finally {
    loadingReports.value = false;
  }
}

async function fetchHarvestOverview() {
  if (!canViewHarvests.value) return;
  loadingHarvests.value = true;
  try {
    const [harvestRes, queueRes, badCredRes] = await Promise.allSettled([
      api.get('/api/harvests', { params: { per_page: 10, limit: 10 } }),
      api.get('/api/jobs/get'),
      api.get('/api/harvests/bad-credentials/get'),
    ]);

    if (harvestRes.status === 'fulfilled') {
      const list = extractList(harvestRes.value, ['records', 'harvests', 'data']);
      recentHarvests.value = list.slice(0, 8);
    }
    if (queueRes.status === 'fulfilled') {
      const qList = extractList(queueRes.value, ['records', 'jobs', 'queue', 'harvests']);
      queuedCount.value = qList.length;
    }
    if (badCredRes.status === 'fulfilled') {
      const bList = extractList(badCredRes.value, ['records', 'credentials', 'bad_credentials']);
      badCredsCount.value = bList.length;
    }
  } catch (err) {
    console.error('Failed to load harvest overview:', err);
  } finally {
    loadingHarvests.value = false;
  }
}

const jsonDialog = ref(false);
const jsonTitle = ref('');
const jsonLoading = ref(false);
const jsonOutput = ref('');
const jsonCopied = ref(false);

function openSavedReport() {
  router.push({ name: 'SavedReports' });
}

async function viewReportJson(report) {
  jsonTitle.value = report.title || report.report_name || `Report #${report.id}`;
  jsonOutput.value = '';
  jsonCopied.value = false;
  jsonLoading.value = true;
  jsonDialog.value = true;
  try {
    const res = await api.get(`/api/savedreports/execute/${report.id}`);
    const data = res?.data !== undefined ? res.data : res;
    jsonOutput.value = JSON.stringify(data, null, 2);
  } catch (err) {
    jsonOutput.value = JSON.stringify(
      { error: err?.response?.data?.message || err.message || 'Failed to execute saved report' },
      null,
      2
    );
  } finally {
    jsonLoading.value = false;
  }
}

async function copyReportJson() {
  if (!jsonOutput.value) return;
  await navigator.clipboard.writeText(jsonOutput.value);
  jsonCopied.value = true;
  setTimeout(() => {
    jsonCopied.value = false;
  }, 2000);
}

async function loadDashboard() {
  await Promise.all([
    fetchConsortiaIfNeeded(),
    fetchOrgCounts(),
    fetchSavedReports(),
    fetchHarvestOverview(),
  ]);
}

watch(
  () => authStore.ccp_key,
  () => {
    loadDashboard();
  }
);

onMounted(() => {
  loadDashboard();
});
</script>

<template>
  <v-container fluid class="pa-2">
    <!-- ONBOARDING & SETUP WALK-THROUGH BANNER (ADMIN / CONSOADMIN) -->
    <v-card v-if="canViewOrgCounts" border variant="flat" class="mb-4">
      <v-card-text class="pa-4 d-flex flex-wrap align-center justify-space-between ga-3">
        <div class="d-flex align-center ga-3">
          <v-avatar color="primary" variant="tonal" size="38">
            <v-icon icon="mdi-compass-outline" />
          </v-avatar>
          <div>
            <div class="text-subtitle-2 font-weight-bold">
              {{ $t('routes.onboarding_guide', 'Getting Started & Onboarding Guide') }}
            </div>
            <div class="text-caption text-medium-emphasis">
              {{
                $t(
                  'account.onboarding_banner_desc',
                  'Step-by-step walk-through & downloadable Excel templates for setting up organizations, platforms, credentials, harvests, and reports.'
                )
              }}
            </div>
          </div>
        </div>
        <v-btn
          size="small"
          color="primary"
          variant="tonal"
          append-icon="mdi-arrow-right"
          @click="router.push({ name: 'OnboardingGuide' })"
        >
          {{ $t('account.open_guide', 'Open Guide') }}
        </v-btn>
      </v-card-text>
    </v-card>

    <!-- ORGANIZATION COUNTS SUMMARY (CONSOADMIN / ADMIN) -->

    <v-row v-if="canViewOrgCounts" class="mb-2">
      <v-col cols="12" sm="6" md="4" lg="3">
        <v-card border class="h-100">
          <v-card-text class="pa-4 d-flex align-center justify-space-between ga-3">
            <div>
              <div class="text-caption text-medium-emphasis">
                {{ $t('routes.institutions') }}
              </div>
              <div class="text-h5 font-weight-bold mt-1">
                {{ orgCounts.institutions }}
              </div>
            </div>
            <v-btn size="small" append-icon="mdi-arrow-right" @click="router.push({ name: 'InstitutionsTable' })">
              View
            </v-btn>
          </v-card-text>
        </v-card>
      </v-col>

      <v-col cols="12" sm="6" md="4" lg="3">
        <v-card border class="h-100">
          <v-card-text class="pa-4 d-flex align-center justify-space-between ga-3">
            <div>
              <div class="text-caption text-medium-emphasis">
                {{ $t('routes.institution_groups') }}
              </div>
              <div class="text-h5 font-weight-bold mt-1">
                {{ orgCounts.groups }}
              </div>
            </div>
            <v-btn size="small" append-icon="mdi-arrow-right" @click="router.push({ name: 'InstitutionGroupsTable' })">
              View
            </v-btn>
          </v-card-text>
        </v-card>
      </v-col>

      <v-col v-if="authStore.is_conso_admin" cols="12" sm="6" md="4" lg="3">
        <v-card border class="h-100">
          <v-card-text class="pa-4 d-flex align-center justify-space-between ga-3">
            <div>
              <div class="text-caption text-medium-emphasis">
                {{ $t('routes.institution_types') }}
              </div>
              <div class="text-h5 font-weight-bold mt-1">
                {{ orgCounts.types }}
              </div>
            </div>
            <v-btn size="small" append-icon="mdi-arrow-right" @click="router.push({ name: 'InstitutionsTypesTable' })">
              View
            </v-btn>
          </v-card-text>
        </v-card>
      </v-col>

      <v-col cols="12" sm="6" md="4" lg="3">
        <v-card border class="h-100">
          <v-card-text class="pa-4 d-flex align-center justify-space-between ga-3">
            <div>
              <div class="text-caption text-medium-emphasis">
                {{ $t('routes.users') }}
              </div>
              <div class="text-h5 font-weight-bold mt-1">
                {{ orgCounts.users }}
              </div>
            </div>
            <v-btn size="small" append-icon="mdi-arrow-right"
              @click="router.push({ name: authStore.has_multi_inst ? 'UserTable' : 'AccountUsers' })">
              View
            </v-btn>
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>

    <!-- HARVEST & CREDENTIAL STATUS SUMMARY (ADMINS) -->
    <v-row v-if="canViewHarvests" class="mb-2">
      <v-col cols="12" sm="6" md="4">
        <v-card border class="h-100">
          <v-card-text class="pa-4 d-flex align-center justify-space-between ga-3">
            <div>
              <div class="text-caption text-medium-emphasis">
                {{ $t('routes.harvest_queue') }}
              </div>
              <div class="text-h5 font-weight-bold mt-1">
                {{ queuedCount }}
              </div>
            </div>
            <v-btn size="small" prepend-icon="mdi-playlist-play" append-icon="mdi-arrow-right"
              @click="router.push({ name: 'HarvestQueue' })">
              {{ $t('routes.harvest_queue') }}
            </v-btn>
          </v-card-text>
        </v-card>
      </v-col>

      <v-col cols="12" sm="6" md="4">
        <v-card border class="h-100">
          <v-card-text class="pa-4 d-flex align-center justify-space-between ga-3">
            <div>
              <div class="text-caption text-medium-emphasis">
                {{ $t('routes.harvest_log') }} (Failed)
              </div>
              <div class="text-h5 font-weight-bold mt-1" :class="failedRecentCount > 0 ? 'text-error' : ''">
                {{ failedRecentCount }}
              </div>
            </div>
            <v-btn size="small" :color="failedRecentCount > 0 ? 'error' : 'primary'"
              prepend-icon="mdi-alert-circle-outline" append-icon="mdi-arrow-right"
              @click="router.push({ name: 'HarvestLog' })">
              {{ $t('routes.harvest_log') }}
            </v-btn>
          </v-card-text>
        </v-card>
      </v-col>

      <v-col cols="12" sm="6" md="4">
        <v-card border class="h-100">
          <v-card-text class="pa-4 d-flex align-center justify-space-between ga-3">
            <div>
              <div class="text-caption text-medium-emphasis">
                {{ $t('routes.bad_credentials') }}
              </div>
              <div class="text-h5 font-weight-bold mt-1" :class="badCredsCount > 0 ? 'text-warning' : ''">
                {{ badCredsCount }}
              </div>
            </div>
            <v-btn size="small" :color="badCredsCount > 0 ? 'warning' : 'primary'" prepend-icon="mdi-key-alert-outline"
              append-icon="mdi-arrow-right" @click="router.push({ name: 'BadCredentials' })">
              {{ $t('routes.bad_credentials') }}
            </v-btn>
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>

    <!-- DETAIL PANELS -->
    <v-row>
      <!-- LAST REGISTRY REFRESH SUMMARY (SERVERADMIN ONLY) -->
      <v-col v-if="authStore.is_serveradmin && lastRefreshSummary?.rows?.length > 0" cols="12" md="6">
        <SettingsPanelShell :title="`${$t('dialogs.refresh_results')} (${lastRefreshSummary.ranAt})`"
          icon="mdi-sync-alert">
          <v-table density="compact">
            <thead>
              <tr>
                <th>{{ $t('fields.platform') }}</th>
                <th>Status</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, idx) in lastRefreshSummary.rows" :key="idx">
                <td class="font-weight-medium">{{ row.platform }}</td>
                <td>
                  <v-chip size="x-small" :color="refreshRowColor(row.status)">
                    {{ row.status }}
                  </v-chip>
                </td>
                <td class="text-caption text-medium-emphasis">{{ row.detail }}</td>
              </tr>
            </tbody>
          </v-table>

          <template #actions>
            <v-btn size="small" variant="text" prepend-icon="mdi-close" @click="clearRegistrySummary">
              Clear
            </v-btn>
            <v-btn size="small" append-icon="mdi-arrow-right" @click="router.push({ name: 'Platforms' })">
              View Platforms
            </v-btn>
          </template>
        </SettingsPanelShell>
      </v-col>

      <!-- CONSORTIA LIST CARD (SERVERADMIN ONLY) -->
      <v-col v-if="authStore.is_serveradmin" cols="12" md="6">
        <SettingsPanelShell :title="`${$t('routes.consortia')} (${activeConsortia.length})`" icon="mdi-domain">
          <v-table v-if="activeConsortia.length > 0" density="compact">
            <thead>
              <tr>
                <th>Name</th>
                <th>Key</th>
                <th>{{ $t('fields.default_language') }}</th>
                <th>{{ $t('fields.color_theme') }}</th>
                <th class="text-end">Environment</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="conso in activeConsortia" :key="conso.id">
                <td class="font-weight-medium">{{ conso.name }}</td>
                <td class="text-caption text-medium-emphasis">{{ conso.ccp_key }}</td>
                <td class="text-caption">
                  {{ formatLanguageLabel(conso.language || serverDefaults.language) }}
                </td>
                <td>
                  <ThemeCell :value="conso.theme || serverDefaults.theme" />
                </td>
                <td class="text-end">
                  <v-chip v-if="conso.ccp_key === authStore.ccp_key" size="x-small" color="success">
                    Active
                  </v-chip>
                  <v-btn v-else size="x-small" append-icon="mdi-swap-horizontal" @click="switchConsortium(conso)">
                    Switch
                  </v-btn>
                </td>
              </tr>
            </tbody>
          </v-table>

          <div v-else class="text-body-2 text-medium-emphasis py-6 text-center">
            No active consortia found.
          </div>

          <template #actions>
            <v-btn size="small" append-icon="mdi-arrow-right" @click="router.push({ name: 'ConsortiaTable' })">
              Manage Consortia
            </v-btn>
          </template>
        </SettingsPanelShell>
      </v-col>
      <!-- SAVED REPORTS CARD (ALL USERS) -->
      <v-col cols="12" :md="canViewHarvests ? 6 : 12">
        <SettingsPanelShell :title="$t('routes.saved_reports')" icon="mdi-file-chart-outline">
          <div v-if="loadingReports" class="py-6 text-center">
            <v-progress-circular indeterminate size="28" />
          </div>
          <v-list v-else-if="savedReports.length > 0" :border="false" lines="two">
            <v-list-item v-for="report in savedReports.slice(0, 6)" :key="report.id"
              :title="report.title || report.report_name"
              :subtitle="[report.report_name, report.last_harvest].filter(Boolean).join(' • ')"
              @click="openSavedReport">
              <template #append>
                <v-btn icon="mdi-code-json" size="small" variant="text"
                  :title="`GET /api/savedreports/execute/${report.id}`" @click.stop="viewReportJson(report)" />
                <v-btn icon="mdi-play-circle-outline" size="small" variant="text"
                  :title="$t('reports.run_saved_report', 'Run Saved Report')"
                  @click.stop="router.push({ name: 'CreateReport', query: { saved: report.id } })" />
              </template>
            </v-list-item>
          </v-list>

          <div v-else class="text-body-2 text-medium-emphasis py-6 text-center">
            No saved reports yet.
          </div>

          <template #actions>
            <v-btn size="small" prepend-icon="mdi-plus" @click="router.push({ name: 'CreateReport' })">
              {{ $t('routes.create_report') }}
            </v-btn>
            <v-btn size="small" append-icon="mdi-arrow-right" @click="router.push({ name: 'SavedReports' })">
              View All
            </v-btn>
          </template>
        </SettingsPanelShell>
      </v-col>

      <!-- RECENT HARVESTS CARD (ADMINS) -->
      <v-col v-if="canViewHarvests" cols="12" md="6">
        <SettingsPanelShell :title="$t('routes.harvest_log')" icon="mdi-cloud-download-outline">
          <div v-if="loadingHarvests" class="py-6 text-center">
            <v-progress-circular indeterminate size="28" />
          </div>

          <v-table v-else-if="recentHarvests.length > 0" density="compact">
            <thead>
              <tr>
                <th>{{ $t('fields.institution') }}</th>
                <th>{{ $t('fields.platform') }}</th>
                <th>{{ $t('fields.report') }}</th>
                <th>{{ $t('fields.usage_date') }}</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in recentHarvests" :key="item.id">
                <td class="text-truncate" style="max-width: 150px;">
                  {{ item.inst_name }}
                </td>
                <td class="text-truncate" style="max-width: 140px;">
                  {{ item.prov_name }}
                </td>
                <td>{{ item.report_name }}</td>
                <td>{{ item.yearmon }}</td>
                <td>
                  <v-chip size="x-small" :color="harvestStatusColor(item)">
                    {{ harvestStatusLabel(item) }}
                  </v-chip>
                </td>
              </tr>
            </tbody>
          </v-table>

          <div v-else class="text-body-2 text-medium-emphasis py-6 text-center">
            No recent harvest records found.
          </div>

          <template #actions>
            <v-btn size="small" prepend-icon="mdi-play" @click="router.push({ name: 'ManualHarvest' })">
              {{ $t('routes.manual_harvest') }}
            </v-btn>
            <v-btn size="small" append-icon="mdi-arrow-right" @click="router.push({ name: 'HarvestLog' })">
              View All
            </v-btn>
          </template>
        </SettingsPanelShell>
      </v-col>
    </v-row>

    <!-- SAVED REPORT JSON PREVIEW DIALOG -->
    <v-dialog v-model="jsonDialog" max-width="800px">
      <v-card>
        <v-card-item>
          <template #prepend>
            <v-icon icon="mdi-code-json" />
          </template>
          <v-card-title class="text-white">
            {{ jsonTitle }}
          </v-card-title>
          <template #append>
            <v-btn size="small" :prepend-icon="jsonCopied ? 'mdi-check' : 'mdi-content-copy'"
              :disabled="jsonLoading || !jsonOutput" @click="copyReportJson">
              {{ jsonCopied ? 'Copied' : 'Copy JSON' }}
            </v-btn>
            <v-btn icon="mdi-close" @click="jsonDialog = false" />
          </template>
        </v-card-item>

        <v-card-text class="pa-4">
          <div v-if="jsonLoading" class="py-8 text-center">
            <v-progress-circular indeterminate size="32" />
          </div>
          <pre v-else class="pa-3 rounded-lg bg-grey-lighten-4 text-caption" style="max-height: 450px; overflow: auto;">{{
            jsonOutput }}</pre>
        </v-card-text>
      </v-card>
    </v-dialog>
  </v-container>
</template>

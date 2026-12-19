<!-- views/account/OnboardingGuide.vue -->
<script setup>
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/useAuthStore.js';
import { downloadImportTemplate } from '@/utils/excelJsExporter.js';
import { getImportSchema } from '@/config/importSchemas.js';

const router = useRouter();
const authStore = useAuthStore();
const downloading = ref('');

const isConsoAdmin = computed(() => !!authStore.is_conso_admin);
const isServerAdmin = computed(() => !!authStore.is_serveradmin);
const isAdmin = computed(() => !!authStore.is_admin);
const isSingleInst = computed(() => !!authStore.is_single_inst);

async function grabTemplate(datasetKey) {
  downloading.value = datasetKey;
  try {
    const schema = getImportSchema(datasetKey);
    await downloadImportTemplate(datasetKey, schema?.sheetName || '');
  } finally {
    downloading.value = '';
  }
}

function goTo(routeName) {
  router.push({ name: routeName });
}

const steps = computed(() => {
  const list = [];

  if (isServerAdmin.value) {
    list.push({
      number: '0',
      icon: 'mdi-server-security',
      color: 'deep-purple',
      title: 'Server & Consortium Initialization',
      subtitle: 'ServerAdmin prerequisite before tenant setup',
      summary:
        'Verify global SMTP mail settings, default locale/time zone, and ensure at least one active consortium tenant exists with an assigned Consortium Administrator.',
      bullets: [
        'Confirm queue workers are running (systemd / Supervisor) so registry refreshes and harvests process automatically.',
        'Create or activate the consortium tenant under Consortia before switching into its environment.',
      ],
      actions: [
        { label: 'Server Settings', icon: 'mdi-cog', route: 'ServerSettings' },
        { label: 'Consortia', icon: 'mdi-domain', route: 'ConsortiaTable' },
      ],
      templates: [],
    });
  }

  if (isConsoAdmin.value || !isSingleInst.value) {
    list.push({
      number: '1',
      icon: 'mdi-office-building-cog-outline',
      color: 'primary',
      title: 'Set Up Organization Structure (Types → Institutions → Groups)',
      subtitle: 'Import or create in dependency order',
      summary:
        'Add your organizational hierarchy in exact dependency order so institution types and groups exist before assigning member institutions.',
      bullets: [
        '1a. Institution Types (ConsoAdmin): Define classification categories first if your groups restrict membership by type.',
        '1b. Institutions: Import or add member libraries with unique Local IDs, IP ranges, and fiscal year / time zone overrides.',
        '1c. Institution Groups: Create consortial or subgroup collections and assign member institutions.',
      ],
      actions: [
        ...(isConsoAdmin.value
          ? [{ label: 'Institution Types', icon: 'mdi-tag-multiple-outline', route: 'InstitutionsTypesTable' }]
          : []),
        { label: 'Institutions', icon: 'mdi-bank-outline', route: 'InstitutionsTable' },
        { label: 'Institution Groups', icon: 'mdi-account-group-outline', route: 'InstitutionGroupsTable' },
      ],
      templates: [
        ...(isConsoAdmin.value
          ? [{ label: 'Types Template (.xlsx)', dataset: 'types' }]
          : []),
        { label: 'Institutions Template (.xlsx)', dataset: 'institutions' },
        { label: 'Groups Template (.xlsx)', dataset: 'groups' },
      ],
    });
  }

  list.push({
    number: '2',
    icon: 'mdi-cloud-sync-outline',
    color: 'teal',
    title: 'Verify Platforms & Run Full COUNTER Registry Refresh',
    subtitle: 'Sync latest COUNTER R5 / R5.1 endpoints & report definitions',
    summary:
      'Fresh installations seed the baseline COUNTER Registry, but running a Full Registry Refresh pulls the latest vendor SUSHI URLs, supported reports (PR, DR, TR, IR), and required credential fields.',
    bullets: [
      'Open Platforms and run Bulk Action → Full Registry Refresh (or run `php artisan ccplus:refresh-registry` on the server).',
      'Confirm that the platforms your consortium or institution subscribes to are marked Active.',
    ],
    actions: [
      { label: 'Go to Platforms', icon: 'mdi-apps', route: 'Platforms' },
    ],
    templates: [],
  });

  list.push({
    number: '3',
    icon: 'mdi-connection',
    color: 'indigo',
    title: 'Configure Platform Connections & SUSHI Credentials',
    subtitle: 'Choose the workflow that matches your scope',
    summary:
      'Connecting a platform and saving its SUSHI credentials work together—pick the two-step rollout for multi-institution deals or the one-step Setup Sheet for a single institution.',
    bullets: [
      'Multi-Institution / Consortium Rollouts: Toggle platforms & reports on Credentials → Connections first. CC-Plus automatically generates Incomplete credential stubs for every eligible institution—then Export on Credentials, fill in the keys, and Import.',
      'Single Institution Onboarding: Go straight to Credentials → Export, choose "All Active Platforms — Onboarding Setup Sheet", fill in only the platforms you subscribe to (leaving unsupported gray cells & unused rows untouched), and Import.',
    ],
    actions: [
      { label: '1. Connections', icon: 'mdi-lan-connect', route: 'ConnectionsTable' },
      { label: '2. Credentials', icon: 'mdi-key-variant', route: 'CredentialsTable' },
    ],
    templates: [],
  });

  list.push({
    number: '4',
    icon: 'mdi-calendar-import',
    color: 'cyan-darken-2',
    title: 'Run Initial Manual Harvest (Historical Backfill)',
    subtitle: 'Queue prior months before automated monthly harvesting takes over',
    summary:
      'Automated cron jobs harvest the previous month on your consortium schedule. Use Manual Harvest to backfill earlier months of your current fiscal year or test a newly connected platform.',
    bullets: [
      'Select target Platforms, Institutions/Groups, and a From / To month range under Harvests → Manual Harvest.',
      'Monitor active jobs in Harvest Queue and inspect completion codes or vendor exceptions in Harvest Log.',
    ],
    actions: [
      { label: 'Manual Harvest', icon: 'mdi-play-circle-outline', route: 'ManualHarvest' },
      { label: 'Harvest Queue', icon: 'mdi-tray-full', route: 'HarvestQueue' },
      { label: 'Harvest Log', icon: 'mdi-history', route: 'HarvestLog' },
    ],
    templates: [],
  });

  list.push({
    number: '5',
    icon: 'mdi-chart-box-outline',
    color: 'green-darken-2',
    title: 'Build, Run & Save Usage Reports',
    subtitle: 'Explore COUNTER metrics and schedule recurring exports',
    summary:
      'Once initial harvests complete, use the report builder to filter by platform, institution, group, and date range, or save reusable report templates.',
    bullets: [
      'Build custom views across PR, DR, TR, and IR metrics under Reports → Run / Build Report.',
      'Save recurring institutional or consortial reports under Saved Reports for one-click re-runs and Excel exports.',
    ],
    actions: [
      { label: 'Run / Build Report', icon: 'mdi-file-chart-outline', route: 'CreateReport' },
      { label: 'Saved Reports', icon: 'mdi-content-save-outline', route: 'SavedReports' },
    ],
    templates: [],
  });

  list.push({
    number: '6',
    icon: 'mdi-account-key-outline',
    color: 'blue-grey-darken-1',
    title: 'Invite Additional Users & Assign Roles',
    subtitle: 'Delegate institutional reporting and administration',
    summary:
      'Add institutional administrators, report viewers, or additional consortium staff and scope their access to specific institutions or groups.',
    bullets: [
      'Use Users → Export / Import for bulk user onboarding, or add individual accounts directly in the UI.',
      'Assign Viewer roles for read-only reporting or Admin roles scoped to an institution or institution group.',
    ],
    actions: [
      {
        label: 'Manage Users',
        icon: 'mdi-account-multiple-plus-outline',
        route: isSingleInst.value ? 'AccountUsers' : 'UserTable',
      },
    ],
    templates: [
      { label: 'Users Template (.xlsx)', dataset: 'users' },
    ],
  });

  list.push({
    number: '7',
    icon: 'mdi-shield-check-outline',
    color: 'amber-darken-3',
    title: 'Audit Credentials & Resolve Bad Credentials',
    subtitle: 'Verify COUNTER API status and clear authentication errors',
    summary:
      'Keep your harvesting pipeline healthy by auditing credential validation states and resolving vendor authentication or authorization failures.',
    bullets: [
      'Use Credentials Audit to verify Platform and Institution validation checks across active connections and mark verified records.',
      'Review Bad Credentials to identify invalid Customer IDs, Requestor IDs, API Keys, or IP-whitelist blocks flagged during harvests, update the keys, and re-test.',
    ],
    actions: [
      { label: 'Credentials Audit', icon: 'mdi-clipboard-check-outline', route: 'CredentialsAudit' },
      { label: 'Bad Credentials', icon: 'mdi-alert-circle-outline', route: 'BadCredentials' },
    ],
    templates: [],
  });

  return list;
});
</script>
<template>
  <v-container fluid class="pa-4">
    <v-card variant="flat" border class="mb-5 pa-5 rounded-lg">
      <div class="d-flex flex-wrap align-center justify-space-between ga-3">
        <div>
          <div class="text-overline text-primary font-weight-bold">
            CC-Plus Setup &amp; Administration Walk-Through
          </div>
          <h1 class="text-h5 font-weight-bold mb-1">
            Getting Started &amp; Onboarding Guide
          </h1>
          <p class="text-body-2 text-medium-emphasis mb-0">
            Follow these steps in order to configure your organization, sync the COUNTER registry, connect platforms, run initial harvests, and audit credentials.
          </p>
        </div>

        <v-chip color="primary" variant="tonal" prepend-icon="mdi-shield-account">
          {{
            isServerAdmin
              ? 'Server Admin View'
              : isConsoAdmin
                ? 'Consortium Admin View'
                : isAdmin
                  ? 'Institution Admin View'
                  : 'Viewer Guide'
          }}
        </v-chip>
      </div>
    </v-card>

    <v-card
      v-for="step in steps"
      :key="step.number"
      variant="flat"
      border
      class="mb-4 rounded-lg"
    >
      <v-card-item>
        <template #prepend>
          <v-avatar :color="step.color" size="40" class="font-weight-bold text-white">
            {{ step.number }}
          </v-avatar>
        </template>

        <v-card-title class="text-subtitle-1 font-weight-bold">
          {{ step.title }}
        </v-card-title>
        <v-card-subtitle>
          {{ step.subtitle }}
        </v-card-subtitle>
      </v-card-item>

      <v-card-text class="pt-1">
        <p class="text-body-2 mb-3">
          {{ step.summary }}
        </p>

        <ul class="text-body-2 text-medium-emphasis ps-5 mb-4">
          <li v-for="(bullet, idx) in step.bullets" :key="idx" class="mb-1">
            {{ bullet }}
          </li>
        </ul>

        <div class="d-flex flex-wrap align-center ga-2">
          <v-btn
            v-for="act in step.actions"
            :key="act.route"
            size="small"
            color="primary"
            variant="tonal"
            :prepend-icon="act.icon"
            @click="goTo(act.route)"
          >
            {{ act.label }}
          </v-btn>

          <v-btn
            v-for="tpl in step.templates"
            :key="tpl.dataset"
            size="small"
            color="secondary"
            variant="outlined"
            prepend-icon="mdi-microsoft-excel"
            :loading="downloading === tpl.dataset"
            @click="grabTemplate(tpl.dataset)"
          >
            {{ tpl.label }}
          </v-btn>
        </div>
      </v-card-text>
    </v-card>
  </v-container>
</template>

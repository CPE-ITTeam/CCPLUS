<!-- views/account/OnboardingGuide.vue -->
<script setup>
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/useAuthStore.js';
import { downloadImportTemplate } from '@/utils/excelJsExporter.js';
import { getImportSchema } from '@/config/importSchemas.js';
import { ROUTE_ICONS } from '@/config/routeIcons.js';
import SettingsPanelShell from '@/components/ui/SettingsPanelShell.vue';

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
      icon: ROUTE_ICONS.Server,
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
        { label: 'Server Settings', icon: ROUTE_ICONS.ServerSettings, route: 'ServerSettings' },
        { label: 'Consortia', icon: ROUTE_ICONS.ConsortiaTable, route: 'ConsortiaTable' },
      ],
      templates: [],
    });
  }

  if (isConsoAdmin.value || !isSingleInst.value) {
    list.push({
      number: '1',
      icon: ROUTE_ICONS.Institutions,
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
          ? [{ label: 'Institution Types', icon: ROUTE_ICONS.InstitutionsTypesTable, route: 'InstitutionsTypesTable' }]
          : []),
        { label: 'Institutions', icon: ROUTE_ICONS.InstitutionsTable, route: 'InstitutionsTable' },
        { label: 'Institution Groups', icon: ROUTE_ICONS.InstitutionGroupsTable, route: 'InstitutionGroupsTable' },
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
    icon: ROUTE_ICONS.Platforms,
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
      { label: 'Go to Platforms', icon: ROUTE_ICONS.Platforms, route: 'Platforms' },
    ],
    templates: [],
  });

  list.push({
    number: '3',
    icon: ROUTE_ICONS.ConnectionsTable,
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
      { label: '1. Connections', icon: ROUTE_ICONS.ConnectionsTable, route: 'ConnectionsTable' },
      { label: '2. Credentials', icon: ROUTE_ICONS.CredentialsTable, route: 'CredentialsTable' },
    ],
    templates: [],
  });

  list.push({
    number: '4',
    icon: ROUTE_ICONS.Harvests,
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
      { label: 'Manual Harvest', icon: ROUTE_ICONS.ManualHarvest, route: 'ManualHarvest' },
      { label: 'Harvest Queue', icon: ROUTE_ICONS.HarvestQueue, route: 'HarvestQueue' },
      { label: 'Harvest Log', icon: ROUTE_ICONS.HarvestLog, route: 'HarvestLog' },
    ],
    templates: [],
  });

  list.push({
    number: '5',
    icon: ROUTE_ICONS.Reports,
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
      { label: 'Run / Build Report', icon: ROUTE_ICONS.CreateReport, route: 'CreateReport' },
      { label: 'Saved Reports', icon: ROUTE_ICONS.SavedReports, route: 'SavedReports' },
    ],
    templates: [],
  });

  list.push({
    number: '6',
    icon: ROUTE_ICONS.Users,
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
        icon: ROUTE_ICONS.UserTable,
        route: isSingleInst.value ? 'AccountUsers' : 'UserTable',
      },
    ],
    templates: [
      { label: 'Users Template (.xlsx)', dataset: 'users' },
    ],
  });

  list.push({
    number: '7',
    icon: ROUTE_ICONS.CredentialsAudit,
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
      { label: 'Credentials Audit', icon: ROUTE_ICONS.CredentialsAudit, route: 'CredentialsAudit' },
      { label: 'Bad Credentials', icon: ROUTE_ICONS.BadCredentials, route: 'BadCredentials' },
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

    <div v-for="step in steps" :key="step.number" class="mb-4">
      <SettingsPanelShell
        :title="`Step ${step.number}: ${step.title}`"
        :icon="step.icon"
      >
        <div class="text-caption text-medium-emphasis mb-2">
          {{ step.subtitle }}
        </div>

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
      </SettingsPanelShell>
    </div>
  </v-container>
</template>

// resources/js/plugins/vue_router.js
import { createRouter, createWebHistory } from "vue-router";
import { markRaw } from "vue";
import { createPinia } from "pinia";
import piniaPluginPersistedState from "pinia-plugin-persistedstate";
import { useAuthStore } from "@/stores/useAuthStore.js";
import i18n from "@/plugins/i18n.js";

// Global Layout Sheets Scaffolds
import AuthenticatedLayout from "@/layouts/AuthenticatedLayout.vue";
import LoginLayout from "@/layouts/LoginLayout.vue";

// 1. AUTH FLOW VIEWS
import Login from "@/views/auth/Login.vue";
import ForgotPassword from "@/views/auth/ForgotPassword.vue";
import ResetPassword from "@/views/auth/ResetPassword.vue";

// 2. DATASET SPREADSHEET MONITORING VIEWS
import BadCredentials from "@/views/datasets/BadCredentials.vue";
import Connections from "@/views/datasets/Connections.vue";
import Consortia from "@/views/datasets/Consortia.vue";
import CredentialsAudit from "@/views/datasets/CredentialsAudit.vue";
import Credentials from "@/views/datasets/Credentials.vue";
import FormConfig from "@/views/datasets/FormConfig.vue";
import HarvestLog from "@/views/datasets/HarvestLog.vue";
import HarvestQueue from "@/views/datasets/HarvestQueue.vue";
import InstitutionGroups from "@/views/datasets/InstitutionGroups.vue";
import Institutions from "@/views/datasets/Institutions.vue";
import InstitutionTypes from "@/views/datasets/InstitutionTypes.vue";
import Platforms from "@/views/datasets/Platforms.vue";
import Roles from "@/views/datasets/Roles.vue";
import SavedReports from "@/views/datasets/SavedReports.vue";
import Users from "@/views/datasets/Users.vue";
import TableConfig from "@/views/datasets/TableConfig.vue";

// 3. SYSTEM INFRASTRUCTURE & SETTINGS PANELS
import MailSettingsPanel from "@/components/panels/MailSettingsPanel.vue";
import ManualHarvestPanel from "@/components/panels/ManualHarvestPanel.vue";
import QueueWorkersPanel from "@/components/panels/QueueWorkersPanel.vue";
import Reporting from "@/components/panels/ReportingPanel.vue";
import ServerSettingsPanel from "@/components/panels/ServerSettingsPanel.vue";

// 4. USER ACCOUNT VIEWS
import AccountDashboard from "@/views/account/AccountDashboard.vue";

const t = (key, fallback) => i18n.global.t(key, fallback);

// Pinia Datastore Pipeline
export const pinia = createPinia();
pinia.use(piniaPluginPersistedState);

/* ----------------------------------------------------
    Shared Layout Constants & Route Factories
------------------------------------------------------- */
const GUEST_META = { layout: markRaw(LoginLayout), role: "Guest", level: 0 };
const AUTH_BASE = { layout: markRaw(AuthenticatedLayout), key: 0 };

function guestRoute({ path, alias, name, component, props, titleKey }) {
  return {
    path,
    ...(alias ? { alias } : {}),
    name,
    component,
    ...(props ? { props } : {}),
    meta: {
      ...GUEST_META,
      get title() {
        return t(titleKey);
      },
    },
  };
}

function authRoute({
  path,
  name,
  component,
  redirect,
  children,
  show,
  panels,
  group,
  role,
  tenantOnly,
  singleInstOnly,
  multiInstOnly,
  level,
  tab,
  titleKey,
  titleFallback,
  staticTitle,
}) {
  return {
    path,
    name,
    ...(component ? { component } : {}),
    ...(redirect ? { redirect } : {}),
    ...(children ? { children } : {}),
    ...(show !== undefined ? { show } : {}),
    ...(panels !== undefined ? { panels } : {}),
    meta: {
      ...AUTH_BASE,
      ...(group ? { group } : {}),
      role,
      ...(tenantOnly ? { tenantOnly: true } : {}),
      ...(singleInstOnly ? { singleInstOnly: true } : {}),
      ...(multiInstOnly ? { multiInstOnly: true } : {}),
      level,
      ...(tab ? { tab } : {}),
      get title() {
        return staticTitle ?? t(titleKey, titleFallback);
      },
    },
  };
}

const routes = [
  /* ----------------------------------------------------
      Unauthenticated Routes (LoginLayout)
  ------------------------------------------------------- */
  guestRoute({
    path: "/login",
    alias: "/",
    name: "Login",
    component: Login,
    titleKey: "routes.login",
  }),
  guestRoute({
    path: "/logout",
    name: "Logout",
    component: Login,
    titleKey: "routes.logout",
  }),
  guestRoute({
    path: "/forgotPassForm",
    name: "ForgotPassword",
    component: ForgotPassword,
    titleKey: "routes.forgot_password",
  }),
  guestRoute({
    path: "/resetPassForm",
    name: "ResetPassword",
    component: ResetPassword,
    props: (route) => ({ token: route.query.token, key: route.query.key }),
    titleKey: "routes.reset_password",
  }),

  /* ----------------------------------------------------
      1. Account & Overview
  ------------------------------------------------------- */
  authRoute({
    path: "/account",
    name: "Account",
    redirect: { name: "AccountDashboard" },
    group: "account",
    role: "Viewer",
    level: 1,
    titleKey: "routes.account_settings",
    children: [
      authRoute({
        path: "dashboard",
        name: "AccountDashboard",
        show: 1,
        role: "Viewer",
        level: 2,
        titleKey: "routes.dashboard",
        titleFallback: "Dashboard",
        component: AccountDashboard,
      }),
      authRoute({
        path: "profile",
        name: "Profile",
        show: 1,
        role: "Viewer",
        level: 2,
        tab: "profile",
        titleKey: "routes.my_profile",
        component: () => import("@/views/account/AccountSettings.vue"),
      }),
      authRoute({
        path: "institution",
        name: "HomeInstitution",
        show: 1,
        role: "Viewer",
        tenantOnly: true,
        level: 2,
        tab: "institution",
        titleKey: "routes.home_institution",
        component: () => import("@/views/account/AccountSettings.vue"),
      }),
      authRoute({
        path: "users",
        name: "AccountUsers",
        show: 1,
        role: "Admin",
        singleInstOnly: true,
        level: 2,
        titleKey: "routes.users",
        component: Users,
      }),
      authRoute({
        path: "roles",
        name: "AccountRoles",
        show: 1,
        role: "Admin",
        singleInstOnly: true,
        level: 2,
        titleKey: "routes.permissions",
        component: Roles,
      }),
      authRoute({
        path: "api",
        name: "API",
        show: 1,
        role: "Viewer",
        level: 2,
        tab: "api",
        titleKey: "routes.ccplus_api",
        component: () => import("@/views/account/AccountSettings.vue"),
      }),
    ],
  }),

  /* ----------------------------------------------------
      2. Organization & Access (Consortia, Institutions, Users)
  ------------------------------------------------------- */
  authRoute({
    path: "/consortia",
    name: "Consortia",
    redirect: () => {
      const authStore = useAuthStore();
      return authStore.is_serveradmin
        ? { name: "ConsortiaTable" }
        : { name: "ConsortiumSettings" };
    },
    show: 1,
    group: "org",
    role: "ConsoAdmin",
    level: 1,
    titleKey: "routes.consortia",
    children: [
      authRoute({
        path: "settings",
        name: "ConsortiumSettings",
        show: 1,
        role: "ConsoAdmin",
        level: 2,
        tab: "consortium",
        titleKey: "account.conso_settings_title",
        titleFallback: "Consortium Settings",
        component: () => import("@/views/account/AccountSettings.vue"),
      }),
      authRoute({
        path: "consortia",
        name: "ConsortiaTable",
        show: 1,
        role: "ServerAdmin",
        level: 2,
        titleKey: "routes.consortia",
        component: Consortia,
      }),
    ],
  }),

  authRoute({
    path: "/institutions",
    name: "Institutions",
    redirect: { name: "InstitutionsTable" },
    show: 1,
    panels: [],
    group: "org",
    role: "MultiInst",
    level: 1,
    titleKey: "routes.institutions",
    children: [
      authRoute({
        path: "institutions",
        name: "InstitutionsTable",
        show: 1,
        role: "MultiInst",
        level: 2,
        titleKey: "routes.institutions",
        component: Institutions,
      }),
      authRoute({
        path: "groups",
        name: "InstitutionGroupsTable",
        show: 1,
        role: "MultiInst",
        level: 2,
        titleKey: "routes.institution_groups",
        component: InstitutionGroups,
      }),
      authRoute({
        path: "types",
        name: "InstitutionsTypesTable",
        show: 1,
        role: "ConsoAdmin",
        level: 2,
        titleKey: "routes.institution_types",
        component: InstitutionTypes,
      }),
    ],
  }),

  authRoute({
    path: "/users",
    name: "Users",
    redirect: { name: "UserTable" },
    show: 1,
    panels: [],
    group: "org",
    role: "Admin",
    multiInstOnly: true,
    level: 1,
    titleKey: "routes.users",
    children: [
      authRoute({
        path: "users",
        name: "UserTable",
        show: 1,
        role: "Admin",
        level: 2,
        titleKey: "routes.users",
        component: Users,
      }),
      authRoute({
        path: "roles",
        name: "RolesTable",
        show: 1,
        role: "Admin",
        level: 2,
        titleKey: "routes.permissions",
        component: Roles,
      }),
    ],
  }),
  /* ----------------------------------------------------
      3. Data Pipeline & Reporting (Platforms, Credentials, Harvests, Reports)
  ------------------------------------------------------- */
  authRoute({
    path: "/platforms",
    name: "Platforms",
    redirect: { name: "PlatformsTable" },
    show: 1,
    group: "data",
    role: "Admin",
    level: 1,
    titleKey: "routes.platforms",
    children: [
      authRoute({
        path: "platforms",
        name: "PlatformsTable",
        show: 1,
        role: "Admin",
        level: 2,
        titleKey: "routes.platforms",
        component: Platforms,
      }),
      authRoute({
        path: "connections",
        name: "ConnectionsTable",
        show: 1,
        role: "Admin",
        level: 2,
        titleKey: "routes.connections",
        component: Connections,
      }),
    ],
  }),

  authRoute({
    path: "/credentials",
    name: "Credentials",
    redirect: { name: "CredentialsTable" },
    show: 1,
    panels: [],
    group: "data",
    role: "Admin",
    level: 1,
    titleKey: "routes.credentials",
    children: [
      authRoute({
        path: "credentials",
        name: "CredentialsTable",
        show: 1,
        role: "Admin",
        level: 2,
        titleKey: "routes.credentials",
        component: Credentials,
      }),
      authRoute({
        path: "audit",
        name: "CredentialsAudit",
        show: 1,
        role: "Admin",
        level: 2,
        titleKey: "routes.credentials_audit",
        component: CredentialsAudit,
      }),
      authRoute({
        path: "bad-credentials",
        name: "BadCredentials",
        show: 1,
        role: "Admin",
        level: 2,
        titleKey: "routes.bad_credentials",
        component: BadCredentials,
      }),
    ],
  }),

  authRoute({
    path: "/harvests",
    name: "Harvests",
    redirect: { name: "ManualHarvest" },
    group: "data",
    role: "Admin",
    level: 1,
    titleKey: "routes.harvests",
    children: [
      authRoute({
        path: "manual",
        name: "ManualHarvest",
        show: 1,
        role: "Admin",
        level: 2,
        titleKey: "routes.manual_harvest",
        component: ManualHarvestPanel,
      }),
      authRoute({
        path: "queue",
        name: "HarvestQueue",
        show: 1,
        role: "Admin",
        level: 2,
        titleKey: "routes.harvest_queue",
        component: HarvestQueue,
      }),
      authRoute({
        path: "log",
        name: "HarvestLog",
        show: 1,
        role: "Admin",
        level: 2,
        titleKey: "routes.harvest_log",
        component: HarvestLog,
      }),
      authRoute({
        path: "workers",
        name: "QueueWorkers",
        show: 1,
        role: "ServerAdmin",
        level: 2,
        titleKey: "routes.queue_workers",
        titleFallback: "Queue Workers",
        component: QueueWorkersPanel,
      }),
    ],
  }),

  authRoute({
    path: "/reports",
    name: "Reports",
    redirect: { name: "CreateReport" },
    show: 1,
    group: "data",
    role: "Viewer",
    level: 1,
    titleKey: "routes.reports",
    children: [
      authRoute({
        path: "create",
        name: "CreateReport",
        show: 1,
        role: "Viewer",
        level: 2,
        titleKey: "routes.run_build_report",
        titleFallback: "Run / Build Report",
        component: Reporting,
      }),
      authRoute({
        path: "saved",
        name: "SavedReports",
        show: 1,
        role: "Viewer",
        level: 2,
        titleKey: "routes.saved_reports",
        component: SavedReports,
      }),
    ],
  }),

  /* ----------------------------------------------------
      4. System Administration & Dev Tools (Last Positions)
  ------------------------------------------------------- */
  ...(import.meta.env.DEV
    ? [
        authRoute({
          path: "/config",
          name: "ConfigRoot",
          redirect: { name: "FormConfig" },
          show: 1,
          panels: [],
          group: "system",
          role: "ServerAdmin",
          level: 1,
          staticTitle: "Config",
          children: [
            authRoute({
              path: "forms",
              name: "FormConfig",
              show: 1,
              role: "ServerAdmin",
              level: 2,
              staticTitle: "Form Config",
              component: FormConfig,
            }),
            authRoute({
              path: "tables",
              name: "TableConfig",
              show: 1,
              role: "ServerAdmin",
              level: 2,
              staticTitle: "Table Config",
              component: TableConfig,
            }),
          ],
        }),
      ]
    : []),

  authRoute({
    path: "/server",
    name: "Server",
    redirect: { name: "ServerSettings" },
    group: "system",
    role: "ServerAdmin",
    level: 1,
    titleKey: "routes.server",
    children: [
      authRoute({
        path: "settings",
        name: "ServerSettings",
        show: 1,
        role: "ServerAdmin",
        level: 2,
        titleKey: "routes.server_settings",
        component: ServerSettingsPanel,
      }),
      authRoute({
        path: "mailsettings",
        name: "MailSettings",
        show: 1,
        role: "ServerAdmin",
        level: 2,
        titleKey: "routes.mail_settings",
        component: MailSettingsPanel,
      }),
    ],
  }),

  /* ----------------------------------------------------
      Backward-Compatible Legacy Redirects & Fallback
  ------------------------------------------------------- */
  { path: "/profile", redirect: { name: "Profile" } },
  { path: "/ccplusApi", redirect: { name: "API" } },
  { path: "/consortia/connections", redirect: { name: "ConnectionsTable" } },
  {
    path: "/:pathMatch(.*)*",
    name: "NotFound",
    redirect: { name: "Login" },
  },
];

export const router = createRouter({
  history: createWebHistory(),
  routes,
});

// Add router reference context directly to Pinia stores
pinia.use(({ store }) => {
  store.router = markRaw(router);
});

// Structural Navigation Guard
router.beforeEach(async (to) => {
  const authStore = useAuthStore();

  // 1. Guest Route Checker
  if (to.meta.role !== "Guest" && !authStore.isAuthenticated) {
    return { name: "Login" };
  }

  // 2. Privilege Level Check
  if (to.meta.level > 0 && !authStore.user) {
    return { name: "Login" };
  }

  // 3. Keep ServerAdmin off tenant-only Account subtabs
  if (to.meta.tenantOnly && authStore.is_serveradmin) {
    return { name: "AccountDashboard" };
  }

  // 4. Intercept and Handle Logout Routines
  if (to.name === "Logout") {
    await authStore.logout();
  }
});

// Sync Tab Layout Text Post-render
router.afterEach((to) => {
  const baseTitle = import.meta.env.VITE_APP_NAME || "CCPLUS";
  const ptitle = to.meta.title || "";

  let finalTitle = ptitle.length > 0 ? `${ptitle} | ${baseTitle}` : baseTitle;

  const hostname = window.location.hostname;
  if (hostname === "127.0.0.1") {
    finalTitle = `[127] ${finalTitle}`;
  } else if (hostname === "localhost") {
    finalTitle = `[loc] ${finalTitle}`;
  } else if (hostname.startsWith("192.168.")) {
    finalTitle = `[192] ${finalTitle}`;
  }

  document.title = finalTitle;
});

export default router;

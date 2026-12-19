// resources/js/config/routeIcons.js

export const ROUTE_ICONS = {
  // Account & Overview
  Account: 'mdi-view-dashboard-outline',
  AccountDashboard: 'mdi-view-dashboard-outline',
  OnboardingGuide: 'mdi-compass-outline',
  Profile: 'mdi-account-edit-outline',
  HomeInstitution: 'mdi-bank-outline',
  AccountUsers: 'mdi-account-group-outline',
  AccountRoles: 'mdi-shield-account-outline',
  API: 'mdi-api',

  // Organization & Access
  Consortia: 'mdi-domain',
  ConsortiumSettings: 'mdi-domain',
  ConsortiaTable: 'mdi-domain',
  Institutions: 'mdi-bank-outline',
  InstitutionsTable: 'mdi-bank-outline',
  InstitutionGroupsTable: 'mdi-folder-account-outline',
  InstitutionsTypesTable: 'mdi-tag-multiple-outline',
  Users: 'mdi-account-group-outline',
  UserTable: 'mdi-account-group-outline',
  RolesTable: 'mdi-shield-account-outline',

  // Data Pipeline & Reporting
  Platforms: 'mdi-layers-outline',
  Credentials: 'mdi-key-outline',
  ConnectionsTable: 'mdi-lan-connect',
  CredentialsTable: 'mdi-key-outline',
  CredentialsAudit: 'mdi-clipboard-check-outline',
  BadCredentials: 'mdi-key-alert-outline',

  Harvests: 'mdi-cloud-download-outline',
  ManualHarvest: 'mdi-play-circle-outline',
  HarvestQueue: 'mdi-playlist-play',
  HarvestLog: 'mdi-history',
  QueueWorkers: 'mdi-cog-sync-outline',

  Reports: 'mdi-file-chart-outline',
  CreateReport: 'mdi-file-chart-outline',
  SavedReports: 'mdi-content-save-outline',

  // System Administration
  ConfigRoot: 'mdi-tune',
  FormConfig: 'mdi-tune',
  TableConfig: 'mdi-table-cog',
  Server: 'mdi-server',
  ServerSettings: 'mdi-cog-outline',
  MailSettings: 'mdi-email-outline',
};

export function getRouteIcon(routeOrString) {
  const name = typeof routeOrString === 'object' ? routeOrString?.name : routeOrString;
  if (name && ROUTE_ICONS[name]) {
    return ROUTE_ICONS[name];
  }
  const path = typeof routeOrString === 'object' ? routeOrString?.path || '' : String(routeOrString || '');
  if (path.includes('account')) return ROUTE_ICONS.Account;
  if (path.includes('conso')) return ROUTE_ICONS.Consortia;
  if (path.includes('inst')) return ROUTE_ICONS.Institutions;
  if (path.includes('user')) return ROUTE_ICONS.Users;
  if (path.includes('plat')) return ROUTE_ICONS.Platforms;
  if (path.includes('cred')) return ROUTE_ICONS.Credentials;
  if (path.includes('harv')) return ROUTE_ICONS.Harvests;
  if (path.includes('rep')) return ROUTE_ICONS.Reports;
  if (path.includes('conf')) return ROUTE_ICONS.ConfigRoot;
  if (path.includes('serv')) return ROUTE_ICONS.Server;
  return 'mdi-text-box-outline';
}


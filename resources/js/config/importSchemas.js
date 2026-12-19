// resources/js/config/importSchemas.js
import { tableSetup as datasetConfig } from '@/config/datasetConfig.js';

const DATASET_IMPORT_METADATA = {
  institutions: {
    sheetName: 'Institutions',
    notes: [
      'Rows without a valid CC+ System ID or Local ID are ignored. CC+ System ID takes precedence over Local ID when matching existing records.',
      'CC+ System ID = 1 is reserved for system use and will be skipped.',
      'Only additions and updates are supported; existing institutions cannot be deleted via import.',
      'Any human-readable reference columns (such as Type Name or Group Names) are ignored on import.',
    ],
    fieldHints: {
      id: { type: 'Integer > 1', required: 'Yes*', defaultVal: 'Auto', notes: 'Required if Local ID is blank' },
      local_id: { type: 'String', required: 'Yes*', defaultVal: 'NULL', notes: 'Required if CC+ System ID is blank' },
      name: { type: 'String', required: 'Yes', defaultVal: '—', notes: 'Unique institution display name' },
      type_id: { type: 'Integer', required: 'No', defaultVal: '1', notes: 'Valid Institution Type ID (1 = Not classified)' },
      status: { type: 'String', required: 'No', defaultVal: 'Active', notes: 'Active or Inactive' },
      fte: { type: 'Integer', required: 'No', defaultVal: 'NULL', notes: 'Full-Time Equivalent count' },
      group_ids: { type: 'CSV IDs', required: 'No', defaultVal: 'NULL', notes: 'Comma-separated Institution Group IDs (e.g., 1,3,4)' },
      notes: { type: 'Text', required: 'No', defaultVal: 'NULL', notes: 'Optional administrative notes' },
    },
  },
  types: {
    sheetName: 'Institution Types',
    notes: [
      'Type ID = 1 is reserved for system use ("Not classified") and cannot be overwritten or deleted.',
      'Rows missing an ID or Institution Type name are ignored.',
      'Full Replacement mode removes existing types not present in the import file (re-assigning affected institutions to Type ID 1).',
    ],
    fieldHints: {
      id: { type: 'Integer > 1', required: 'Yes', defaultVal: '—', notes: 'Unique CC+ Institution Type ID' },
      name: { type: 'String', required: 'Yes', defaultVal: '—', notes: 'Institution Type name' },
    },
  },
  groups: {
    sheetName: 'Institution Groups',
    notes: [
      'Rows without an ID or Group Name are ignored.',
      'If Member IDs is left blank on an existing group, current group membership is preserved without changes.',
      'Human-readable reference columns (such as Type Name or Member Names) are ignored on import.',
    ],
    fieldHints: {
      id: { type: 'Integer', required: 'Yes', defaultVal: '—', notes: 'Unique CC+ Institution Group ID' },
      name: { type: 'String', required: 'Yes', defaultVal: '—', notes: 'Institution Group name' },
      type_id: { type: 'Integer', required: 'No', defaultVal: 'NULL', notes: 'Optional Institution Type restriction ID' },
      member_ids: { type: 'CSV IDs', required: 'No', defaultVal: 'No change', notes: 'Comma-separated Institution IDs (e.g., 1,3,4)' },
    },
  },
  users: {
    sheetName: 'Users',
    notes: [
      'User ID = 1 is reserved for system use and will be ignored.',
      'Existing users are matched first by ID, then by Email Address. Leave Password blank to keep an existing user’s current password.',
      'Human-readable columns placed after Group Role(s) (such as Institution Name) are ignored on import.',
    ],
    fieldHints: {
      id: { type: 'Integer > 1', required: 'Yes*', defaultVal: 'Auto', notes: 'Required (or 0 for new user)' },
      email: { type: 'Email', required: 'Yes', defaultVal: '—', notes: 'Unique user login email' },
      password: { type: 'String', required: 'Yes*', defaultVal: 'Unchanged', notes: 'Required for new users; blank keeps existing' },
      name: { type: 'String', required: 'No', defaultVal: 'NULL', notes: 'Full display name' },
      phone: { type: 'String', required: 'No', defaultVal: 'NULL', notes: 'Contact phone number' },
      status: { type: 'String', required: 'No', defaultVal: 'Active', notes: 'Active or Inactive' },
      inst_id: { type: 'Integer', required: 'No', defaultVal: '1', notes: 'Home Institution CC+ System ID' },
      inst_roles: { type: 'CSV pairs', required: 'No', defaultVal: 'Viewer', notes: 'Format: Role:inst_id (e.g., Admin:2,Viewer:3)' },
      group_roles: { type: 'CSV pairs', required: 'No', defaultVal: 'NULL', notes: 'Format: Role:group_id (e.g., Manager:1)' },
    },
  },
  connections: {
    sheetName: 'Connections',
    notes: [
      'In "Additions & Updates" mode (default), listed Institution and Group IDs are merged with your existing connections. In "Full Replacement" mode, each Platform ID row replaces all report mappings for that platform (omitted platforms are left unchanged).',
      'Including Institution ID 1 in any Insts column establishes a consortium-wide connection for that report (ignoring other IDs for that report).',
      'Human-readable columns (Platform Name, Available Reports, Customer ID, Requestor ID, API Key) are included for reference only and ignored on import.',
    ],
    fieldHints: {
      id: { type: 'Integer > 0', required: 'Yes*', defaultVal: '—', notes: 'Unique CC+ Global Platform ID (required unless matching by Platform Name)' },
      platform_id: { type: 'Integer > 0', required: 'Yes*', defaultVal: '—', notes: 'Unique CC+ Global Platform ID' },
      platform: { type: 'String', required: 'No', defaultVal: 'Ignored', notes: 'Readability only; used as fallback if ID is blank' },
      available_reports: { type: 'String', required: 'No', defaultVal: 'Ignored', notes: 'Readability only; reports supported by this platform' },
      req_customer_id: { type: 'Reference', required: 'No', defaultVal: 'Ignored', notes: 'Readability only; shows "Required" if Customer ID is required (shaded gray if not)' },
      req_requestor_id: { type: 'Reference', required: 'No', defaultVal: 'Ignored', notes: 'Readability only; shows "Required" if Requestor ID is required (shaded gray if not)' },
      req_api_key: { type: 'Reference', required: 'No', defaultVal: 'Ignored', notes: 'Readability only; shows "Required" if API Key is required (shaded gray if not)' },
      pr_insts: { type: 'CSV IDs', required: 'No', defaultVal: 'None', notes: 'Institution IDs connected for PR (1 = Conso-wide)' },
      pr_groups: { type: 'CSV IDs', required: 'No', defaultVal: 'None', notes: 'Institution Group IDs connected for PR' },
      dr_insts: { type: 'CSV IDs', required: 'No', defaultVal: 'None', notes: 'Institution IDs connected for DR (1 = Conso-wide)' },
      dr_groups: { type: 'CSV IDs', required: 'No', defaultVal: 'None', notes: 'Institution Group IDs connected for DR' },
      tr_insts: { type: 'CSV IDs', required: 'No', defaultVal: 'None', notes: 'Institution IDs connected for TR (1 = Conso-wide)' },
      tr_groups: { type: 'CSV IDs', required: 'No', defaultVal: 'None', notes: 'Institution Group IDs connected for TR' },
      ir_insts: { type: 'CSV IDs', required: 'No', defaultVal: 'None', notes: 'Institution IDs connected for IR (1 = Conso-wide)' },
      ir_groups: { type: 'CSV IDs', required: 'No', defaultVal: 'None', notes: 'Institution Group IDs connected for IR' },
    },
  },

  credentials: {
    sheetName: 'Credentials',
    notes: [
      'Matches rows by Institution ID (or Local ID / Institution Name) + Platform ID (or Platform Name).',
      'New (Platform, Institution) pairs automatically create a platform connection; untouched rows from a Setup Sheet are skipped.',
      'PR, DR, TR, IR columns accept Y / Yes / 1 to enable a supported report, or N / No / 0 to disable it (shaded gray cells are unsupported by that platform).',
      'Customer ID, Requestor ID, and API Key cells shaded gray are not required by that platform; leaving a required field blank or "Required" sets the credential status to Incomplete.',
    ],
    fieldHints: {
      inst_id: { type: 'Integer > 0', required: 'Yes*', defaultVal: '—', notes: 'Unique CC+ System ID (1 = Consortium-wide; or match via Local ID / Institution Name)' },
      local_id: { type: 'String', required: 'No', defaultVal: 'Ignored', notes: 'Optional institution match key if Institution ID is blank' },
      institution: { type: 'String', required: 'No', defaultVal: 'Ignored', notes: 'Readability only; used as fallback if IDs are blank' },
      prov_id: { type: 'Integer > 0', required: 'Yes*', defaultVal: '—', notes: 'Unique CC+ Global Platform ID (or match via Platform Name)' },
      platform: { type: 'String', required: 'No', defaultVal: 'Ignored', notes: 'Readability only; used as fallback if Platform ID is blank' },
      PR: { type: 'Y / N', required: 'No', defaultVal: 'Y (if avail)', notes: 'Platform Reports: Y = connect, N = disconnect (gray = unsupported)' },
      DR: { type: 'Y / N', required: 'No', defaultVal: 'Y (if avail)', notes: 'Database Reports: Y = connect, N = disconnect (gray = unsupported)' },
      TR: { type: 'Y / N', required: 'No', defaultVal: 'Y (if avail)', notes: 'Title Reports: Y = connect, N = disconnect (gray = unsupported)' },
      IR: { type: 'Y / N', required: 'No', defaultVal: 'Y (if avail)', notes: 'Item Reports: Y = connect, N = disconnect (gray = unsupported)' },
      customer_id: { type: 'String', required: 'If req.', defaultVal: 'Null', notes: 'SUSHI Customer ID ("Required" = required by platform; gray = not required)' },
      requestor_id: { type: 'String', required: 'If req.', defaultVal: 'Null', notes: 'SUSHI Requestor ID ("Required" = required by platform; gray = not required)' },
      api_key: { type: 'String', required: 'If req.', defaultVal: 'Null', notes: 'SUSHI API Key ("Required" = required by platform; gray = not required)' },
      extra_args: { type: 'String', required: 'No', defaultVal: 'Null', notes: 'Optional extra SUSHI query parameters (key=val&...)' },
    },
  },

    platforms: {
    sheetName: 'Platforms',
    notes: [
      'Only additions and updates are supported; existing platforms are never deleted via import.',
      'Platforms are matched by Registry ID first, then by Platform Name.',
      'Boolean flags accept Y/N, Yes/No, Active/Inactive, or 1/0.',
    ],
    fieldHints: {
      registry_id: { type: 'Integer', required: 'No', defaultVal: 'NULL', notes: 'COUNTER Registry ID (falls back to Platform Name)' },
      name: { type: 'String', required: 'Yes', defaultVal: '—', notes: 'Platform display name' },
      release: { type: 'String', required: 'Yes', defaultVal: '5.1', notes: 'COUNTER release (e.g., 5, 5.1)' },
      status: { type: 'Y / N', required: 'No', defaultVal: 'Y', notes: 'Active status (Y/N or Active/Inactive)' },
      service_url: { type: 'URL', required: 'Yes', defaultVal: '—', notes: 'COUNTER SUSHI service endpoint URL' },
      refreshable: { type: 'Y / N', required: 'No', defaultVal: 'Y', notes: 'Sync metadata from COUNTER Registry' },
      day_of_month: { type: '1–28', required: 'No', defaultVal: '15', notes: 'Scheduled monthly harvest day (1–28)' },
      pr: { type: 'Y / N', required: 'No', defaultVal: 'Y', notes: 'Supports Platform Reports' },
      dr: { type: 'Y / N', required: 'No', defaultVal: 'N', notes: 'Supports Database Reports' },
      tr: { type: 'Y / N', required: 'No', defaultVal: 'N', notes: 'Supports Title Reports' },
      ir: { type: 'Y / N', required: 'No', defaultVal: 'N', notes: 'Supports Item Reports' },
      customer_id: { type: 'Y / N', required: 'No', defaultVal: 'Y', notes: 'Requires customer_id credential' },
      requestor_id: { type: 'Y / N', required: 'No', defaultVal: 'N', notes: 'Requires requestor_id credential' },
      api_key: { type: 'Y / N', required: 'No', defaultVal: 'N', notes: 'Requires api_key credential' },
      platform_parm: { type: 'String', required: 'No', defaultVal: 'NULL', notes: 'Provider-specific platform parameter' },
      extra_args: { type: 'String', required: 'No', defaultVal: 'NULL', notes: 'Optional extra SUSHI parameters' },
    },
  },
};

/**
 * Builds the live import schema dynamically from datasetConfig[datasetKey].exportFields
 * so column order, headers, and newly added/removed fields never drift out of sync.
 */
export function getImportSchema(datasetKey) {
  const cfg = datasetConfig?.[datasetKey];
  const meta = DATASET_IMPORT_METADATA[datasetKey];
  if (!cfg || !meta) return null;

  const exportKeys =
    Array.isArray(cfg.exportFields) && cfg.exportFields.length > 0
      ? cfg.exportFields
      : Object.keys(meta.fieldHints || {});

  const columns = exportKeys.map((fieldName) => {
    const fieldDef = cfg.fields?.find((f) => f.name === fieldName) || {};
    const hint = meta.fieldHints?.[fieldName];
    const isRequired = Boolean(fieldDef.required || cfg.required?.includes(fieldName));

    return {
      field: fieldName,
      header: fieldDef.label || fieldName,
      type: hint?.type || fieldDef.type || 'String',
      required: hint?.required || (isRequired ? 'Yes' : 'No'),
      defaultVal:
        hint?.defaultVal ||
        (fieldDef.addValue !== undefined && fieldDef.addValue !== '' ? String(fieldDef.addValue) : 'NULL'),
      notes: hint?.notes || fieldDef.helperText || 'Readability / reference column (ignored if unmapped on import)',
    };
  });

  return {
    datasetKey,
    sheetName: meta.sheetName,
    notes: meta.notes,
    columns,
  };
}

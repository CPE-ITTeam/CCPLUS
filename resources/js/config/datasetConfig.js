// resources/js/config/datasetConfig.js
import i18n from "@/plugins/i18n.js";
import {
  getLanguageOptions,
  getThemeOptions,
  getTimezoneOptions,
} from "@/config/localization.js";

const t = (key) => i18n.global.t(key);

// ─────────────────────────────────────────────────────────────────────────
// STEP 1: THE DEFAULTS DEFINITION
// ─────────────────────────────────────────────────────────────────────────
const FIELD_DEFAULTS = {
  type: "text",
  editable: true, // Accepts: true | false | ['Add'] | ['Edit']
  editableBy: null, // Accepts: null | ['ConsoAdmin', 'ServerAdmin'] | ['ServerAdmin']
  readOnlyFormat: null, // Accepts: null | 'lines'
  visible: true, // Accepts: true | false | ['Add'] | ['Edit']
  icon: "",
  helperText: "",
  options: null,
  truncate: 60, // Accepts: number (character limit) | null | false (disable truncation)
  cols: 12,
  min: null,
  max: null,
  tableOrder: null,
};

const TYPE_DEFAULTS = {
  text: { typeLabel: "Text", header: "start", searchable: true },
  email: { typeLabel: "Email", header: "start", searchable: true },
  date: { typeLabel: "Date", header: "start", searchable: true },
  select: { typeLabel: "Select (Single)", header: "start", searchable: true },
  selectObj: {
    typeLabel: "Select (Object)",
    header: "start",
    searchable: false,
  },
  number: { typeLabel: "Number", header: "center", searchable: false },
  toggle: { typeLabel: "Toggle Icon", header: "center", searchable: false },
  boolean: { typeLabel: "Boolean Switch", header: "center", searchable: false },
  chip: {
    typeLabel: "Chip (Read-Only)",
    header: "center",
    editable: false,
    searchable: false,
  },
  array: { typeLabel: "Array", header: null, searchable: false },
  mselect: { typeLabel: "Multi-Select", header: null, searchable: false },
  textarea: { typeLabel: "Textarea", header: null, searchable: true },
  password: { typeLabel: "Password", header: null, searchable: false },
  passconf: { typeLabel: "Password Confirm", header: null, searchable: false },
  ymrange: { typeLabel: "Year-Month Range", header: null, searchable: false },
};

const FIELD_TYPE_OPTIONS = Object.entries(TYPE_DEFAULTS)
  .map(([value, cfg]) => ({
    value,
    title: cfg.typeLabel || value.charAt(0).toUpperCase() + value.slice(1),
  }))
  .sort((a, b) => a.title.localeCompare(b.title));

// ─────────────────────────────────────────────────────────────────────────
// STEP 2: SCHEMA PERMISSION HELPERS
// ─────────────────────────────────────────────────────────────────────────
export const isFieldVisible = (field, mode) => {
  if (Array.isArray(field.visible)) return field.visible.includes(mode);
  return Boolean(field.visible);
};

export const isFieldEditable = (field, mode) => {
  if (Array.isArray(field.editable)) return field.editable.includes(mode);
  return Boolean(field.editable);
};

// ─────────────────────────────────────────────────────────────────────────
// STEP 3: RAW DATASET CONFIGURATIONS
// ─────────────────────────────────────────────────────────────────────────
const rawTableSetup = {
  // ─── /config/forms (FormConfig • key: formConfig) ───
  formConfig: {
    urlRoot: "/api/config",
    title: "Form Layout Config",
    fields: [
      // ─── TABLE COLUMNS (INLINE EDITABLE + DRAG REORDER) ───
      {
        name: "order",
        label: "Position",
        shortLabel: "#",
        type: "number",
        header: "center",
        tableOrder: 1,
        min: 1,
        searchable: false,
        cols: 4,
      },
      {
        name: "label",
        label: "Label",
        tableOrder: 2,
        cols: 6,
      },
      {
        name: "labelKey",
        label: "Translation Key",
        shortLabel: "i18n Key",
        tableOrder: 3,
        cols: 6,
      },
      {
        name: "dataset",
        label: "Dataset",
        shortLabel: "Dataset",
        type: "select",
        header: null,
        editable: false,
        visible: false,
        options: "fromLoader",
        optVal: "value",
        optTxt: "title",
        isFilter: true,
        filterCol: "dataset",
      },
      {
        name: "type",
        filterType: "multi",
        label: "Type",
        shortLabel: "Type",
        type: "select",
        header: "start",
        tableOrder: 3,
        options: FIELD_TYPE_OPTIONS,
        optVal: "value",
        optTxt: "title",
        isFilter: true,
        filterCol: "type",
        cols: 6,
      },
      {
        name: "cols",
        label: "Cols (1–12)",
        shortLabel: "Cols",
        type: "number",
        tableOrder: 4,
        min: 1,
        max: 12,
        cols: 4,
      },
      {
        name: "breakBefore",
        label: "Start New Row",
        shortLabel: "Break",
        type: "boolean",
        tableOrder: 5,
        cols: 4,
      },
      {
        name: "showOnAdd",
        label: "Show on Add",
        shortLabel: "Add",
        type: "boolean",
        header: "center",
        tableOrder: 6,
        cols: 3,
      },
      {
        name: "showOnEdit",
        label: "Show on Edit",
        shortLabel: "Edit",
        type: "boolean",
        header: "center",
        tableOrder: 7,
        cols: 3,
      },
      {
        name: "visible",
        label: "Show in Form",
        header: null,
        visible: false,
      },
      {
        name: "editable",
        label: "Editable",
        type: "boolean",
        header: "center",
        tableOrder: 7,
        cols: 4,
      },
      {
        name: "required",
        label: "Required",
        shortLabel: "Req",
        type: "boolean",
        tableOrder: 8,
        cols: 4,
      },

      // ─── DIALOG / FILTER ONLY (HIDDEN FROM TABLE) ───
      {
        name: "name",
        label: "Field Name",
        shortLabel: "Name",
        header: null,
        editable: false,
      },
      {
        name: "editableBy",
        label: "Editable By",
        type: "mselect",
        header: null,
        options: ["ConsoAdmin", "ServerAdmin"],
        cols: 6,
      },
      {
        name: "addValue",
        label: "Default on Add",
        shortLabel: "Default",
        header: null,
        cols: 6,
      },
      {
        name: "icon",
        label: "Icon",
        header: null,
        breakBefore: true,
        cols: 4,
      },
      {
        name: "helperText",
        label: "Helper Text",
        shortLabel: "Helper",
        header: null,
        cols: 8,
      },
      {
        name: "options",
        label: "Options",
        header: null,
        editable: false,
        hideIfEmpty: true,
        cols: 4,
      },
      {
        name: "optionsDetail",
        label: "Option Values",
        header: null,
        editable: false,
        hideIfEmpty: true,
        cols: 8,
      },
    ],
    required: [],
    static: [],
    bulkOptions: [],
    exportFields: [
      "dataset",
      "order",
      "name",
      "label",
      "type",
      "cols",
      "breakBefore",
      "visible",
      "editable",
      "editableBy",
      "required",
      "addValue",
      "icon",
      "helperText",
      "options",
    ],
    sortby: ["dataset"],
  },

  // ─── /config/tables (TableConfig • key: tableConfig) ───
  tableConfig: {
    urlRoot: "/api/config",
    title: "Table & Filter Config",
    fields: [
      // ─── TABLE COLUMNS (INLINE EDITABLE + DRAG REORDER) ───
      {
        name: "tableOrder",
        label: "Column #",
        shortLabel: "#",
        type: "number",
        header: "center",
        tableOrder: 1,
        min: 1,
        searchable: false,
        cols: 4,
      },
      {
        name: "label",
        label: "Label",
        tableOrder: 2,
        cols: 4,
      },
      {
        name: "labelKey",
        label: "Translation Key",
        shortLabel: "i18n Key",
        tableOrder: 3,
        cols: 6,
        header: null,
      },
      {
        name: "shortLabel",
        label: "Short Label",
        shortLabel: "Short",
        tableOrder: 3,
        cols: 4,
      },
      {
        name: "type",
        filterType: "multi",
        label: "Type",
        shortLabel: "Type",
        type: "select",
        header: "start",
        tableOrder: 4,
        options: FIELD_TYPE_OPTIONS,
        optVal: "value",
        optTxt: "title",
        isFilter: true,
        filterCol: "type",
        cols: 4,
      },
      {
        name: "header",
        label: "Header Alignment",
        shortLabel: "Align",
        type: "select",
        header: "center",
        tableOrder: 5,
        options: [
          { value: "start", title: "Start (Left)" },
          { value: "center", title: "Center" },
          { value: "end", title: "End (Right)" },
          { value: null, title: "Hidden (null)" },
        ],
        optVal: "value",
        optTxt: "title",
        cols: 4,
      },
      {
        name: "truncate",
        label: "Truncate",
        shortLabel: "Trunc",
        type: "number",
        min: 0,
        header: "center",
        tableOrder: 6,
        cols: 4,
      },
      {
        name: "searchable",
        label: "Searchable",
        shortLabel: "Search",
        type: "boolean",
        tableOrder: 7,
        cols: 6,
      },
      {
        name: "isFilter",
        label: "Filter?",
        shortLabel: "Filter",
        type: "boolean",
        tableOrder: 8,
        cols: 6,
      },

      // ─── DIALOG / FILTER ONLY (HIDDEN FROM TABLE) ───
      {
        name: "name",
        label: "Field Name",
        shortLabel: "Name",
        header: null,
        editable: false,
      },
      {
        name: "filterCol",
        label: "Filter Col",
        header: null,
        cols: 6,
      },
      {
        name: "groupBy",
        label: "Group By",
        header: null,
        cols: 6,
      },
      {
        name: "optVal",
        label: "Option Value Key",
        shortLabel: "Opt Val",
        header: null,
        cols: 6,
      },
      {
        name: "optTxt",
        label: "Option Text Key",
        shortLabel: "Opt Txt",
        header: null,
        cols: 6,
      },
      // ─── TABLE COLUMNS (INLINE EDITABLE + DRAG REORDER) ───
      {
        name: "dataset",
        label: "Dataset",
        shortLabel: "Dataset",
        type: "select",
        header: "start",
        tableOrder: 1,
        editable: false,
        options: "fromLoader",
        optVal: "value",
        optTxt: "title",
        isFilter: true,
        filterCol: "dataset",
      },
    ],
    required: [],
    static: [],
    bulkOptions: [],
    exportFields: [
      "dataset",
      "tableOrder",
      "name",
      "label",
      "shortLabel",
      "header",
      "truncate",
      "searchable",
      "isFilter",
      "filterCol",
      "type",
      "optVal",
      "optTxt",
      "groupBy",
    ],
    sortby: [
      { key: "dataset", order: "asc" },
      { key: "tableOrder", order: "asc" },
    ],
  },

  // ─── /consortia (Consortia • key: consortia) ───
  consortia: {
    urlRoot: "/api/consortia",
    get title() {
      return t("datasets.consortia.title");
    },
    required: ["name", "ccp_key", "email", "admin_pass", "admin_confirm_pass"],
    fields: [
      {
        name: "status",
        get label() {
          return t("fields.status");
        },
        type: "toggle",
        options: "fromLoader",
        addValue: "Active",
        editableBy: ["ServerAdmin"],
        isFilter: true,
        order: 1,
        tableOrder: 1,
      },
      {
        name: "name",
        get label() {
          return t("fields.consortium_name");
        },
        order: 2,
        cols: 7,
        tableOrder: 2,
      },
      {
        name: "ccp_key",
        get label() {
          return t("fields.database_key");
        },
        editable: ["Add"],
        header: null,
        order: 3,
        cols: 5,
        tableOrder: 8,
      },
      {
        name: "admin_name",
        get label() {
          return t("fields.admin_contact");
        },
        order: 4,
        cols: 6,
        tableOrder: 3,
      },
      {
        name: "email",
        get label() {
          return t("fields.consortium_email");
        },
        type: "email",
        order: 5,
        cols: 6,
        tableOrder: 4,
      },
      {
        name: "fiscalYr",
        get label() {
          return t("fields.fiscal_year_start");
        },
        type: "select",
        options: "fromLoader",
        optVal: "label",
        optTxt: "label",
        order: 6,
        cols: 6,
        tableOrder: 5,
      },
      {
        name: "language",
        get label() {
          return t("fields.default_language");
        },
        type: "select",
        get options() {
          return getLanguageOptions();
        },
        optVal: "id",
        optTxt: "name",
        header: "center",
        order: 7,
        cols: 6,
        tableOrder: 6,
      },
      {
        name: "theme",
        get label() {
          return t("fields.color_theme");
        },
        type: "select",
        get options() {
          return getThemeOptions();
        },
        optVal: "id",
        optTxt: "name",
        addValue: "light",
        order: 8,
        cols: 6,
        tableOrder: 7,
      },
      {
        name: "time_zone",
        get label() {
          return t("server.time_zone");
        },
        type: "select",
        get options() {
          return getTimezoneOptions();
        },
        optVal: "id",
        optTxt: "name",
        header: null,
        order: 9,
        cols: 6,
        tableOrder: 11,
      },
      {
        name: "admin_pass",
        get label() {
          return t("fields.admin_password");
        },
        type: "password",
        visible: ["Add"],
        order: 10,
        cols: 6,
        tableOrder: 9,
      },
      {
        name: "admin_confirm_pass",
        get label() {
          return t("fields.confirm_password");
        },
        type: "passconf",
        visible: ["Add"],
        order: 11,
        cols: 6,
        tableOrder: 10,
      },
    ],
    static: [],
    bulkOptions: ["Set Active", "Set Inactive", "Delete"],
    sortby: "name",
  },

  // ─── /credentials/audit (CredentialsAudit • key: audit) ───
  audit: {
    urlRoot: "/api/audit",
    title: "",
    fields: [
      // ─── TABLE COLUMNS ───
      {
        name: "plat_name",
        get label() {
          return t("fields.platform");
        },
        editable: false,
        truncate: 55,
      },
      {
        name: "plat_id",
        get label() {
          return t("fields.platform_id");
        },
        type: "number",
        editable: false,
        header: null,
      },
      {
        name: "plat_valid",
        get label() {
          return t("fields.platform_valid");
        },
        type: "toggle",
      },
      {
        name: "json_item",
        get label() {
          return t("fields.json_platform_item");
        },
        editable: false,
      },
      {
        name: "json_host",
        get label() {
          return t("fields.data_host");
        },
        editable: false,
      },
      {
        name: "inst_name",
        get label() {
          return t("fields.institution");
        },
        editable: false,
        truncate: 55,
      },
      {
        name: "inst_id",
        get label() {
          return t("fields.institution_id");
        },
        type: "number",
        editable: false,
        header: null,
      },
      {
        name: "inst_valid",
        get label() {
          return t("fields.institution_valid");
        },
        type: "toggle",
      },
      {
        name: "json_inst",
        get label() {
          return t("fields.json_institution");
        },
        editable: false,
      },
      {
        name: "group_ids",
        get label() {
          return t("fields.group_ids");
        },
        type: "array",
        editable: false,
      },

      // ─── TOOLBAR FILTERS ───
      {
        name: "is_conso",
        get label() {
          return t("fields.consortial", "Consortial");
        },
        type: "toggle",
        options: "",
        isFilter: true,
        filterCol: "is_conso",
      },
      {
        name: "platforms",
        get label() {
          return t("fields.platforms");
        },
        type: "mselect",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        isFilter: true,
        filterCol: "plat_id",
      },
      {
        name: "institutions",
        get label() {
          return t("fields.institutions");
        },
        type: "mselect",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        isFilter: true,
        filterCol: "inst_id",
      },
      {
        name: "groups",
        get label() {
          return t("fields.groups");
        },
        type: "mselect",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        groupBy: "type_name",
        isFilter: true,
        filterCol: "group_ids",
      },

      {
        name: "valid_types",
        get label() {
          return t("fields.validation");
        },
        type: "select",
        options: "fromLoader",
        isFilter: true,
        filterCol: "valid_state",
      },
      {
        name: "no_inst",
        get label() {
          return t("fields.hide_no_json_inst");
        },
        type: "toggle",
        options: ["Inactive", "Active"],
        isFilter: true,
        filterCol: "inst_set",
      },
      {
        name: "no_plat",
        get label() {
          return t("fields.hide_no_json_plat");
        },
        type: "toggle",
        options: ["Inactive", "Active"],
        isFilter: true,
        filterCol: "plat_set",
      },
      {
        name: "no_host",
        get label() {
          return t("fields.hide_no_json_host");
        },
        type: "toggle",
        options: ["Inactive", "Active"],
        isFilter: true,
        filterCol: "host_set",
      },
    ],
    required: [],
    static: ["inst_id", "plat_id", "statuses", "valid_types", "group_ids"],
    bulkOptions: [
      "Set Institution Validated",
      "Set Platform Validated",
      "Clear Validation",
    ],
    exportFields: [
      "plat_name",
      "inst_name",
      "json_host",
      "json_item",
      "json_inst",
    ],
    sortby: "plat_name",
  },

  // ─── /credentials/bad-credentials (BadCredentials • key: badCredentials) ───
  badCredentials: {
    urlRoot: "/api/harvests/bad-credentials",
    title: "Bad Credentials",
    fields: [
      {
        name: "inst_name",
        get label() {
          return t("fields.institution");
        },
        editable: false,
      },
      {
        name: "prov_name",
        get label() {
          return t("fields.platform");
        },
        editable: false,
      },
      {
        name: "error",
        get label() {
          return t("fields.result");
        },
        editable: false,
      },
      {
        name: "updated",
        get label() {
          return t("fields.result_date");
        },
        type: "date",
        editable: false,
      },
      {
        name: "actions",
        get label() {
          return t("tables.actions");
        },
        sortable: false,
        editable: false,
      },
    ],
    required: [],
    static: ["id"],
    bulkOptions: [],
    exportFields: ["inst_name", "prov_name", "d_status", "updated"],
    sortby: "inst_name",
  },

  // ─── /credentials/credentials (CredentialsTable • key: credentials) ───
  credentials: {
    urlRoot: "/api/credentials",
    get title() {
      return t("datasets.credentials.title");
    },
    fields: [
      // ─── TABLE COLUMNS ───
      {
        name: "status",
        get label() {
          return t("fields.status");
        },
        type: "toggle",
        options: "",
        addValue: "Enabled",
        tableOrder: 1,
      },
      {
        name: "institution",
        get label() {
          return t("fields.institution");
        },
        editable: false,
        tableOrder: 2,
      },
      {
        name: "local_id",
        get label() {
          return t("fields.local_id");
        },
        tableOrder: 3,
      },
      {
        name: "platform",
        get label() {
          return t("fields.platform");
        },
        editable: false,
        tableOrder: 4,
      },
      {
        name: "PR",
        label: "PR",
        type: "toggle",
        tableOrder: 5,
      },
      {
        name: "DR",
        label: "DR",
        type: "toggle",
        tableOrder: 6,
      },
      {
        name: "TR",
        label: "TR",
        type: "toggle",
        tableOrder: 7,
      },
      {
        name: "IR",
        label: "IR",
        type: "toggle",
        tableOrder: 8,
      },
      {
        name: "customer_id",
        get label() {
          return t("fields.customer_id");
        },
        shortLabel: "Cust ID",
        tableOrder: 9,
      },
      {
        name: "requestor_id",
        get label() {
          return t("fields.requestor_id");
        },
        shortLabel: "Req ID",
        tableOrder: 10,
      },
      {
        name: "api_key",
        get label() {
          return t("fields.api_key");
        },
        shortLabel: "API Key",
        tableOrder: 11,
      },
      {
        name: "error",
        get label() {
          return t("fields.last_harvest");
        },
        editable: false,
        tableOrder: 12,
      },

      // ─── TOOLBAR FILTERS ───
      {
        name: "is_conso",
        get label() {
          return t("fields.consortial", "Consortial");
        },
        type: "toggle",
        options: "",
        header: null,
        isFilter: true,
        filterCol: "is_conso",
        tableOrder: 13,
      },
      {
        name: "platforms",
        get label() {
          return t("fields.platforms");
        },
        type: "mselect",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        isFilter: true,
        filterCol: "prov_id",
        tableOrder: 14,
      },
      {
        name: "institutions",
        get label() {
          return t("fields.institutions");
        },
        type: "mselect",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        isFilter: true,
        filterCol: "inst_id",
        tableOrder: 15,
      },
      {
        name: "groups",
        get label() {
          return t("fields.groups_multi");
        },
        type: "mselect",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        groupBy: "type_name",
        isFilter: true,
        filterCol: "group_ids",
        tableOrder: 16,
      },

      // ─── HIDDEN FORM / EXPORT IDS ───
      {
        name: "inst_id",
        get label() {
          return t("fields.institution_id");
        },
        type: "number",
        editable: false,
        header: null,
        tableOrder: 17,
      },
      {
        name: "prov_id",
        get label() {
          return t("fields.platform_id");
        },
        type: "number",
        editable: false,
        header: null,
        tableOrder: 18,
      },
    ],
    required: [
      "institutions",
      "platforms",
      "customer_id",
      "requestor_id",
      "api_key",
    ],
    static: [
      "is_conso",
      "groups",
      "statuses",
      "results",
      "inst_id",
      "prov_id",
      "local_id",
    ],
    bulkOptions: ["Enable", "Disable", "Delete"],
    exportFields: [
      "inst_id",
      "local_id",
      "institution",
      "prov_id",
      "platform",
      "PR",
      "DR",
      "TR",
      "IR",
      "customer_id",
      "requestor_id",
      "api_key",
    ],
    sortby: "platform",
  },

  // ─── /harvests/log (HarvestLog • key: harvests) ───
  harvests: {
    urlRoot: "/api/harvests",
    title: "",
    fields: [
      // ─── TABLE COLUMNS ───
      {
        name: "inst_name",
        get label() {
          return t("fields.institution");
        },
        editable: false,
      },
      {
        name: "prov_name",
        get label() {
          return t("fields.platform");
        },
        editable: false,
      },
      {
        name: "release",
        get label() {
          return t("fields.release");
        },
        editable: false,
        header: "center",
      },
      {
        name: "yearmon",
        get label() {
          return t("fields.usage_date");
        },
        editable: false,
        header: "center",
      },
      {
        name: "report_name",
        get label() {
          return t("fields.report");
        },
        editable: false,
        header: "center",
      },
      {
        name: "harvest_id",
        get label() {
          return t("fields.harvest_id");
        },
        editable: false,
        header: "start",
      },
      {
        name: "error",
        get label() {
          return t("fields.result");
        },
        editable: false,
        header: "center",
      },
      {
        name: "updated",
        get label() {
          return t("fields.result_date");
        },
        type: "date",
        editable: false,
        header: "center",
      },
      {
        name: "rawfile",
        get label() {
          return t("fields.raw_datafile");
        },
        editable: false,
        header: null,
      },
      {
        name: "retryUrl",
        get label() {
          return t("fields.retry_url");
        },
        editable: false,
        header: null,
      },

      // ─── TOOLBAR FILTERS ───
      {
        name: "is_conso",
        get label() {
          return t("fields.consortial", "Consortial");
        },
        type: "toggle",
        options: "",
        isFilter: true,
        filterCol: "is_conso",
      },
      {
        name: "platforms",
        get label() {
          return t("fields.platforms");
        },
        type: "mselect",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        isFilter: true,
        filterCol: "prov_id",
      },
      {
        name: "institutions",
        get label() {
          return t("fields.institutions");
        },
        type: "mselect",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        isFilter: true,
        filterCol: "inst_id",
      },
      {
        name: "groups",
        get label() {
          return t("fields.institution_groups");
        },
        type: "mselect",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        groupBy: "type_name",
        isFilter: true,
        filterCol: "inst_id",
      },

      {
        name: "reports",
        get label() {
          return t("fields.reports");
        },
        type: "mselect",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        isFilter: true,
        filterCol: "report_id",
      },
      {
        name: "updates",
        get label() {
          return t("fields.updated");
        },
        type: "select",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        filterCol: "timeframes",
        isFilter: true,
      },
      {
        name: "ymrange",
        get label() {
          return t("fields.usage_dates");
        },
        type: "ymrange",
        isFilter: true,
        filterCol: "yearmon",
      },
      {
        name: "codes",
        get label() {
          return t("fields.error_codes");
        },
        type: "mselect",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        isFilter: true,
        filterCol: "error_id",
      },
      {
        name: "statuses",
        get label() {
          return t("fields.statuses");
        },
        type: "mselect",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        isFilter: true,
        filterCol: "d_status",
      },
    ],
    required: [],
    static: ["id", "is_conso", "rawfile", "retryUrl"],
    bulkOptions: ["Restart", "Restart as r5", "Restart as r5.1", "Delete"],
    exportFields: [],
    sortby: "updated",
  },

  // ─── /harvests/queue (HarvestQueue • key: jobs) ───
  jobs: {
    urlRoot: "/api/jobs",
    title: "",
    fields: [
      // ─── TABLE COLUMNS ───
      {
        name: "inst_name",
        get label() {
          return t("fields.institution");
        },
        editable: false,
      },
      {
        name: "prov_name",
        get label() {
          return t("fields.platform");
        },
        editable: false,
      },
      {
        name: "release",
        get label() {
          return t("fields.release");
        },
        editable: false,
        header: "center",
      },
      {
        name: "yearmon",
        get label() {
          return t("fields.usage_date");
        },
        editable: false,
        header: "center",
      },
      {
        name: "report_name",
        get label() {
          return t("fields.report");
        },
        editable: false,
        header: "center",
      },
      {
        name: "harvest_id",
        get label() {
          return t("fields.harvest_id");
        },
        editable: false,
      },
      {
        name: "d_status",
        get label() {
          return t("fields.status");
        },
        editable: false,
      },
      {
        name: "error",
        label: "Last Result",
        editable: false,
        header: "center",
      },
      {
        name: "created",
        get label() {
          return t("fields.created");
        },
        type: "date",
        editable: false,
        header: "center",
      },
      {
        name: "rawfile",
        get label() {
          return t("fields.raw_datafile");
        },
        editable: false,
        header: null,
      },
      {
        name: "retryUrl",
        get label() {
          return t("fields.retry_url");
        },
        editable: false,
        header: null,
      },

      // ─── TOOLBAR FILTERS ───
      {
        name: "is_conso",
        get label() {
          return t("fields.consortial", "Consortial");
        },
        type: "toggle",
        options: "",
        isFilter: true,
        filterCol: "is_conso",
      },
      {
        name: "platforms",
        get label() {
          return t("fields.platforms");
        },
        type: "mselect",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        isFilter: true,
        filterCol: "prov_id",
      },
      {
        name: "institutions",
        get label() {
          return t("fields.institutions");
        },
        type: "mselect",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        isFilter: true,
        filterCol: "inst_id",
      },
      {
        name: "groups",
        get label() {
          return t("fields.institution_groups");
        },
        type: "mselect",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        groupBy: "type_name",
        isFilter: true,
        filterCol: "inst_id",
      },

      {
        name: "reports",
        get label() {
          return t("fields.reports");
        },
        type: "mselect",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        isFilter: true,
        filterCol: "report_id",
      },
      {
        name: "ymrange",
        get label() {
          return t("fields.usage_dates");
        },
        type: "ymrange",
        isFilter: true,
        filterCol: "yearmon",
      },
      {
        name: "codes",
        get label() {
          return t("fields.error_codes");
        },
        type: "mselect",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        isFilter: true,
        filterCol: "error_id",
      },
      {
        name: "statuses",
        get label() {
          return t("fields.statuses");
        },
        type: "mselect",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        isFilter: true,
        filterCol: "d_status",
      },
    ],
    required: [],
    static: ["id", "is_conso", "rawfile", "retryUrl"],
    bulkOptions: ["Pause", "Restart", "Kill"],
    exportFields: [],
    sortby: "created",
  },

  // ─── /institutions/groups (InstitutionGroupsTable • key: groups) ───
  groups: {
    urlRoot: "/api/groups",
    get title() {
      return t("datasets.groups.title");
    },
    fields: [
      // ─── TABLE-ONLY COLUMNS ───
      {
        name: "id",
        get label() {
          return t("fields.id");
        },
        type: "number",
        editable: false,
        visible: false,
        tableOrder: 6,
      },
      {
        name: "type_string",
        get label() {
          return t("fields.inst_type_restriction");
        },
        editable: false,
        visible: false,
        header: "start",
        tableOrder: 2,
      },

      // ─── FORM & TABLE FIELDS ───
      {
        name: "name",
        get label() {
          return t("fields.group");
        },
        order: 1,
        cols: 8,
        tableOrder: 1,
      },
      {
        name: "count",
        get label() {
          return t("fields.member_count");
        },
        type: "chip",
        icon: "mdi-domain",
        visible: ["Edit"],
        order: 2,
        cols: 3,
        tableOrder: 3,
      },
      {
        name: "institutions",
        get label() {
          return t("fields.member_institutions");
        },
        type: "mselect",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        breakBefore: true,
        order: 3,
        cols: 12,
        tableOrder: 4,
      },
      {
        name: "types",
        filterType: "multi",
        get label() {
          return t("fields.inst_type_restriction");
        },
        type: "select",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        isFilter: true,
        filterCol: "type_id",
        header: null,
        breakBefore: true,
        order: 4,
        cols: 12,
        tableOrder: 5,
      },
    ],

    required: ["name", "institutions"],
    static: ["id"],
    bulkOptions: ["Set Active", "Set Inactive", "Delete"],
    exportFields: ["id", "name", "type_id", "member_ids"],
    sortby: "name",
  },

  // ─── /institutions/institutions (InstitutionsTable • key: institutions) ───
  institutions: {
    urlRoot: "/api/institutions",
    get title() {
      return t("datasets.institutions.title");
    },
    fields: [
      // ─── TABLE-ONLY COLUMNS ───
      {
        name: "id",
        get label() {
          return t("fields.ccplus_system_id");
        },
        type: "number",
        editable: false,
        visible: false,
        tableOrder: 8,
      },

      // ─── FORM & TABLE FIELDS ───
      {
        name: "status",
        get label() {
          return t("fields.status");
        },
        type: "toggle",
        options: "fromLoader",
        addValue: "Active",
        editableBy: ["ConsoAdmin", "ServerAdmin"],
        isFilter: true,
        order: 1,
        cols: 6,
        tableOrder: 1,
      },
      {
        name: "name",
        get label() {
          return t("fields.institution");
        },
        order: 2,
        cols: 8,
        tableOrder: 2,
      },
      {
        name: "local_id",
        get label() {
          return t("fields.local_id");
        },
        header: null,
        order: 3,
        cols: 4,
        tableOrder: 5,
      },
      {
        name: "type",
        filterType: "multi",
        get label() {
          return t("fields.type");
        },
        type: "select",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        editableBy: ["ConsoAdmin", "ServerAdmin"],
        isFilter: true,
        filterCol: "type_id",
        header: "start",
        order: 4,
        cols: 8,
        tableOrder: 3,
      },
      {
        name: "fte",
        get label() {
          return t("fields.fte");
        },
        type: "number",
        header: null,
        order: 5,
        cols: 4,
        tableOrder: 6,
      },
      {
        name: "groups",
        get label() {
          return t("fields.groups");
        },
        type: "mselect",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        groupBy: "type_name",
        editableBy: ["ConsoAdmin", "ServerAdmin"],
        readOnlyFormat: "lines",
        isFilter: true,
        filterCol: "group_ids",
        header: "start",
        order: 6,
        tableOrder: 4,
      },
      {
        name: "notes",
        get label() {
          return t("fields.notes");
        },
        type: "textarea",
        order: 7,
        cols: 12,
        tableOrder: 7,
      },
    ],

    required: ["status", "name", "local_id", "type"],
    bulkOptions: [
      "Set Active",
      "Set Inactive",
      "Assign Type",
      "Create New Group",
      "Add to Existing Group",
      "Delete",
    ],
    exportFields: [
      "id",
      "local_id",
      "name",
      "type_id",
      "group_ids",
      "status",
      "fte",
      "notes",
    ],
    sortby: ["type", "groups", "name"],
  },

  // ─── /institutions/types (InstitutionsTypesTable • key: types) ───
  types: {
    urlRoot: "/api/types",
    get title() {
      return t("datasets.types.title");
    },
    fields: [
      {
        name: "id",
        get label() {
          return t("fields.id");
        },
        type: "number",
        editable: false,
        visible: false,
      },
      {
        name: "name",
        get label() {
          return t("fields.institution_type");
        },
        cols: 8,
      },
      {
        name: "count",
        get label() {
          return t("fields.member_count");
        },
        type: "chip",
        editable: false,
        visible: ["Edit"],
        cols: 4,
        header: "center",
      },
    ],

    required: ["name"],
    static: ["id"],
    bulkOptions: ["Set Active", "Set Inactive", "Delete"],
    exportFields: ["id", "name"],
    sortby: "name",
  },

  // ─── /platforms/connections (ConnectionsTable • key: connections) ───
  connections: {
    urlRoot: "/api/connections",
    get title() {
      return t("datasets.connections.title");
    },
    fields: [
      // ─── TABLE COLUMNS ───
      {
        name: "id",
        get label() {
          return t("fields.id");
        },
        type: "number",
        editable: false,
      },
      {
        name: "platform",
        get label() {
          return t("fields.platform_name");
        },
        editable: false,
        truncate: 55,
      },
      {
        name: "available_reports",
        get label() {
          return t("fields.available_reports");
        },
        editable: false,
        visible: false,
      },
      {
        name: "req_customer_id",
        get label() {
          return t("fields.customer_id");
        },
        editable: false,
        visible: false,
      },
      {
        name: "req_requestor_id",
        get label() {
          return t("fields.requestor_id");
        },
        editable: false,
        visible: false,
      },
      {
        name: "req_api_key",
        get label() {
          return t("fields.api_key");
        },
        editable: false,
        visible: false,
      },
      {
        name: "PR",
        label: "PR",
        type: "toggle",
      },
      {
        name: "pr_insts",
        get label() {
          return t("fields.pr_inst_ids");
        },
        type: "array",
      },
      {
        name: "pr_groups",
        get label() {
          return t("fields.pr_group_ids");
        },
        type: "array",
      },
      {
        name: "DR",
        label: "DR",
        type: "toggle",
      },
      {
        name: "dr_insts",
        get label() {
          return t("fields.dr_inst_ids");
        },
        type: "array",
      },
      {
        name: "dr_groups",
        get label() {
          return t("fields.dr_group_ids");
        },
        type: "array",
      },
      {
        name: "TR",
        label: "TR",
        type: "toggle",
      },
      {
        name: "tr_insts",
        get label() {
          return t("fields.tr_inst_ids");
        },
        type: "array",
      },
      {
        name: "tr_groups",
        get label() {
          return t("fields.tr_group_ids");
        },
        type: "array",
      },
      {
        name: "IR",
        label: "IR",
        type: "toggle",
      },
      {
        name: "ir_insts",
        get label() {
          return t("fields.ir_inst_ids");
        },
        type: "array",
      },
      {
        name: "ir_groups",
        get label() {
          return t("fields.ir_group_ids");
        },
        type: "array",
      },
      {
        name: "result",
        get label() {
          return t("fields.last_harvest");
        },
        editable: false,
        header: "center",
      },
      {
        name: "conso",
        get label() {
          return t("fields.scope");
        },
        editable: false,
        header: "center",
      },

      // ─── TOOLBAR FILTERS ───
      {
        name: "results",
        get label() {
          return t("fields.last_harvest");
        },
        type: "mselect",
        options: "fromLoader",
        optVal: "result",
        optTxt: "result",
        isFilter: true,
        filterCol: "result",
      },
      {
        name: "institutions",
        get label() {
          return t("fields.institutions");
        },
        type: "mselect",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
      },
      {
        name: "groups",
        get label() {
          return t("fields.groups_multi");
        },
        type: "mselect",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        groupBy: "type_name",
      },
    ],
    required: ["id"],
    static: [
      "id",
      "available_reports",
      "req_customer_id",
      "req_requestor_id",
      "req_api_key",
      "conso",
      "results",
      "institutions",
      "groups",
      "pr_insts",
      "pr_groups",
      "dr_insts",
      "dr_groups",
      "tr_insts",
      "tr_groups",
      "ir_insts",
      "ir_groups",
    ],
    bulkOptions: [
      "Connect PR",
      "Connect DR",
      "Connect TR",
      "Connect IR",
      "Disconnect All",
    ],
    exportFields: [
      "id",
      "platform",
      "available_reports",
      "req_customer_id",
      "req_requestor_id",
      "req_api_key",
      "pr_insts",
      "pr_groups",
      "dr_insts",
      "dr_groups",
      "tr_insts",
      "tr_groups",
      "ir_insts",
      "ir_groups",
    ],
    sortby: "platform",
  },

  // ─── /platforms/registry (PlatformsTable • key: platforms) ───
  platforms: {
    urlRoot: "/api/platforms",
    get title() {
      return t("datasets.platforms.title");
    },
    fields: [
      // ─── TABLE COLUMNS ───
      {
        name: "status",
        get label() {
          return t("fields.status");
        },
        type: "toggle",
        options: "",
        addValue: "Active",
        isFilter: true,
        tableOrder: 1,
        header: "start",
      },
      {
        name: "is_selected",
        get label() {
          return t("fields.status");
        },
        type: "toggle",
        options: "",
        tableOrder: 16,
        header: null,
      },
      {
        name: "name",
        get label() {
          return t("fields.platform_name");
        },
        cols: 8,
        tableOrder: 2,
      },
      {
        name: "abbrev",
        get label() {
          return t("fields.abbreviation");
        },
        cols: 4,
        tableOrder: 5,
        header: "center",
      },
      {
        name: "cur_release",
        get label() {
          return t("fields.release");
        },
        tableOrder: 6,
        header: "center",
      },
      {
        name: "data_host",
        get label() {
          return t("fields.data_host");
        },
        truncate: 20,
        tableOrder: 4,
      },
      {
        name: "day_of_month",
        get label() {
          return t("fields.harvest_day");
        },
        type: "number",
        addValue: 15,
        tableOrder: 7,
      },
      {
        name: "instance_count",
        get label() {
          return t("fields.connected_instances");
        },
        editable: false,
        tableOrder: 8,
        header: "center",
      },
      {
        name: "updated",
        get label() {
          return t("fields.last_updated");
        },
        type: "date",
        editable: false,
        tableOrder: 9,
      },
      {
        name: "reg_releases",
        get label() {
          return t("fields.counter_releases");
        },
        type: "array",
        tableOrder: 17,
        searchable: true,
      },
      {
        name: "connector_state",
        get label() {
          return t("fields.connection_fields");
        },
        type: "array",
        tableOrder: 18,
      },
      {
        name: "report_state",
        get label() {
          return t("fields.supported_reports");
        },
        type: "array",
        tableOrder: 19,
      },
      {
        name: "service_url",
        get label() {
          return t("fields.service_url");
        },
        tableOrder: 20,
        header: null,
      },
      {
        name: "platform_parm",
        get label() {
          return t("fields.platform_parameter");
        },
        tableOrder: 10,
        header: "center",
      },
      {
        name: "content_provider",
        get label() {
          return t("fields.content_provider");
        },
        cols: 6,
        tableOrder: 3,
        header: "start",
      },
      {
        name: "registry_id",
        get label() {
          return t("fields.registry_id");
        },
        tableOrder: 16,
        header: null,
      },
      {
        name: "refreshable",
        get label() {
          return t("fields.refreshable");
        },
        type: "toggle",
        addValue: "Inactive",
        tableOrder: 11,
      },
      {
        name: "customer_id",
        get label() {
          return t("fields.customer_id");
        },
        tableOrder: 18,
        header: null,
      },
      {
        name: "requestor_id",
        get label() {
          return t("fields.requestor_id");
        },
        tableOrder: 19,
        header: null,
      },
      {
        name: "api_key",
        get label() {
          return t("fields.api_key");
        },
        tableOrder: 21,
        header: null,
      },
      {
        name: "refresh_result",
        get label() {
          return t("fields.refresh_result");
        },
        editable: false,
        tableOrder: 12,
      },

      // ─── TOOLBAR FILTERS ───
      {
        name: "is_conso",
        get label() {
          return t("fields.consortial", "Consortial");
        },
        type: "toggle",
        options: "",
        header: null,
        isFilter: true,
        filterCol: "is_conso",
        tableOrder: 13,
      },
      {
        name: "releases",
        get label() {
          return t("fields.counter_releases");
        },
        type: "mselect",
        options: "fromLoader",
        isFilter: true,
        filterCol: "reg_releases",
        tableOrder: 14,
      },
      {
        name: "results",
        get label() {
          return t("fields.filter_refresh_result");
        },
        type: "mselect",
        options: "fromLoader",
        optVal: "id",
        optTxt: "value",
        isFilter: true,
        filterCol: "refresh_result",
        tableOrder: 15,
      },

      // ─── HIDDEN METADATA & IDS ───
      {
        name: "refresh_text",
        get label() {
          return t("fields.refresh_result_tooltip");
        },
        editable: false,
        visible: false,
        header: null,
        tableOrder: 25,
      },
      {
        name: "refresh_icon",
        get label() {
          return t("fields.refresh_result_icon");
        },
        editable: false,
        visible: false,
        header: null,
        tableOrder: 26,
      },
      {
        name: "refresh_color",
        get label() {
          return t("fields.refresh_result_color");
        },
        editable: false,
        visible: false,
        header: null,
        tableOrder: 27,
      },
      {
        name: "id",
        get label() {
          return t("fields.id");
        },
        type: "number",
        editable: false,
        visible: false,
        tableOrder: 28,
      },
    ],
    required: [
      "name",
      "status",
      "abbrev",
      "cur_release",
      "service_url",
      "connector_state",
      "report_state",
      "platform_parm",
      "day_of_month",
      "refreshable",
      "registry_id",
    ],
    static: [
      "id",
      "is_conso",
      "instance_count",
      "updated",
      "PR",
      "DR",
      "TR",
      "IR",
      "is_selected",
      "reg_releases",
      "customer_id",
      "requestor_id",
      "api_key",
      "connector_state",
      "report_state",
      "data_host",
      "refresh_result",
      "refresh_text",
      "refresh_icon",
      "refresh_color",
    ],
    bulkOptions: [
      "Set Active",
      "Set Inactive",
      "Refresh from Registry",
      "Delete",
    ],
    exportFields: [
      "id",
      "registry_id",
      "name",
      "release",
      "status",
      "service_url",
      "refreshable",
      "day_of_month",
      "PR",
      "DR",
      "TR",
      "IR",
      "customer_id",
      "requestor_id",
      "api_key",
      "platform_parm",
    ],
    sortby: "name",
  },

  // ─── /reports/saved (SavedReports • key: savedreports) ───
  savedreports: {
    urlRoot: "/api/savedreports",
    get title() {
      return t("datasets.savedreports.title");
    },
    fields: [
      {
        name: "id",
        get label() {
          return t("fields.id");
        },
        type: "number",
        editable: false,
        visible: false,
      },
      {
        name: "title",
        get label() {
          return t("fields.report_title");
        },
        tableOrder: 1,
      },
      {
        name: "report_name",
        get label() {
          return t("fields.report");
        },
        options: "fromLoader",
        editable: false,
        visible: ["Edit"],
        cols: 6,
        header: "center",
        tableOrder: 2,
      },
      {
        name: "last_harvest",
        get label() {
          return t("fields.last_run_date");
        },
        type: "date",
        editable: false,
        visible: ["Edit"],
        cols: 6,
        tableOrder: 7,
      },
      {
        name: "date_range",
        get label() {
          return t("fields.date_range");
        },
        type: "select",
        cols: 6,
        get options() {
          return [
            { title: t("options.date_range.fYTD"), value: "fYTD" },
            { title: t("options.date_range.priorFy"), value: "priorFy" },
            { title: t("options.date_range.cYTD"), value: "cYTD" },
            { title: t("options.date_range.Custom"), value: "Custom" },
          ];
        },
        isFilter: true,
        header: "center",
        tableOrder: 3,
      },
      {
        name: "format",
        get label() {
          return t("fields.format");
        },
        type: "select",
        options: ["Compact", "COUNTER"],
        isFilter: true,
        cols: 6,
        header: "center",
        tableOrder: 4,
      },
      {
        name: "exclude_zeros",
        get label() {
          return t("fields.exclude_zeros");
        },
        shortLabel: "Exclude Zeros",
        type: "boolean",
        header: "center",
        cols: 6,
        tableOrder: 5,
      },
      {
        name: "rpt_only",
        get label() {
          return t("reports.limit_rp_totals");
        },
        shortLabel: "Totals Only",
        type: "boolean",
        header: "center",
        cols: 6,
        tableOrder: 6,
      },
    ],
    required: ["title"],
    static: ["id"],
    bulkOptions: ["Delete"],
    exportFields: [],
    sortby: "title",
  },

  // ─── /users/roles (RolesTable • key: roles) ───
  roles: {
    urlRoot: "/api/roles",
    get title() {
      return t("datasets.roles.title");
    },
    fields: [
      // ─── TABLE COLUMNS ───
      {
        name: "name",
        get label() {
          return t("fields.username");
        },
        editable: false,
        tableOrder: 1,
      },
      {
        name: "email",
        get label() {
          return t("fields.email_address");
        },
        editable: false,
        tableOrder: 2,
      },
      {
        name: "role_string",
        get label() {
          return t("fields.role");
        },
        editable: false,
        tableOrder: 3,
      },
      {
        name: "scope",
        get label() {
          return t("fields.scope");
        },
        editable: false,
        tableOrder: 4,
      },

      // ─── TOOLBAR FILTERS ───
      {
        name: "users",
        get label() {
          return t("fields.users");
        },
        type: "mselect",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        isFilter: true,
        filterCol: "user_id",
        tableOrder: 5,
      },
      {
        name: "roles",
        get label() {
          return t("fields.roles");
        },
        type: "mselect",
        options: "fromLoader",
        isFilter: true,
        filterCol: "role_string",
        tableOrder: 6,
      },
      {
        name: "institutions",
        get label() {
          return t("fields.institutions");
        },
        type: "mselect",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        isFilter: true,
        filterCol: "inst_id",
        tableOrder: 7,
      },
      {
        name: "groups",
        get label() {
          return t("fields.groups");
        },
        type: "mselect",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        groupBy: "type_name",
        isFilter: true,
        filterCol: "group_id",
        tableOrder: 8,
      },

      // ─── FORM FIELDS ───
      {
        name: "user",
        get label() {
          return t("fields.user");
        },
        type: "select",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        header: null,
        cols: 6,
        tableOrder: 9,
      },
      {
        name: "user_role",
        get label() {
          return t("fields.role");
        },
        type: "select",
        options: "fromLoader",
        header: null,
        cols: 6,
        tableOrder: 10,
      },
      {
        name: "conso",
        get label() {
          return t("fields.entire_consortium");
        },
        type: "toggle",
        options: ["Inactive", "Active"],
        addValue: "Inactive",
        header: null,
        tableOrder: 11,
      },
      {
        name: "institution",
        get label() {
          return t("fields.institution");
        },
        type: "select",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        header: null,
        cols: 6,
        tableOrder: 12,
      },
      {
        name: "group",
        get label() {
          return t("fields.group");
        },
        type: "select",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        header: null,
        cols: 6,
        tableOrder: 13,
      },
    ],
    required: ["user_role", "user", "conso", "institution", "group"],
    static: [],
    bulkOptions: ["Delete"],
    exportFields: [],
    sortby: "email",
  },

  // ─── /users/users (UserTable • key: users) ───
  users: {
    urlRoot: "/api/users",
    get title() {
      return t("datasets.users.title");
    },
    fields: [
      // ─── TABLE-ONLY COLUMNS ───
      {
        name: "id",
        get label() {
          return t("fields.id");
        },
        type: "number",
        editable: false,
        visible: false,
        tableOrder: 14,
      },
      {
        name: "institution.name",
        get label() {
          return t("fields.home_institution");
        },
        editable: false,
        visible: false,
        searchable: true,
        header: "start",
        tableOrder: 2,
      },

      // ─── FORM & TABLE FIELDS ───
      {
        name: "status",
        get label() {
          return t("fields.status");
        },
        type: "toggle",
        options: "fromLoader",
        addValue: "Active",
        header: "start",
        isFilter: true,
        tableOrder: 1,
      },
      {
        name: "name",
        get label() {
          return t("fields.user_name");
        },
        cols: 6,
        tableOrder: 4,
      },
      {
        name: "email",
        get label() {
          return t("fields.email_address");
        },
        type: "email",
        cols: 6,
        tableOrder: 5,
      },
      {
        name: "phone",
        get label() {
          return t("fields.phone_number");
        },
        type: "phone",
        cols: 6,
        header: null,
        tableOrder: 9,
      },
      {
        name: "fiscalYr",
        filterType: "multi",
        get label() {
          return t("fields.fiscal_year_start");
        },
        type: "select",
        options: "fromLoader",
        optVal: "label",
        optTxt: "label",
        cols: 6,
        header: null,
        isFilter: true,
        filterCol: "fiscalYr",
        tableOrder: 7,
        breakBefore: true,
      },
      {
        name: "language",
        get label() {
          return t("fields.default_language");
        },
        type: "select",
        get options() {
          return getLanguageOptions();
        },
        optVal: "id",
        optTxt: "name",
        cols: 6,
        header: "center",
        tableOrder: 15,
      },
      {
        name: "theme",
        get label() {
          return t("fields.color_theme");
        },
        type: "select",
        get options() {
          return getThemeOptions();
        },
        optVal: "id",
        optTxt: "name",
        cols: 6,
        header: "center",
        tableOrder: 16,
      },
      {
        name: "time_zone",
        get label() {
          return t("server.time_zone");
        },
        type: "select",
        get options() {
          return getTimezoneOptions();
        },
        optVal: "id",
        optTxt: "name",
        cols: 6,
        header: null,
        tableOrder: 17,
      },
      {
        name: "password",
        get label() {
          return t("fields.password");
        },
        type: "password",
        cols: 6,
        tableOrder: 12,
      },
      {
        name: "confirm_pass",
        get label() {
          return t("fields.confirm_password");
        },
        type: "passconf",
        cols: 6,
        tableOrder: 13,
      },
      {
        name: "inst_roles",
        get label() {
          return t("fields.inst_roles");
        },
        type: "array",
        cols: 6,
        tableOrder: 10,
      },
      {
        name: "group_roles",
        get label() {
          return t("fields.group_roles");
        },
        type: "array",
        cols: 6,
        tableOrder: 11,
      },
      {
        name: "last_login",
        get label() {
          return t("fields.last_login");
        },
        type: "date",
        editable: false,
        visible: ["Edit"],
        tableOrder: 6,
        searchable: false,
        cols: 6,
      },
      // ─── FORM SELECTS & TOOLBAR FILTERS ───
      {
        name: "institutions",
        filterType: "multi",
        get label() {
          return t("fields.home_institution");
        },
        type: "select",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        isFilter: true,
        filterCol: "inst_id",
        cols: 6,
        header: null,
        searchable: false,
        tableOrder: 8,
        visible: false,
      },
      {
        name: "uroles",
        filterType: "multi",
        get label() {
          return t("fields.role");
        },
        type: "select",
        options: "fromLoader",
        optVal: "id",
        optTxt: "name",
        isFilter: true,
        filterCol: "user_role",
        cols: 6,
        tableOrder: 3,
        header: "start",
      },
    ],

    required: ["status", "name", "email", "institutions"],
    static: ["id"],
    bulkOptions: ["Set Active", "Set Inactive", "Delete"],
    exportFields: [
      "id",
      "email",
      "password",
      "name",
      "phone",
      "fiscalYr",
      "language",
      "theme",
      "time_zone",
      "status",
      "inst_id",
      "inst_roles",
      "group_roles",
    ],
    sortby: "email",
  },
};

// ─────────────────────────────────────────────────────────────────────────
// STEP 4: THE AUTOMATED LOOPER (Preserves live getters & wires required)
// ─────────────────────────────────────────────────────────────────────────
export const tableSetup = Object.keys(rawTableSetup).reduce(
  (acc, datasetKey) => {
    const dataset = rawTableSetup[datasetKey];
    const requiredList = dataset.required || [];
    const mergedFields = dataset.fields
      .map((field, idx) => {
        const effectiveType = field.type || FIELD_DEFAULTS.type;
        const merged = {
          ...FIELD_DEFAULTS,
          ...(TYPE_DEFAULTS[effectiveType] || {}),
          order: idx + 1,
          tableOrder: idx + 1,
        };
        if (
          !("header" in field) &&
          (field.visible === false || field.isFilter === true)
        ) {
          merged.header = null;
        }
        if (
          !("searchable" in field) &&
          (field.visible === false || field.isFilter === true)
        ) {
          merged.searchable = false;
        }
        Object.defineProperties(
          merged,
          Object.getOwnPropertyDescriptors(field),
        );

        if (typeof merged.required !== "boolean") {
          merged.required = requiredList.includes(field.name);
        }
        const explicitKeys = new Set([
          ...Object.keys(field),
          ...(requiredList.includes(field.name) ? ["required"] : []),
        ]);
        merged._explicitKeys = explicitKeys;
        merged._origIdx = idx;
        return merged;
      })
      .sort(
        (a, b) => Number(a.order) - Number(b.order) || a._origIdx - b._origIdx,
      );

    const derivedStatic =
      dataset.static ??
      mergedFields
        .filter((f) => f.editable === false || f.visible === false)
        .map((f) => f.name);
    const mergedDataset = {};
    Object.defineProperties(
      mergedDataset,
      Object.getOwnPropertyDescriptors(dataset),
    );
    mergedDataset.fields = mergedFields;
    mergedDataset.static = derivedStatic;
    acc[datasetKey] = mergedDataset;
    return acc;
  },
  {},
);

export function buildConfigRows(mode = "all") {
  const rows = [];
  let rowId = 1;
  const formatVal = (v) => {
    if (v === null || v === undefined || v === "") return "";
    if (Array.isArray(v)) return v.join(", ");
    if (typeof v === "object") return JSON.stringify(v);
    return String(v);
  };

  const formatOptionsDetail = (opts, optTxt = "name", optVal = "id") => {
    if (!Array.isArray(opts)) return formatVal(opts);
    return opts
      .map((item) => {
        if (item && typeof item === "object") {
          const label =
            item[optTxt] ?? item.title ?? item.label ?? item.name ?? "";
          const val = item[optVal] ?? item.value ?? item.id ?? "";
          return label && val && String(label) !== String(val)
            ? `${label} (${val})`
            : String(label || val);
        }
        return String(item);
      })
      .join(", ");
  };

  Object.entries(tableSetup).forEach(([dsKey, ds]) => {
    const orderedFields = ds.fields
      .map((fld, idx) => ({ fld, idx }))
      .sort((a, b) => {
        const aVis =
          mode === "tableConfig"
            ? a.fld.header !== null || a.fld.isFilter === true
            : a.fld.visible !== false;
        const bVis =
          mode === "tableConfig"
            ? b.fld.header !== null || b.fld.isFilter === true
            : b.fld.visible !== false;
        if (aVis !== bVis) return aVis ? -1 : 1;

        if (mode === "formConfig" && aVis && bVis) {
          const aPinned = a.fld.name === "status" || a.fld.name === "is_active";
          const bPinned = b.fld.name === "status" || b.fld.name === "is_active";
          if (aPinned !== bPinned) return aPinned ? 1 : -1;
        }

        const aPos =
          mode === "tableConfig"
            ? Number(a.fld.tableOrder ?? a.fld.order ?? a.idx + 1)
            : Number(a.fld.order ?? a.idx + 1);
        const bPos =
          mode === "tableConfig"
            ? Number(b.fld.tableOrder ?? b.fld.order ?? b.idx + 1)
            : Number(b.fld.order ?? b.idx + 1);
        return aPos - bPos || a.idx - b.idx;
      });

    const visibleConfigFields =
      mode === "formConfig"
        ? orderedFields.filter(
            ({ fld }) =>
              fld.name !== "id" &&
              !fld.name.includes(".") &&
              !(fld.isFilter === true && !fld._explicitKeys?.has("cols")) &&
              !(
                fld.editable === false &&
                !fld._explicitKeys?.has("cols") &&
                !Array.isArray(fld.visible)
              ),
          )
        : mode === "tableConfig"
          ? orderedFields.filter(({ fld }) => {
              const isVisibleInTable =
                fld.header !== null || fld.isFilter === true;

              return (
                fld.name !== "id" &&
                !(fld.name.endsWith("_id") && !isVisibleInTable) &&
                !(
                  fld.visible === false &&
                  fld.editable === false &&
                  fld.header === null
                ) &&
                ![
                  "password",
                  "confirm_pass",
                  "admin_pass",
                  "admin_confirm_pass",
                  "member_ids",
                  "group_ids",
                ].includes(fld.name)
              );
            })
          : orderedFields;

    visibleConfigFields.forEach(({ fld, idx }, visibleIdx) => {
      const visArr = Array.isArray(fld.visible) ? fld.visible : null;
      const visAdd = visArr ? visArr.includes("Add") : fld.visible !== false;
      const visEdit = visArr ? visArr.includes("Edit") : fld.visible !== false;

      const labelGetterSrc =
        Object.getOwnPropertyDescriptor(fld, "label")?.get?.toString() || "";
      const extractedLabelKey =
        labelGetterSrc.match(/\bt\(\s*["']([^"']+)["']/)?.[1] || "";

      const isDefault = (key) => !fld._explicitKeys?.has(key);
      const defaultKeys = [
        "type",
        "shortLabel",
        "header",
        "editable",
        "editableBy",
        "visible",
        "searchable",
        "isFilter",
        "filterCol",
        "optVal",
        "optTxt",
        "groupBy",
        "cols",
        "breakBefore",
        "icon",
        "helperText",
        "readOnlyFormat",
        "truncate",
        "required",
        "static",
        "addValue",
        "options",
      ].filter(isDefault);

      const row = {
        id: rowId++,
        can_edit: import.meta.env.DEV,
        _defaultKeys: defaultKeys,
        dataset: dsKey,
        order: mode === "formConfig" ? visibleIdx + 1 : (fld.order ?? idx + 1),
        tableOrder:
          mode === "tableConfig" ? visibleIdx + 1 : (fld.tableOrder ?? idx + 1),
        name: fld.name,
        labelKey: extractedLabelKey,
        shortLabel: fld.shortLabel || "",
        type: formatVal(fld.type),
        header: fld.header === null ? "null" : formatVal(fld.header),
        editableBy: formatVal(fld.editableBy),
        visible: formatVal(fld.visible),
        showOnAdd: visAdd ? "true" : "false",
        showOnEdit: visEdit ? "true" : "false",
        searchable: formatVal(fld.searchable),
        isFilter: fld.isFilter ? "true" : "false",
        filterCol: formatVal(fld.filterCol),
        optVal: formatVal(fld.optVal),
        optTxt: formatVal(fld.optTxt),
        groupBy: formatVal(fld.groupBy),
        cols: formatVal(fld.cols),
        breakBefore: fld.breakBefore ? "true" : "false",
        icon: formatVal(fld.icon),
        helperText: formatVal(fld.helperText),
        readOnlyFormat: formatVal(fld.readOnlyFormat),
        truncate: formatVal(fld.truncate),
        required: fld.required ? "true" : "false",
        static: fld.static ? "true" : "false",
        addValue: formatVal(fld.addValue),
        options: Array.isArray(fld.options)
          ? `[${fld.options.length} items]`
          : formatVal(fld.options),
        optionsDetail: formatOptionsDetail(
          fld.options,
          fld.optTxt || "name",
          fld.optVal || "id",
        ),
      };

      let overrideLabel;
      Object.defineProperty(row, "label", {
        enumerable: true,
        configurable: true,
        get() {
          return overrideLabel !== undefined ? overrideLabel : fld.label || "";
        },
        set(v) {
          overrideLabel = v;
        },
      });

      rows.push(row);
    });
  });

  return rows;
}

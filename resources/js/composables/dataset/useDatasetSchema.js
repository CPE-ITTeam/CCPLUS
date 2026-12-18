// resources/js/composables/dataset/useDatasetSchema.js
import { watch } from "vue";
import i18n from "@/plugins/i18n.js";
import { FISCAL_MONTHS, formatFiscalMonth } from "@/utils/fiscalMonths.js";

const REFRESHABLE_DATASETS = new Set(["harvests", "jobs", "audit"]);
const ENTITY_FILTER_FIELDS = new Set([
  "consortia",
  "institutions",
  "platforms",
]);

export function isActiveFilterOption(opt, fldName) {
  if (!ENTITY_FILTER_FIELDS.has(fldName)) return true;
  if (!opt || typeof opt !== "object") return true;
  if ("is_active" in opt && Number(opt.is_active) === 0) return false;
  if ("status" in opt && String(opt.status).toLowerCase() === "inactive")
    return false;
  return true;
}

export function buildFiscalYearOptions(
  locale = i18n.global.locale.value || "en",
) {
  return FISCAL_MONTHS.map((m) => {
    const localizedShort = formatFiscalMonth(m.num, locale, "short");
    return {
      id: m.num,
      name: m.short,
      label: m.short,
      fullName: m.full,
      value: m.short,
      title: localizedShort,
    };
  });
}

export function buildHeaderEntry(fld) {
  const isCompactReportCol = ["PR", "DR", "TR", "IR"].includes(fld.name);
  const isCompactCredCol = ["customer_id", "requestor_id", "api_key"].includes(
    fld.name,
  );
  const isCompactSchemaCol = [
    "order",
    "tableOrder",
    "cols",
    "truncate",
    "breakBefore",
    "showOnAdd",
    "showOnEdit",
    "visible",
    "editable",
    "required",
    "searchable",
    "isFilter",
  ].includes(fld.name);

  const isCompactCol =
    isCompactReportCol || isCompactCredCol || isCompactSchemaCol;
  const colWidth = isCompactReportCol
    ? "52px"
    : isCompactCredCol
      ? "68px"
      : isCompactSchemaCol
        ? "58px"
        : fld.width;

  let groupClass = "";
  if (isCompactReportCol) {
    groupClass = "compact-col report-group-col";
    if (fld.name === "PR") groupClass += " group-border-start";
    if (fld.name === "IR") groupClass += " group-border-end";
  } else if (isCompactCredCol) {
    groupClass = "compact-col cred-group-col";
    if (fld.name === "api_key") groupClass += " group-border-end";
  } else if (isCompactSchemaCol) {
    groupClass = "compact-col";
  }

  const entry = {
    title: fld.shortLabel || fld.label,
    fullTitle: fld.label,
    key: fld.name,
    align: isCompactCol ? undefined : fld.header,
    type: fld.type,
    truncate: fld.truncate,
    ...(fld.options ? { options: fld.options } : {}),
    ...(colWidth ? { width: colWidth, maxWidth: colWidth } : {}),
    ...(isCompactCol
      ? {
          headerProps: {
            class: isCompactSchemaCol
              ? `${groupClass} ps-3`
              : `bg-info text-white ${groupClass}`,
            title: fld.label,
          },
          cellProps: { class: groupClass },
        }
      : {}),
  };

  if (fld.name === "error") {
    entry.sort = (a, b) => Number(a?.id ?? 0) - Number(b?.id ?? 0);
  }
  if (fld.name === "result") {
    entry.sort = (a, b) => {
      const rank = (v) =>
        v === "Success" ? -1 : v === "No Harvests" ? 999999 : Number(v) || 0;
      return rank(a) - rank(b);
    };
  }

  return entry;
}

function resolvePresentOptionItems(rawOptions, fld, allItems) {
  if (!Array.isArray(rawOptions) || allItems.length === 0) return [];
  const presentValues = new Set(
    allItems
      .flatMap((itm) => {
        const val = itm[fld.filterCol];
        if (Array.isArray(val)) return val;
        if (typeof val === "string") return val.split(",");
        return val != null ? [val] : [];
      })
      .map((v) => String(v).trim())
      .filter(Boolean),
  );
  return rawOptions
    .map((opt) => (typeof opt === "string" ? opt.trim() : opt))
    .filter((opt) => {
      const optValue =
        fld.optVal && typeof opt === "object" && opt !== null
          ? opt[fld.optVal]
          : opt;
      return presentValues.has(String(optValue).trim());
    });
}

function getTableHeaderFields(fields) {
  return [...fields]
    .filter((fld) => fld.header != null)
    .sort(
      (a, b) =>
        Number(a.tableOrder ?? a.order ?? 0) -
        Number(b.tableOrder ?? b.order ?? 0),
    );
}

export function useDatasetSchema({
  datasetKey,
  datasetConfig,
  allItems,
  allOptions,
  filterOptions,
  headers,
  searchFields,
  editableFields,
  bulkOptions,
  urlRoot,
  isConsoAdmin,
}) {
  function applySchema(activeKey = datasetKey()) {
    const rawConfig = datasetConfig[activeKey];
    if (!rawConfig) return;

    const clonedFields = rawConfig.fields.map((f) => ({ ...f }));
    datasetConfig[activeKey] = {
      ...rawConfig,
      fields: clonedFields,
      required: [...(rawConfig.required || [])],
      static: [...(rawConfig.static || [])],
      bulkOptions: Array.isArray(rawConfig.bulkOptions)
        ? [...rawConfig.bulkOptions]
        : [],
      exportFields: Array.isArray(rawConfig.exportFields)
        ? [...rawConfig.exportFields]
        : [],
    };
    const config = datasetConfig[activeKey];

    bulkOptions.value = { dataset: activeKey, items: [...config.bulkOptions] };
    if (activeKey === "institutions" && Array.isArray(allOptions.groups)) {
      bulkOptions.value.groups = [...allOptions.groups];
    }

    const storageKey = `ccplus_schema_filters_${activeKey}`;

    Object.keys(filterOptions).forEach((key) => {
      delete filterOptions[key];
    });

    headers.value = [{ title: "", key: "" }];
    getTableHeaderFields(config.fields).forEach((fld) => {
      headers.value.push(buildHeaderEntry(fld));
    });

    const sortedFields = [...config.fields].sort(
      (a, b) =>
        Number(a.tableOrder ?? a.order ?? 999) -
        Number(b.tableOrder ?? b.order ?? 999),
    );

    sortedFields.forEach((fld) => {
      if (fld.name === "conso" && !isConsoAdmin) return;
      fld.static = config.static.includes(fld.name);

      const isFiscalYr = fld.name === "fiscalYr";
      let fiscalYrOptions;
      if (isFiscalYr) {
        fiscalYrOptions = buildFiscalYearOptions();
        fld.optVal = "label";
        fld.optTxt = "label";
      }

      const rawFieldOptions =
        fld.name === "fiscalYr" ? fiscalYrOptions : allOptions[fld.name];
      const fallbackOptions = fld.options ?? [];
      const sourceOptions = rawFieldOptions ?? fallbackOptions;
      const isSelectLike = [
        "select",
        "mselect",
        "selectObj",
        "toggle",
      ].includes(fld.type);
      if (
        isSelectLike &&
        (fld.options === "fromLoader" || fld.name === "fiscalYr") &&
        rawFieldOptions !== undefined
      ) {
        const urlOptions = Array.isArray(rawFieldOptions)
          ? rawFieldOptions.filter((opt) => isActiveFilterOption(opt, fld.name))
          : rawFieldOptions;

        const isPrimitiveArray =
          Array.isArray(urlOptions) &&
          urlOptions.length > 0 &&
          typeof urlOptions.at(0) !== "object";
        const effectiveType =
          fld.filterType === "multi"
            ? isPrimitiveArray
              ? "mtext"
              : "mselect"
            : fld.type;

        const isSinglePrimitive =
          Array.isArray(urlOptions) &&
          effectiveType !== "mselect" &&
          effectiveType !== "mtext" &&
          (fld.optTxt === undefined || fld.optVal === undefined);

        let items = [];
        let show = false;
        if (REFRESHABLE_DATASETS.has(activeKey)) {
          items = [...urlOptions];
          show = items.length > 0 && fld.isFilter;
        } else if (
          fld.name === "fiscalYr" ||
          (activeKey === "institutions" && fld.name === "groups")
        ) {
          items = [...urlOptions];
          show = fld.isFilter;
        } else {
          items = resolvePresentOptionItems(urlOptions, fld, allItems);
          show = items.length === 0 ? false : fld.isFilter;
        }
        filterOptions[fld.name] = {
          name: fld.name,
          label: fld.label,
          type: effectiveType,
          items,
          val: fld.optVal,
          txt: fld.optTxt,
          show: isSinglePrimitive ? fld.isFilter : show,
          col: fld.filterCol || fld.name,
          truncate: fld.truncate ?? null,
          groupBy: fld.groupBy ?? null,
          value:
            effectiveType === "mselect" || effectiveType === "mtext"
              ? []
              : null,
        };
      } else if (
        fld.type === "toggle" &&
        fld.isFilter &&
        (sourceOptions.length > 0 || fld.name === "is_conso")
      ) {
        const isHideNoJsonToggle = ["no_inst", "no_plat", "no_host"].includes(
          fld.name,
        );
        filterOptions[fld.name] = {
          name: fld.name,
          label: fld.label,
          type: "toggle",
          show: fld.isFilter,
          col: fld.filterCol || fld.name,
          truncate: fld.truncate ?? null,
          items: [...sourceOptions],
          value: fld.name === "is_conso" ? "All" : "Inactive",
        };
      } else if (
        fld.isFilter &&
        (fld.type === "text" || fld.type === "mtext")
      ) {
        const items =
          fld.options === "fromLoader" && Array.isArray(allOptions[fld.name])
            ? allOptions[fld.name].filter((opt) =>
                isActiveFilterOption(opt, fld.name),
              )
            : Array.isArray(fld.options)
              ? [...fld.options]
              : [];

        filterOptions[fld.name] = {
          name: fld.name,
          label: fld.label,
          type: fld.type,
          show: true,
          col: fld.filterCol || fld.name,
          truncate: fld.truncate ?? null,
          value: fld.type === "text" ? null : [],
          items,
        };
      } else if (fld.isFilter && fld.type === "ymrange") {
        filterOptions[fld.name] = {
          name: fld.name,
          label: fld.label,
          type: "ymrange",
          show: true,
          col: fld.filterCol || fld.name,
          truncate: null,
          items: [],
          value: { fromYM: "", toYM: "" },
        };
      } else if (Array.isArray(fld.options)) {
        const targetCol = fld.filterCol || fld.name;
        const items =
          allItems.length > 0
            ? fld.options.filter((opt) =>
                allItems
                  .flatMap((itm) => itm[targetCol])
                  .includes(opt[fld.optVal]),
              )
            : fld.options;

        const effectiveType = fld.filterType === "multi" ? "mselect" : fld.type;

        filterOptions[fld.name] = {
          name: fld.name,
          label: fld.label,
          type: effectiveType,
          val: fld.optVal,
          txt: fld.optTxt,
          show: fld.isFilter,
          col: targetCol,
          truncate: fld.truncate ?? null,
          items: [...items],
          value:
            effectiveType === "mselect" || effectiveType === "mtext"
              ? []
              : null,
        };
      }
    });

    const instFilter =
      filterOptions.institutions ||
      filterOptions.institution ||
      filterOptions.inst_id;
    const grpFilter =
      filterOptions.groups || filterOptions.group || filterOptions.group_id;
    if (
      instFilter &&
      grpFilter &&
      instFilter.items?.length > 0 &&
      grpFilter.items?.length > 0
    ) {
      instFilter.show = false;
      grpFilter.show = true;
      filterOptions.scope_mode = {
        name: "scope_mode",
        label: "Scope Mode",
        type: "scope_switch",
        show: true,
        col: "scope_mode",
        items: [],
        value: true,
      };
    }
    const statusField = config.fields.find((f) => f.name === "status");
    const hasStatusSwitch =
      activeKey === "credentials" || Boolean(statusField?.isFilter);

    if (hasStatusSwitch) {
      if (filterOptions.status) {
        delete filterOptions.status;
      }
      if (filterOptions.statuses) {
        filterOptions.statuses.show = false;
      }
      filterOptions.status_switch = {
        name: "status_switch",
        label: "Status",
        type: "status_switch",
        show: true,
        col: "status",
        items: [],
        value: activeKey === "credentials" ? "Enabled" : "Active",
      };
    }

    if (filterOptions.is_conso) {
      filterOptions.is_conso.show = true;
      if (!filterOptions.is_conso.value) {
        filterOptions.is_conso.value = "All";
      }
    }

    if (activeKey === "platforms") {
      filterOptions.releases = {
        name: "releases",
        label: "Releases",
        type: "release_switch",
        show: true,
        col: "reg_releases",
        items: [],
        value: "All",
      };
    }

    if (activeKey === "connections") {
      filterOptions.connections_switch = {
        name: "connections_switch",
        label: "Connections",
        type: "connections_switch",
        show: true,
        col: "connections_switch",
        items: [],
        value: "Connected",
      };
    }

    if (activeKey === "harvests" && filterOptions.updates) {
      if (!filterOptions.updates.value) {
        filterOptions.updates.value = "Last Hour";
      }
    }

    if (activeKey === "audit") {
      filterOptions.is_conso = {
        name: "is_conso",
        label: "Consortial",
        type: "toggle",
        show: true,
        col: "is_conso",
        items: [],
        value: "All",
      };
      filterOptions.valid_types = {
        name: "valid_types",
        label: "Validation",
        type: "valid_switch",
        show: true,
        col: "valid_state",
        items: [],
        value: "Not Validated",
      };
      filterOptions.valid_target = {
        name: "valid_target",
        label: "Unvalidated Scope",
        type: "valid_target_switch",
        show: true,
        col: "valid_state",
        items: [],
        value: "All",
      };
      for (const k of ["no_inst", "no_plat", "no_host"]) {
        if (filterOptions[k]) {
          filterOptions[k].value = "Inactive";
        }
      }
    }
    searchFields.value = config.fields
      .filter((fld) => fld.searchable === true || fld.searchable === "true")
      .map((f) => f.name);
    editableFields.value = config.fields
      .filter((fld) => fld.editable)
      .map((f) => f.name);
    urlRoot.value = config.urlRoot;

    if (activeKey === "formConfig" || activeKey === "tableConfig") {
      try {
        const saved = JSON.parse(sessionStorage.getItem(storageKey) || "{}");
        Object.entries(saved).forEach(([k, val]) => {
          if (!filterOptions[k] || val === undefined || val === null) return;
          const wantsArray =
            filterOptions[k].type === "mselect" ||
            filterOptions[k].type === "mtext";
          if (wantsArray) {
            filterOptions[k].value = Array.isArray(val) ? val : [val];
          } else {
            filterOptions[k].value = Array.isArray(val)
              ? (val[0] ?? null)
              : val;
          }
        });
      } catch (_) {}

      if (!filterOptions._schemaWatcherActive) {
        Object.defineProperty(filterOptions, "_schemaWatcherActive", {
          value: true,
          enumerable: false,
        });
        watch(
          () =>
            Object.fromEntries(
              Object.entries(filterOptions).map(([k, v]) => [k, v?.value]),
            ),
          (vals) => {
            sessionStorage.setItem(storageKey, JSON.stringify(vals));
          },
          { deep: true },
        );
      }
    }
  }

  function syncLocaleLabels(activeKey = datasetKey()) {
    const config = datasetConfig[activeKey];
    if (!config) return;

    headers.value = [{ title: "", key: "" }];
    getTableHeaderFields(config.fields).forEach((fld) => {
      headers.value.push(buildHeaderEntry(fld));
    });

    Object.keys(filterOptions).forEach((key) => {
      const fld = config.fields.find((f) => f.name === key);
      if (fld) filterOptions[key].label = fld.label;
    });
  }

  return {
    applySchema,
    syncLocaleLabels,
  };
}

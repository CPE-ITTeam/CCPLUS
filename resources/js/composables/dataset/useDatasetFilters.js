// resources/js/composables/dataset/useDatasetFilters.js

import { toValue } from "vue";
import { isActiveFilterOption } from "@/composables/dataset/useDatasetSchema.js";

export function useDatasetFilters({
  datasetKey,
  filterOptions,
  allOptions,
  allItems,
  filteredItems,
  selectedRows,
  dtKey,
  refreshData,
}) {
  function syncMutualInstitutionGroupVisibility() {
    const instFilter =
      filterOptions.institutions ||
      filterOptions.institution ||
      filterOptions.inst_id;
    const grpFilter =
      filterOptions.groups || filterOptions.group || filterOptions.group_id;
    const isAudit = toValue(datasetKey) === "audit";

    const validTarget = isAudit ? (filterOptions.valid_target?.value || "All") : "All";
    const vt = filterOptions.valid_types?.value;
    const isNotValOnly =
      isAudit &&
      (Array.isArray(vt)
        ? vt.includes("Not Validated") && !vt.includes("Validated")
        : vt === "Not Validated");

    // On Audit when specifically targeting Platform validation issues, hide Institution/Group scope
    if (isNotValOnly && validTarget === "Platform") {
      if (filterOptions.scope_mode) filterOptions.scope_mode.show = false;
      if (instFilter) instFilter.show = false;
      if (grpFilter) grpFilter.show = false;
      if (filterOptions.platforms) {
        filterOptions.platforms.show = filterOptions.platforms.items?.length > 0;
      }
      return;
    }

    // Otherwise, keep Platform visible alongside Institution / Group
    if (filterOptions.platforms) {
      filterOptions.platforms.show = filterOptions.platforms.items?.length > 0;
    }

    if (filterOptions.scope_mode) {
      const hasInstItems = instFilter?.items?.length > 0;
      const hasGrpItems = grpFilter?.items?.length > 0;
      filterOptions.scope_mode.show = hasInstItems && hasGrpItems;
      const useGroups = Boolean(filterOptions.scope_mode.value);

      if (instFilter) {
        instFilter.show = !useGroups && hasInstItems;
      }
      if (grpFilter) {
        grpFilter.show = useGroups && hasGrpItems;
      }
      return;
    }

    const instVal = instFilter?.value;
    const grpVal = grpFilter?.value;
    const hasInst = Array.isArray(instVal)
      ? instVal.length > 0
      : Boolean(instVal);
    const hasGrp = Array.isArray(grpVal) ? grpVal.length > 0 : Boolean(grpVal);

    if (grpFilter) grpFilter.show = !hasInst && grpFilter.items?.length > 0;
    if (instFilter) instFilter.show = !hasGrp && instFilter.items?.length > 0;
  }


  function handleFilter(filt) {
    const dsKey = toValue(datasetKey);
    const shouldServerRefresh =
      filt.refresh || dsKey === "jobs" || dsKey === "harvests";
    if (filt.key === "reset") {
      if (dsKey === "formConfig" || dsKey === "tableConfig") {
        sessionStorage.removeItem(`ccplus_schema_filters_${dsKey}`);
      }
      selectedRows.value = [];
      for (const key of Object.keys(filterOptions)) {
        const f = filterOptions[key];
        if (!f) continue;
        if (key === "scope_mode") {
          f.value = false;
          f.show = true;
          continue;
        }
        if (f.type === "ymrange") {
          f.value = { fromYM: "", toYM: "" };
          f.show = true;
          continue;
        }
        if (key === "valid_types") {
          f.value = "Not Validated";
          f.show = true;
          continue;
        }
        if (key === "status_switch") {
          f.value = dsKey === "credentials" ? "Enabled" : "All";
          f.show = true;
          continue;
        }
        if (
          key === "is_conso" ||
          key === "valid_target" ||
          key === "releases"
        ) {
          f.value = "All";
          f.show = true;
          continue;
        }

        if (Array.isArray(f.items) && f.items.length === 0) {
          f.show = false;
          continue;
        }
        if (Array.isArray(f.value)) {
          f.value = [];
        } else if (f.value !== null && f.value !== undefined) {
          f.value = f.type === "toggle" ? "Inactive" : null;
        }
        f.show = true;
      }
      syncMutualInstitutionGroupVisibility();
      if (shouldServerRefresh) {
        refreshData(dsKey);
      } else {
        updateItems();
      }
      return;
    }


    if (
      !filterOptions[filt.key] &&
      (dsKey === "jobs" || dsKey === "harvests") &&
      filt.key === "statuses"
    ) {
      filterOptions.statuses = {
        name: "statuses",
        type: "mselect",
        col: "d_status",
        show: false,
        items: [],
        value: [],
      };
    }

    const target = filterOptions[filt.key];
    if (!target || target.value === undefined) return;

    target.value = filt.value;

    if (filt.key === "scope_mode") {
      const instFilter =
        filterOptions.institutions ||
        filterOptions.institution ||
        filterOptions.inst_id;
      const grpFilter =
        filterOptions.groups || filterOptions.group || filterOptions.group_id;
      const hadClearedValue = Array.isArray(
        filt.value ? instFilter?.value : grpFilter?.value,
      )
        ? (filt.value ? instFilter.value.length : grpFilter.value.length) > 0
        : Boolean(filt.value ? instFilter?.value : grpFilter?.value);

      if (filt.value && instFilter) {
        instFilter.value = Array.isArray(instFilter.value) ? [] : null;
      } else if (!filt.value && grpFilter) {
        grpFilter.value = Array.isArray(grpFilter.value) ? [] : null;
      }
      syncMutualInstitutionGroupVisibility();

      if (shouldServerRefresh && !hadClearedValue) {
        return;
      }
    } else if (
      filt.key.includes("inst") ||
      filt.key.includes("group") ||
      filt.key.includes("platform")
    ) {
      syncMutualInstitutionGroupVisibility();
    }

    if (shouldServerRefresh) {
      refreshData(dsKey);
    } else {
      updateItems();
    }
  }


  function matchesFilter(item, filter) {
    if (!filter || !filter.show) return true;
    if (Array.isArray(filter.value) && filter.value.length === 0) return true;
    if (!Array.isArray(filter.value) && !filter.value) return true;

    if (filter.name === "status_switch") {
      if (!filter.value || filter.value === "All") return true;
      const vals = Array.isArray(filter.value) ? filter.value : [filter.value];
      if (vals.length === 0 || vals.includes("All")) return true;
      const itemStatus = String(item[filter.col] || "").toLowerCase();
      return vals.some((v) => String(v).toLowerCase() === itemStatus);
    }

    if (filter.name === "connections_switch") {
      if (!filter.value || filter.value === "All") return true;
      const isConnected = ["PR", "DR", "TR", "IR"].some(
        (rpt) =>
          item[rpt] === "Active" ||
          item[rpt] === true ||
          (Array.isArray(item[`${rpt.toLowerCase()}_insts`]) &&
            item[`${rpt.toLowerCase()}_insts`].length > 0) ||
          (Array.isArray(item[`${rpt.toLowerCase()}_groups`]) &&
            item[`${rpt.toLowerCase()}_groups`].length > 0)
      );
      if (filter.value === "Connected") return isConnected;
      if (filter.value === "Unconnected") return !isConnected;
      return true;
    }

    if (filter.name === "is_conso") {
      if (filter.value === "All" || filter.value === "Inactive") return true;
      const dsKey = toValue(datasetKey);
      const flag =
        dsKey === "platforms"
          ? Boolean(item.is_connected ?? Number(item.instance_count || 0) > 0)
          : Boolean(item[filter.col] ?? item.is_conso);
      if (filter.value === "Active") return flag;
      if (filter.value === "NonConso") return !flag;
      return true;
    }

    if (filter.name === "releases") {
      if (!filter.value || filter.value === "All") return true;
      const target = String(filter.value).trim();
      const raw = item[filter.col];
      const tokens = Array.isArray(raw)
        ? raw.flatMap((r) => String(r).split(/[\s,;|]+/))
        : raw != null
          ? String(raw).split(/[\s,;|]+/)
          : [];
      const normalized = tokens
        .map((t) => t.trim().replace(/^R/i, ""))
        .filter(Boolean);
      if (target === "5") {
        return normalized.includes("5") && !normalized.includes("5.1");
      }
      return normalized.includes(target);
    }
    if (filter.name === "valid_types") {
      if (!filter.value || filter.value === "All") return true;
      const vals = Array.isArray(filter.value) ? filter.value : [filter.value];
      if (vals.length === 0 || vals.includes("All")) return true;
      const states = Array.isArray(item[filter.col]) ? item[filter.col] : [];
      return vals.some((v) => {
        if (v === "Validated") return states.includes("Fully Validated");
        if (v === "Not Validated") return states.includes("Not Fully Validated");
        return states.includes(v);
      });
    }

    if (filter.name === "valid_target") {
      const vt = filterOptions.valid_types?.value;
      const hasNotVal = Array.isArray(vt)
        ? vt.includes("Not Validated")
        : vt === "Not Validated";
      if (!hasNotVal) return true;
      if (!filter.value || filter.value === "All") return true;
      const states = Array.isArray(item[filter.col]) ? item[filter.col] : [];
      if (filter.value === "Platform")
        return states.includes("Platform Not Validated");
      if (filter.value === "Institution")
        return states.includes("Institution Not Validated");
      return true;
    }


    if (filter.type === "ymrange") {
      const fromYM = filter.value?.fromYM || "";
      const toYM = filter.value?.toYM || "";
      if (!fromYM && !toYM) return true;
      const ym = String(item[filter.col] || "");
      if (fromYM && ym < fromYM) return false;
      if (toYM && ym > toYM) return false;
      return true;
    }

    if (filter.type === "select" || filter.type === "text") {
      const targetVal =
        typeof filter.value === "object" && filter.value !== null
          ? (filter.value.id ?? filter.value.value ?? filter.value.name)
          : filter.value;

      if (Array.isArray(item[filter.col])) {
        return item[filter.col].some((f) => String(f) === String(targetVal));
      }
      return String(item[filter.col]) === String(targetVal);
    }
    if (filter.type === "toggle") {
      if (["no_inst", "no_plat", "no_host"].includes(filter.name)) {
        return filter.value === "Active" ? true : Boolean(item[filter.col]);
      }
      if (!filter.value || filter.value === "All") return true;
      const rawVal = item[filter.col];
      if (filter.value === "Active") {
        return rawVal === "Active" || rawVal === true || rawVal === 1 || rawVal === "1";
      }
      if (filter.value === "Inactive") {
        return rawVal === "Inactive" || rawVal === false || rawVal === 0 || rawVal === "0" || !rawVal;
      }
      return String(rawVal) === String(filter.value);
    }

    if (filter.type === "mselect" || filter.type === "mtext") {
      const targets = Array.isArray(filter.value)
        ? filter.value.map((v) => String(v).trim().toLowerCase())
        : [String(filter.value).trim().toLowerCase()];

      let itemValues = [];
      if (Array.isArray(item[filter.col])) {
        itemValues = item[filter.col].map((v) =>
          String(v).trim().toLowerCase(),
        );
      } else if (item[filter.col] !== undefined && item[filter.col] !== null) {
        itemValues = String(item[filter.col])
          .split(",")
          .map((v) => v.trim().toLowerCase());
      }

      if (filter.col === "group_string" || filter.col === "group_ids") {
        const fallbackIds = Array.isArray(item.group_ids)
          ? item.group_ids.map((v) => String(v).trim())
          : item.group_ids
            ? String(item.group_ids)
                .split(",")
                .map((v) => v.trim())
            : [];
        if (fallbackIds.some((id) => targets.includes(id))) return true;
      }

      return itemValues.some((val) => targets.includes(val));
    }

    return true;
  }


  function syncFilterOptionItems() {
    if (allItems.length === 0) return;

    const dsKey = toValue(datasetKey);
    const isServerFiltered = dsKey === "jobs" || dsKey === "harvests";

    for (const key of Object.keys(filterOptions)) {
      const filter = filterOptions[key];
      if (!filter) continue;
      if (
        filter.type === "ymrange" ||
        key === "is_conso" ||
        key === "status_switch" ||
        key === "connections_switch" ||
        key === "valid_types" ||
        key === "valid_target" ||
        key === "releases"
      ) {
        filter.show = true;
        continue;
      }

      const rawSource = allOptions[key];
      if (!Array.isArray(rawSource)) continue;
      if (isServerFiltered && key === "statuses") continue;

      const source = rawSource.filter((opt) => isActiveFilterOption(opt, key));

      if (isServerFiltered) {
        filter.items = [...source];
        filter.show = filter.items.length > 0;
        continue;
      }

      const pool = allItems.filter((item) =>
        Object.keys(filterOptions).every((otherKey) =>
          otherKey === key
            ? true
            : matchesFilter(item, filterOptions[otherKey]),
        ),
      );

      const presentValues = new Set(
        pool
          .flatMap((itm) => itm[filter.col] ?? [])
          .map((v) => String(v).trim()),
      );

      filter.items = source
        .map((opt) => (typeof opt === "string" ? opt.trim() : opt))
        .filter((opt) => {
          const optValue =
            filter.val && typeof opt === "object" && opt !== null
              ? opt[filter.val]
              : opt;
          return presentValues.has(String(optValue).trim());
        });

      filter.show = filter.items.length > 0;
    }

    syncMutualInstitutionGroupVisibility();
  }


  function updateItems() {
    if (allItems.length === 0) {
      filteredItems.splice(0, filteredItems.length);
      return;
    }

    const dsKey = toValue(datasetKey);
    const isServerFiltered = dsKey === "jobs" || dsKey === "harvests";

    const filterResult = isServerFiltered
      ? [...allItems]
      : allItems.filter((item) =>
          Object.keys(filterOptions).every((key) =>
            matchesFilter(item, filterOptions[key]),
          ),
        );

    if (
      filterOptions.is_conso &&
      typeof filterOptions.platforms !== "undefined" &&
      Array.isArray(allOptions.platforms)
    ) {
      const activePlatforms = allOptions.platforms.filter((itm) =>
        isActiveFilterOption(itm, "platforms"),
      );
      const mode = filterOptions.is_conso.value;
      filterOptions.platforms.items =
        mode === "Active"
          ? activePlatforms.filter((itm) => Boolean(itm.is_conso))
          : mode === "NonConso"
            ? activePlatforms.filter((itm) => !itm.is_conso)
            : activePlatforms;
    }

    filteredItems.splice(0, filteredItems.length, ...filterResult);
    syncFilterOptionItems();
  }

  return {
    syncMutualInstitutionGroupVisibility,
    handleFilter,
    matchesFilter,
    syncFilterOptionItems,
    updateItems,
  };
}

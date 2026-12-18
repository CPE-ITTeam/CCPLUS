// resources/js/utils/datasetHelpers.js
import {
  getLanguageOptions,
  getThemeOptions,
  getFiscalYearOptions,
  getServerDefaults,
  formatPhone,
} from '@/config/localization.js';
import { buildFiscalYearOptions } from '@/composables/dataset/useDatasetSchema.js';
import { useAuthStore } from '@/stores/useAuthStore.js';

export { getLanguageOptions, getThemeOptions, getFiscalYearOptions };

export function parseIdList(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map(Number);
  return String(raw)
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean)
    .map(Number);
}

export function normalizeFiscalYearInput(rawVal, fiscalYrOptions = []) {
  if (rawVal === undefined || rawVal === null || !Array.isArray(fiscalYrOptions)) {
    return rawVal;
  }
  const normalized = String(rawVal).trim().toLowerCase();
  const match = fiscalYrOptions.find(
    (opt, idx) =>
      opt.name.toLowerCase() === normalized ||
      opt.fullName.toLowerCase() === normalized ||
      String(idx + 1) === normalized
  );
  return match ? match.label : rawVal;
}

export function formatDurationMinutes(totalMins) {
  const mins = Number(totalMins) || 0;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  const parts = [];
  if (hours > 0) parts.push(`${hours} ${hours === 1 ? 'hour' : 'hours'}`);
  if (rem > 0 || hours === 0) parts.push(`${rem} ${rem === 1 ? 'minute' : 'minutes'}`);
  return parts.join(' ');
}

export function syncRecordInPools(id, updatedRecord, ...pools) {
  pools.forEach((pool) => {
    if (!Array.isArray(pool)) return;
    const idx = pool.findIndex((item) => item.id == id);
    if (idx >= 0) {
      Object.keys(updatedRecord).forEach((key) => {
        if (key !== 'id') {
          pool[idx][key] = updatedRecord[key];
        }
      });
    }
  });
}

export function buildDefaultStateMap(optionList, fallbackKeys) {
  if (Array.isArray(optionList)) {
    return optionList.reduce((acc, item) => {
      acc[item.name] = false;
      return acc;
    }, {});
  }
  return fallbackKeys.reduce((acc, key) => {
    acc[key] = false;
    return acc;
  }, {});
}

export function hydrateEditItem(item, datasetKey, config, fiscalYrOptions = []) {
  const localizedItem = { ...item };

  config.fields.forEach((fld) => {
    if (fld.type === 'select' && fld.name === 'types' && localizedItem.type_id !== undefined) {
      localizedItem.types = localizedItem.type_id;
      localizedItem.reset_type = false;
    }
    if (fld.type === 'select' && fld.name === 'type' && localizedItem.type_id !== undefined) {
      localizedItem.type = localizedItem.type_id;
    }
    if (fld.type === 'select' && fld.name === 'institutions' && localizedItem.inst_id !== undefined) {
      localizedItem.institutions = localizedItem.inst_id;
    }
  });

  if (datasetKey === 'institutions') {
    localizedItem.groups = parseIdList(localizedItem.group_ids);
  }

  if (datasetKey === 'groups') {
    localizedItem.institutions = parseIdList(localizedItem.member_ids);
  }

  if (localizedItem.fiscalYr !== undefined && localizedItem.fiscalYr !== null) {
    localizedItem.fiscalYr = normalizeFiscalYearInput(localizedItem.fiscalYr, fiscalYrOptions);
  }

  if (localizedItem.phone) {
    localizedItem.phone = formatPhone(localizedItem.phone, localizedItem.language);
  }

  return localizedItem;
}

export function buildNewItemDefaults(config, options = {}, defaultFiscalYr = 1) {
  const item = {};

  config.fields.forEach((fld) => {
    if (fld.type === 'toggle') {
      item[fld.name] = fld.addValue ?? 'Inactive';
    } else if (fld.type === 'mselect' || fld.type === 'array') {
      item[fld.name] = [];
    } else if (fld.name === 'report_state') {
      item[fld.name] = buildDefaultStateMap(options.master_reports, ['PR', 'DR', 'TR', 'IR']);
    } else if (fld.name === 'connector_state') {
      item[fld.name] = buildDefaultStateMap(options.all_connectors, [
        'customer_id',
        'requestor_id',
        'api_key',
        'extra_args',
      ]);
    } else if (fld.name === 'fiscalYr') {
      const fyOptions =
        Array.isArray(options.fiscalYr) && options.fiscalYr.length > 0
          ? options.fiscalYr
          : buildFiscalYearOptions();
      const matchedOpt = fyOptions.find(
        (opt, idx) =>
          opt.id == defaultFiscalYr ||
          opt.name === defaultFiscalYr ||
          opt.label === defaultFiscalYr ||
          idx + 1 == defaultFiscalYr,
      );
      item[fld.name] = matchedOpt
        ? matchedOpt.label
        : normalizeFiscalYearInput(defaultFiscalYr, fyOptions);
    } else if (fld.name === 'language' || fld.name === 'theme' || fld.name === 'time_zone') {
      const authStore = useAuthStore();
      const defaults =
        config.urlRoot === '/api/users'
          ? authStore.effectiveLocalization
          : getServerDefaults();
      const key = fld.name === 'time_zone' ? 'timezone' : fld.name;
      item[fld.name] = fld.addValue ?? defaults[key] ?? null;
    } else {
      item[fld.name] = null;
    }
  });

  return item;
}

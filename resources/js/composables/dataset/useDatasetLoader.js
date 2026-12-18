// resources/js/composables/dataset/useDatasetLoader.js

import api from '@/services/api.js';
import { buildConfigRows } from '@/config/datasetConfig.js';

const POST_GET_DATASETS = new Set(['jobs', 'audit']);

export function useDatasetLoader({
  datasetConfig,
  consoKey,
  isAdmin,
  dtLoading,
  truncated,
  allItems,
  filteredItems,
  allOptions,
  filterOptions,
  selectedRows,
  applySchema,
  updateItems,
}) {
  function serializeFilters() {
    const serialized = {};
    Object.keys(filterOptions).forEach((key) => {
      if (filterOptions[key]?.type === 'ymrange') {
        const val = filterOptions[key].value || {};
        serialized.fromYM = val.fromYM || '';
        serialized.toYM = val.toYM || '';
      } else {
        serialized[key] = filterOptions[key].value;
      }
    });
    return serialized;
  }

  function syncOptions(incomingOptions) {
    if (!incomingOptions) return;

    Object.keys(allOptions).forEach((key) => {
      if (!(key in incomingOptions)) {
        delete allOptions[key];
      }
    });

    Object.assign(allOptions, incomingOptions);

    Object.keys(incomingOptions).forEach((key) => {
      if (Array.isArray(incomingOptions[key])) {
        allOptions[key] = [...incomingOptions[key]];
      }
    });
  }

  async function prefetchMasterGroups() {
    try {
      const { data } = await api.get('/api/groups');
      if (data?.records) {
        allOptions.groups = data.records.map((g) => ({
          id: Number(g.id),
          name: g.name,
        }));
      }
    } catch (err) {
      console.error('[DatasetLoader] Background master group pre-fetch failed:', err);
    }
  }

  const isCanceledError = (error) =>
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.message === 'Request aborted';

  async function loadDataset(datasetKey) {
    const config = datasetConfig[datasetKey];
    if (!config) return;
    if (datasetKey === 'tableConfig' || datasetKey === 'formConfig') {
      const rows = buildConfigRows(datasetKey);
      const DATASET_LABELS = {
        badCredentials: 'Bad Credentials',
        formConfig: 'Form Config',
        savedreports: 'Saved Reports',
        tableConfig: 'Table Config',
      };
      const toOptions = (arr) =>
        [...new Set(arr.filter(Boolean))]
          .sort((a, b) => String(a).localeCompare(String(b)))
          .map((v) => ({
            value: v,
            title:
              DATASET_LABELS[v] ||
              String(v).charAt(0).toUpperCase() + String(v).slice(1),
          }));

      truncated.value = false;
      allItems.splice(0, allItems.length, ...rows);
      filteredItems.splice(0, filteredItems.length, ...rows);
      syncOptions({
        dataset: toOptions(rows.map((r) => r.dataset)),
        type: toOptions(rows.map((r) => r.type)),
      });
      applySchema(datasetKey);
      updateItems();
      dtLoading.value = false;
      return;
    }

    if (consoKey.value === '' && datasetKey !== 'consortia') return;

    dtLoading.value = true;
    try {
      const params = datasetKey === 'institutions' ? { role: isAdmin ? 'admin' : 'viewer' } : {};
      const { data } = await api.get(config.urlRoot, { params });
      truncated.value = Boolean(data.truncated);
      allItems.splice(0, allItems.length, ...(data.records || []));
      filteredItems.splice(0, filteredItems.length, ...(data.records || []));

      syncOptions(data?.options);

      if (datasetKey === 'institutions') {
        await prefetchMasterGroups();
      }
    } catch (error) {
      if (!isCanceledError(error)) {
        console.error(`Error fetching records for ${datasetKey}:`, error);
      }
    } finally {
      applySchema(datasetKey);
      if (datasetKey === 'audit' || datasetKey === 'harvests') {
        await refreshData(datasetKey);
      } else {
        updateItems();
      }
      dtLoading.value = false;
    }
  }

  async function refreshData(datasetKey) {
    const config = datasetConfig[datasetKey];
    if (!config) return;
    if (consoKey.value === '' && datasetKey !== 'consortia') return;

    dtLoading.value = true;
    const filters = serializeFilters();

    try {
      let response;
      const params = {
        filters,
        type: datasetKey,
        ...(datasetKey === 'institutions' ? { role: isAdmin ? 'admin' : 'viewer' } : {}),
      };

      if (POST_GET_DATASETS.has(datasetKey)) {
        const res = await api.post(`${config.urlRoot}/getItems`, { filters, type: datasetKey });
        response = res.data || res;
      } else {
        const res = await api.get(config.urlRoot, { params });
        response = res.data;
      }

      if (response?.result) {
        truncated.value = Boolean(response.truncated);
        allItems.splice(0, allItems.length, ...(response.records || []));
        filteredItems.splice(0, filteredItems.length, ...(response.records || []));
        selectedRows.value = [];
        updateItems();
      }
    } catch (error) {
      if (!isCanceledError(error)) {
        console.error(`Error refreshing records for ${datasetKey}:`, error);
      }
    } finally {
      dtLoading.value = false;
    }
  }

  function appendOption(key, item, idKey = 'id') {
    if (!Array.isArray(allOptions[key])) {
      allOptions[key] = [];
    }
    const id = item?.[idKey];
    const exists =
      id !== undefined &&
      allOptions[key].some((opt) => opt && opt[idKey] === id);

    if (!exists) {
      allOptions[key].push(item);
    }
  }

  return {
    loadDataset,
    refreshData,
    appendOption,
  };
}

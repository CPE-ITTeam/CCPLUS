// resources/js/composables/useRegistryProgress.js
import { ref } from 'vue';
import api from '@/services/api.js';
import i18n from '@/plugins/i18n.js';

const t = (key) => i18n.global.t(key);
const STORAGE_KEY = 'ccplus_last_registry_refresh';

function loadSavedSummary() {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

const refreshProgress = ref({
  active: false,
  cancelling: false,
  current: 0,
  total: 0,
  name: '',
  message: '',
});
const lastRefreshSummary = ref(loadSavedSummary());
let registryPollTimer = null;

function handleBeforeUnload(event) {
  if (refreshProgress.value.active) {
    event.preventDefault();
    event.returnValue = '';
  }
}

function setUnloadGuard(enabled) {
  if (typeof window === 'undefined') return;
  if (enabled) {
    window.addEventListener('beforeunload', handleBeforeUnload);
  } else {
    window.removeEventListener('beforeunload', handleBeforeUnload);
  }
}

export function useRegistryProgress() {
  function stopRegistryProgress() {
    if (registryPollTimer) {
      clearTimeout(registryPollTimer);
      registryPollTimer = null;
    }
    refreshProgress.value.active = false;
    setUnloadGuard(false);
  }

  async function pollRegistryProgress() {
    if (!refreshProgress.value.active) return;
    try {
      const { data } = await api.get('/api/global/registries/progress');
      if (!refreshProgress.value.active) return;

      if (data.status === 'running') {
        refreshProgress.value.current = data.current ?? 0;
        refreshProgress.value.total = data.total ?? 0;
        const activeMessage = data.name || data.message || '';
        refreshProgress.value.name = activeMessage;
        refreshProgress.value.message = activeMessage;
      } else if (data.status === 'done' || data.status === 'cancelled') {
        stopRegistryProgress();
        return;
      }
    } catch { }

    if (refreshProgress.value.active) {
      registryPollTimer = setTimeout(pollRegistryProgress, 1500);
    }
  }

  function startRegistryProgress() {
    stopRegistryProgress();
    const initialMsg = t('tables.fetching_registry_list');
    refreshProgress.value.active = true;
    refreshProgress.value.cancelling = false;
    refreshProgress.value.current = 0;
    refreshProgress.value.total = 0;
    refreshProgress.value.name = initialMsg;
    refreshProgress.value.message = initialMsg;
    setUnloadGuard(true);
    registryPollTimer = setTimeout(pollRegistryProgress, 1200);
  }

  async function syncRegistryProgress() {
    if (refreshProgress.value.active) return;
    try {
      const { data } = await api.get('/api/global/registries/progress');
      if (data.status === 'running') {
        refreshProgress.value.active = true;
        refreshProgress.value.cancelling = false;
        refreshProgress.value.current = data.current ?? 0;
        refreshProgress.value.total = data.total ?? 0;
        const activeMessage = data.name || data.message || '';
        refreshProgress.value.name = activeMessage;
        refreshProgress.value.message = activeMessage;
        setUnloadGuard(true);
        registryPollTimer = setTimeout(pollRegistryProgress, 1500);
      }
    } catch { }
  }

  function saveRegistrySummary(payload) {
    lastRefreshSummary.value = payload;
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch { }
    }
  }

  function clearRegistrySummary() {
    lastRefreshSummary.value = null;
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY);
    }
  }

  async function cancelRegistryRefresh() {
    refreshProgress.value.cancelling = true;
    try {
      await api.get('/api/global/registries/cancel');
    } catch (error) {
      console.error('Failed to cancel registry refresh:', error);
    } finally {
      refreshProgress.value.cancelling = false;
      stopRegistryProgress();
    }
  }

  return {
    refreshProgress,
    lastRefreshSummary,
    startRegistryProgress,
    stopRegistryProgress,
    syncRegistryProgress,
    saveRegistrySummary,
    clearRegistrySummary,
    cancelRegistryRefresh,
  };
}

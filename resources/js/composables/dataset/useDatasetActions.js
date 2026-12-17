// resources/js/composables/dataset/useDatasetActions.js

import { ref, unref } from 'vue';
import { createDatasetClient } from '@/services/api.js';
import i18n from '@/plugins/i18n.js';

const t = (key) => i18n.global.t(key);

function extractErrorMessage(error, fallback) {
  if (error.response?.status === 422) {
    const validationErrors = error.response.data?.errors;
    if (validationErrors && typeof validationErrors === 'object') {
      const firstKey = Object.keys(validationErrors)[0];
      if (firstKey && validationErrors[firstKey]) {
        const errorPayload = validationErrors[firstKey];
        return Array.isArray(errorPayload) ? errorPayload[0] : errorPayload;
      }
    }
    return error.response.data?.message || error.response.data?.msg || t('messages.validation_failed');
  }
  return error.response?.data?.message || error.response?.data?.msg || fallback;
}

export function useDatasetActions(urlRoot) {
  const isProcessing = ref(false);
  const client = () => createDatasetClient(unref(urlRoot) || '');

  // Handles both Add and Edit form submission cycles safely
  async function saveItem(updatedValues, formDialogType, itemId = null) {
    isProcessing.value = true;
    const isEdit = formDialogType === 'Edit';

    try {
      const response = isEdit
        ? await client().update(itemId, updatedValues)
        : await client().create(updatedValues);

      let payload = response;
      if (response && response.data !== undefined) {
        payload = response.data;
      }

      const isSuccess = payload && (payload.result === true || payload.result === 1 || payload.success === true);

      if (isSuccess) {
        return {
          success: true,
          record: payload.record || payload.data || updatedValues,
          msg: payload.msg || payload.message || t('messages.operation_success'),
        };
      }

      return {
        success: false,
        msg: payload?.msg || payload?.message || t('messages.server_rejected'),
      };
    } catch (error) {
      console.error(`[DatasetActions] Error during ${formDialogType}:`, error.response?.data || error);
      return {
        success: false,
        msg: extractErrorMessage(error, t('messages.unexpected_server_error')),
      };
    } finally {
      isProcessing.value = false;
    }
  }

  // Manages inline field updates (status toggles, validations)
  async function toggleStatusField(id, field, value, currentItemState) {
    const payload = {};
    const booleanFields = new Set(['exclude_zeros', 'rpt_only']);

    if (field === 'status') {
      payload.is_active = value === 'Active' ? 1 : 0;
    } else if (field === 'inst_valid' || field === 'plat_valid' || field === 'format') {
      payload[field] = value;
    } else if (booleanFields.has(field)) {
      payload[field] = value ? 1 : 0;
    } else {
      return { success: false, msg: t('messages.unsupported_column') };
    }

    try {
      const response = await client().update(id, payload);
      const resData = response?.data !== undefined ? response.data : response;
      if (!resData.result) return { success: false, msg: resData.msg };

      const mutatedRecord = { ...currentItemState };
      if (field === 'status') {
        mutatedRecord.is_active = payload.is_active;
        mutatedRecord.status = value;
      } else if (booleanFields.has(field)) {
        mutatedRecord[field] = payload[field];
      } else if (field === 'format') {
        mutatedRecord.format = value;
      } else {
        mutatedRecord[field] = value;
        if (mutatedRecord.inst_valid === 'Active' && mutatedRecord.plat_valid === 'Active') {
          mutatedRecord.valid_state = ['Fully Validated'];
        } else {
          mutatedRecord.valid_state = [];
          if (mutatedRecord.inst_valid === 'Inactive') mutatedRecord.valid_state.push('Institution Not Validated');
          if (mutatedRecord.plat_valid === 'Inactive') mutatedRecord.valid_state.push('Platform Not Validated');
          mutatedRecord.valid_state.push('Not Fully Validated');
        }
      }
      return { success: true, record: mutatedRecord, msg: resData.msg };
    } catch (error) {
      console.error('[DatasetActions] Error syncing validation toggle:', error.response?.data || error);
      return {
        success: false,
        msg: extractErrorMessage(error, t('messages.sync_status_failed')),
      };
    }
  }

  // Row deletion handler
  async function deleteItem(id) {
    try {
      const response = await client().remove(id);
      const resData = response?.data !== undefined ? response.data : response;
      return { success: !!resData.result, msg: resData.msg };
    } catch (error) {
      console.error('[DatasetActions] Error executing row destruction:', error.response?.data || error);
      return {
        success: false,
        msg: extractErrorMessage(error, t('messages.server_connection_lost')),
      };
    }
  }

  return { isProcessing, saveItem, toggleStatusField, deleteItem };
}

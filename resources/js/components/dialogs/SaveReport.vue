<!-- components/dialogs/SaveReport.vue -->
<script setup>
import { ref, computed, watch, nextTick } from 'vue';
import { useI18n } from 'vue-i18n';
import BaseDialogLayout from './BaseDialogLayout.vue';

const { t } = useI18n();

const props = defineProps({
  saved_reports: { type: Array, required: true },
});

const emit = defineEmits(['save', 'cancel']);

const failure = ref('');
const saveId = ref(null);
const newTitle = ref('');
const saveType = ref('Create');
const titleInputRef = ref(null);

const selectedReport = computed(() =>
  props.saved_reports.find((rpt) => rpt.id == saveId.value) || null
);

watch(saveType, async (newType) => {
  failure.value = '';
  if (newType === 'Create') {
    saveId.value = null;
    newTitle.value = '';
    await nextTick();
    titleInputRef.value?.focus();
  } else {
    newTitle.value = '';
  }
});

async function chooseExisting() {
  failure.value = '';
  if (selectedReport.value) {
    newTitle.value = selectedReport.value.title;
    await nextTick();
    titleInputRef.value?.focus();
  }
}

// Save emits the ID and Title string
function saveConfig() {
  if (saveType.value === 'Update' && !saveId.value) {
    failure.value = t('dialogs.name_required_to_save');
    return;
  }
  if (!newTitle.value || newTitle.value.trim() === '') {
    failure.value = t('dialogs.name_required_to_save');
    return;
  }
  emit('save', { id: saveId.value || 0, title: newTitle.value.trim() });
}
</script>

<template>
  <BaseDialogLayout @close="emit('cancel')">
    <!-- Header Title Slot -->
    <template #title>
      {{ $t('dialogs.save_report_title') }}
    </template>

    <!-- Main Content Area -->
    <v-form @submit.prevent="saveConfig">
      <v-container class="pa-0">
        <v-row class="d-flex" no-gutters>
          <v-col class="d-flex">
            <v-radio-group :label="$t('dialogs.save_type')" v-model="saveType" inline hide-details="auto">
              <v-radio :label="$t('dialogs.create_new_saved_report')" value="Create" />
              <v-radio
                v-if="props.saved_reports.length > 0"
                :label="$t('dialogs.update_existing_saved_report')"
                value="Update"
              />
            </v-radio-group>
          </v-col>
        </v-row>

        <!-- UPDATE MODE: Select Existing Report -->
        <v-row v-if="saveType === 'Update'" class="d-flex pt-4" no-gutters>
          <v-col>
            <v-autocomplete
              v-model="saveId"
              :items="props.saved_reports"
              :label="$t('datasets.savedreports.title')"
              item-title="title"
              item-value="id"
              autofocus
              @update:modelValue="chooseExisting()"
            />
          </v-col>
        </v-row>

        <!-- EDITABLE TITLE FIELD (Create or Selected Update) -->
        <v-row v-if="saveType === 'Create' || selectedReport" class="d-flex pt-4" no-gutters>
          <v-col>
            <v-text-field
              ref="titleInputRef"
              v-model="newTitle"
              :label="saveType === 'Update' ? $t('dialogs.new_title', 'New Title') : $t('dialogs.title_label')"
              :autofocus="saveType === 'Create'"
            />
          </v-col>
        </v-row>

        <v-row v-if="failure" class="d-flex pt-3" no-gutters>
          <v-col>
            <span class="text-error text-caption" role="alert" v-text="failure"></span>
          </v-col>
        </v-row>
      </v-container>

      <button type="submit" class="d-none" aria-hidden="true"></button>
    </v-form>

    <!-- Footer Actions Slot -->
    <template #actions>
      <v-spacer />
      <v-btn color="primary" variant="flat" @click="saveConfig">
        {{ $t('common.save') }}
      </v-btn>
      <v-btn variant="text" @click="emit('cancel')">
        {{ $t('common.cancel') }}
      </v-btn>
    </template>
  </BaseDialogLayout>
</template>

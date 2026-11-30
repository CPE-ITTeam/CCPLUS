<!-- views/datasets/TableConfig.vue -->
<script setup>
  import DatasetViewer from '@/components/tables/DatasetViewer.vue';
  const emit = defineEmits(['updateConso']);
</script>

<template>
  <DatasetViewer datasetKey="tableConfig" @updateConso="$emit('updateConso', $event)" />
</template>

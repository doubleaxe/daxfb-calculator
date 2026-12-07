<script setup lang="ts">
import { onMounted } from 'vue';

import { useFlowChartModelBase } from '#core/game/model/index.js';
import { loadFlowChartFromCurrentUrl } from '#core/utils/LoadFlowChart.js';

import ErrorDialog from './ErrorDialog.vue';

const flowChartModel = useFlowChartModelBase();

onMounted(() => {
    loadFlowChartFromCurrentUrl(flowChartModel);
});
</script>

<template>
    <ErrorDialog />
    <slot />
</template>

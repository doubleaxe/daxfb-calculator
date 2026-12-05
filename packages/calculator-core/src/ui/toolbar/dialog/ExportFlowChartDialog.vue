<script setup lang="ts">
import { css } from '@daxfb/styles/css';
import { hstack, vstack } from '@daxfb/styles/patterns';
import { PhCheck, PhCopy, PhFloppyDisk, PhShareNetwork } from '@phosphor-icons/vue';
import { useClipboard, useDebounceFn, useShare } from '@vueuse/core';
import Button from 'primevue/button';
import Dialog from 'primevue/dialog';
import InputText from 'primevue/inputtext';
import Select from 'primevue/select';
import Textarea from 'primevue/textarea';
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue';

import {
    createFlowChartEncoder,
    encodeFlowChartNameHeader,
    encodeToTarget,
    ExportTarget,
    type FlowChartEncoderOptions,
    flowChartNameToFileName,
    useFlowChartModelBase,
} from '#core/game/model/index.js';

const EXPORT_FORMATS = [
    { label: 'Raw', value: 'raw' },
    { label: 'Compress', value: 'compress' },
    { label: 'Split', value: 'split' },
    { label: 'Url', value: 'url' },
] as const;
type ExportFormat = (typeof EXPORT_FORMATS)[number]['value'];

const SPLIT_SIZE = 60;

const visible = defineModel<boolean>({ required: true });

const flowChartModel = useFlowChartModelBase();
const gameData = flowChartModel.gameData;

const flowChartName = ref(flowChartModel.chartName);
const exportFormat = ref<ExportFormat>('compress');
const exportTarget = ref<string>(ExportTarget.DEFAULT);
const fullyEncodedFlowChart = ref('');
const targetedFlowChart = ref('');
const objectUrl = ref<null | string>(null);
const objectAnchor = useTemplateRef<HTMLAnchorElement>('objectAnchor');

const exportFormatOptions = [...EXPORT_FORMATS];
const exportTargetOptions = Object.values(ExportTarget).map((value) => ({ label: value, value }));
const fileName = computed(() => flowChartNameToFileName(flowChartName.value));
const encoderOptions = computed<FlowChartEncoderOptions>(() => {
    switch (exportFormat.value) {
        case 'compress':
            return { compress: true };
        case 'raw':
            return {};
        case 'split':
            return { compress: true, split: SPLIT_SIZE };
        case 'url':
            return { url: true };
    }
    return {};
});

const dialogClass = css({
    width: { base: '[100vw]', md: '[100vw]', lg: '[52rem]' },
    maxWidth: '[100vw]',
    height: { base: '[100vh]', md: '[100vh]', lg: 'auto' },
    maxHeight: '[100vh]',
    margin: '0',
    display: 'flex',
    flexDirection: 'column',
});

const { copy, copied, isSupported: isClipboardSupported } = useClipboard();
const { share, isSupported: isShareSupported } = useShare();

function updateTargetedFlowChart() {
    const encoder = createFlowChartEncoder(gameData, encoderOptions.value);
    const encodedFlowChart = encoder.encode(flowChartModel.save());
    fullyEncodedFlowChart.value = encodedFlowChart;
    if (encoderOptions.value.url) {
        targetedFlowChart.value = encodedFlowChart;
        return;
    }
    const withNameHeader = encodeFlowChartNameHeader(encodedFlowChart, flowChartName.value, encoderOptions.value);
    targetedFlowChart.value = encodeToTarget(withNameHeader, exportTarget.value);
}
const debouncedUpdateTargetedFlowChart = useDebounceFn(updateTargetedFlowChart, 200);

function saveToFile() {
    if (objectUrl.value) {
        URL.revokeObjectURL(objectUrl.value);
        objectUrl.value = null;
    }
    const blob = new Blob([fullyEncodedFlowChart.value], { type: 'text/plain' });
    objectUrl.value = URL.createObjectURL(blob);
    nextTick(() => {
        objectAnchor.value?.click();
    }).catch(() => {});
}

watch(visible, (value) => {
    if (!value) return;
    flowChartName.value = flowChartModel.chartName;
    updateTargetedFlowChart();
});
watch(flowChartName, (value) => {
    if (!value) {
        flowChartName.value = flowChartModel.defaultChartName;
        return;
    }
    flowChartModel.setChartName(value);
    debouncedUpdateTargetedFlowChart().catch(() => {});
});
watch([exportFormat, exportTarget], debouncedUpdateTargetedFlowChart);
</script>

<template>
    <Dialog
        v-model:visible="visible"
        header="Export Flow Chart"
        modal
        dismissable-mask
        :pt="{ root: { class: dialogClass } }"
    >
        <div :class="vstack({ gap: '3', width: 'full' })">
            <div :class="hstack({ gap: '2', alignItems: 'flex-end', width: 'full' })">
                <div :class="vstack({ gap: '1', flex: '1', minWidth: '0' })">
                    <label for="flow-chart-name">Flow Chart Name</label>
                    <InputText id="flow-chart-name" v-model="flowChartName" fluid />
                </div>
                <div :class="vstack({ gap: '1', width: '[9rem]', flexShrink: 0 })">
                    <label for="export-format">Format</label>
                    <Select
                        v-model="exportFormat"
                        input-id="export-format"
                        :options="exportFormatOptions"
                        option-label="label"
                        option-value="value"
                        fluid
                    />
                </div>
                <div :class="vstack({ gap: '1', width: '[9rem]', flexShrink: 0 })">
                    <label for="export-target">Target</label>
                    <Select
                        v-model="exportTarget"
                        input-id="export-target"
                        :options="exportTargetOptions"
                        option-label="label"
                        option-value="value"
                        fluid
                    />
                </div>
            </div>
            <div :class="hstack({ gap: '2', alignItems: 'flex-start', width: 'full' })">
                <Textarea
                    :model-value="targetedFlowChart"
                    readonly
                    :rows="16"
                    wrap="off"
                    fluid
                    :class="
                        css({
                            fontFamily: '[monospace]',
                            flex: '1',
                            minWidth: '0',
                            whiteSpace: 'pre',
                            overflowX: 'auto',
                        })
                    "
                />
                <div :class="vstack({ gap: '2', width: '[10rem]', flexShrink: 0 })">
                    <Button
                        v-if="isClipboardSupported"
                        severity="secondary"
                        variant="outlined"
                        size="small"
                        fluid
                        :class="hstack({ gap: '1', justifyContent: 'center' })"
                        @click="copy(targetedFlowChart)"
                    >
                        <PhCheck v-if="copied" />
                        <PhCopy v-else />
                        <span>Copy To Clipboard</span>
                    </Button>
                    <Button
                        v-if="isShareSupported"
                        severity="secondary"
                        variant="outlined"
                        size="small"
                        fluid
                        :class="hstack({ gap: '1', justifyContent: 'center' })"
                        @click="share({ title: flowChartName, text: targetedFlowChart })"
                    >
                        <PhShareNetwork />
                        <span>Share</span>
                    </Button>
                    <Button
                        severity="secondary"
                        variant="outlined"
                        size="small"
                        fluid
                        :class="hstack({ gap: '1', justifyContent: 'center' })"
                        @click="saveToFile()"
                    >
                        <PhFloppyDisk />
                        <span>Save To File</span>
                    </Button>
                    <a
                        v-if="objectUrl"
                        ref="objectAnchor"
                        :download="fileName"
                        :href="objectUrl"
                        :class="css({ display: 'none' })"
                    />
                </div>
            </div>
        </div>
    </Dialog>
</template>

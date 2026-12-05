<script setup lang="ts">
import { css } from '@daxfb/styles/css';
import { hstack, vstack } from '@daxfb/styles/patterns';
import { PhClipboardText, PhDownloadSimple, PhFileArrowUp } from '@phosphor-icons/vue';
import { useClipboard } from '@vueuse/core';
import Button from 'primevue/button';
import Dialog from 'primevue/dialog';
import Message from 'primevue/message';
import Textarea from 'primevue/textarea';
import { ref, useTemplateRef, watch } from 'vue';

import {
    createFlowChartDecoder,
    decodeFlowChartNameHeader,
    fileNameToFlowChartName,
    useFlowChartModelBase,
} from '#core/game/model/index.js';
import { ErrorCollector } from '#core/utils/ErrorCollector.js';

const visible = defineModel<boolean>({ required: true });

const flowChartModel = useFlowChartModelBase();
const shortName = flowChartModel.gameData.description.shortName;

const loadedFlowChart = ref('');
const fileName = ref('');
const errors = ref<string[]>([]);
const inputFile = useTemplateRef<HTMLInputElement>('inputFile');

const dialogClass = css({
    width: { base: '[100vw]', md: '[100vw]', lg: '[42rem]' },
    maxWidth: '[100vw]',
    height: { base: '[100vh]', md: '[100vh]', lg: 'auto' },
    maxHeight: '[100vh]',
    margin: '0',
    display: 'flex',
    flexDirection: 'column',
});

const { isSupported: isClipboardSupported } = useClipboard();

function showError(err: unknown) {
    errors.value = new ErrorCollector().collectError(err).print();
}

async function paste() {
    try {
        loadedFlowChart.value = await globalThis.navigator.clipboard.readText();
        fileName.value = '';
        errors.value = [];
    } catch (err) {
        showError(err);
    }
}

function openFilePicker() {
    inputFile.value?.click();
}

async function loadFlowChartFromFile(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
        loadedFlowChart.value = await file.text();
        fileName.value = file.name;
        errors.value = [];
    } catch (err) {
        showError(err);
    }
}

function load() {
    errors.value = [];
    if (!loadedFlowChart.value.trim()) {
        errors.value = ['No flow chart data'];
        return;
    }
    const { flowChartName, encodedFlowChart } = decodeFlowChartNameHeader(loadedFlowChart.value);
    const decodeErrors = new ErrorCollector();
    const decoder = createFlowChartDecoder(shortName, decodeErrors);
    const serializedFlowChart = decoder.decode(encodedFlowChart);
    if (!serializedFlowChart) {
        errors.value = decodeErrors.print();
        if (!errors.value.length) {
            errors.value = ['Failed to decode flow chart'];
        }
        return;
    }
    const loadErrors = new ErrorCollector();
    flowChartModel.load(serializedFlowChart, loadErrors);
    if (loadErrors.haveErrors) {
        errors.value = loadErrors.print();
        return;
    }
    if (flowChartName) {
        flowChartModel.setChartName(flowChartName);
    } else if (fileName.value) {
        flowChartModel.setChartName(fileNameToFlowChartName(fileName.value));
    }
    visible.value = false;
}

watch(visible, (value) => {
    if (!value) return;
    loadedFlowChart.value = '';
    fileName.value = '';
    errors.value = [];
});
</script>

<template>
    <Dialog
        v-model:visible="visible"
        header="Import Flow Chart"
        modal
        dismissable-mask
        :pt="{ root: { class: dialogClass } }"
    >
        <div :class="vstack({ gap: '3', width: 'full' })">
            <div :class="hstack({ gap: '2', alignItems: 'flex-start', width: 'full' })">
                <Textarea
                    v-model="loadedFlowChart"
                    placeholder="Paste flow chart data"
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
                        @click="paste()"
                    >
                        <PhClipboardText />
                        <span>Paste From Clipboard</span>
                    </Button>
                    <Button
                        severity="secondary"
                        variant="outlined"
                        size="small"
                        fluid
                        :class="hstack({ gap: '1', justifyContent: 'center' })"
                        @click="openFilePicker()"
                    >
                        <PhFileArrowUp />
                        <span>Load From File</span>
                    </Button>
                    <input
                        ref="inputFile"
                        type="file"
                        accept=".txt,text/plain"
                        :class="css({ display: 'none' })"
                        @change="loadFlowChartFromFile"
                    />
                </div>
            </div>
            <Message v-for="(error, index) in errors" :key="index" severity="error" :closable="false">
                {{ error }}
            </Message>
            <Button severity="primary" :class="hstack({ gap: '1', justifyContent: 'center' })" @click="load()">
                <PhDownloadSimple />
                <span>Import Flow Chart</span>
            </Button>
        </div>
    </Dialog>
</template>

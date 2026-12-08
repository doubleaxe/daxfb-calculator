<script setup lang="ts">
import { css } from '@daxfb/styles/css';
import { hstack, vstack } from '@daxfb/styles/patterns';
import { PhClipboardText, PhDownloadSimple, PhFileArrowUp } from '@phosphor-icons/vue';
import { useClipboard } from '@vueuse/core';
import Button from 'primevue/button';
import Dialog from 'primevue/dialog';
import Textarea from 'primevue/textarea';
import { ref, useTemplateRef, watch } from 'vue';

import { useHistoryManager } from '#core/game/actions/index.js';
import { useFlowChartModelBase } from '#core/game/model/index.js';
import { useWaitDialogHidden } from '#core/utils/composables/WaitDialogHidden.js';
import { showError } from '#core/utils/ErrorCollector.js';
import { loadFlowChart } from '#core/utils/LoadFlowChart.js';

const visible = defineModel<boolean>({ required: true });

const LoadFlowChartErrorTitle = 'Error loading flowchart';
const flowChartModel = useFlowChartModelBase();
const historyManager = useHistoryManager();

const loadedFlowChart = ref('');
const fileName = ref('');
const inputFile = useTemplateRef<HTMLInputElement>('inputFile');
const { hideDialogAndWait, onAfterHide } = useWaitDialogHidden(visible);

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

async function paste() {
    try {
        loadedFlowChart.value = await window.navigator.clipboard.readText();
        fileName.value = '';
    } catch (err) {
        showError(err, LoadFlowChartErrorTitle);
    }
}

function openFilePicker() {
    inputFile.value?.click();
}

async function loadFlowChartFromFile(evt: Event) {
    const input = evt.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
        loadedFlowChart.value = await file.text();
        fileName.value = file.name;
    } catch (err) {
        showError(err, LoadFlowChartErrorTitle);
    }
    await load();
}

async function load() {
    const { loaded, errorCollector } = loadFlowChart(
        flowChartModel,
        loadedFlowChart.value,
        fileName,
        historyManager
    );
    if (loaded) {
        await hideDialogAndWait();
    }
    errorCollector?.showError();
}

watch(visible, (value) => {
    if (!value) return;
    loadedFlowChart.value = '';
    fileName.value = '';
});
</script>

<template>
    <Dialog
        v-model:visible="visible"
        header="Import Flow Chart"
        modal
        dismissable-mask
        :pt="{ root: { class: dialogClass } }"
        @after-hide="onAfterHide"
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
                        severity="info"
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
            <Button severity="primary" :class="hstack({ gap: '1', justifyContent: 'center' })" @click="load()">
                <PhDownloadSimple />
                <span>Import Flow Chart</span>
            </Button>
        </div>
    </Dialog>
</template>

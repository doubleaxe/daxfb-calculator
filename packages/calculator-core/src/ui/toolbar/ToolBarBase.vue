<script setup lang="ts">
import { useHistoryManager } from '@daxfb/core/game/actions/index.js';
import { css } from '@daxfb/styles/css';
import { hstack } from '@daxfb/styles/patterns';
import {
    PhArrowUUpLeft,
    PhArrowUUpRight,
    PhDownloadSimple,
    PhList,
    PhMoon,
    PhSun,
    PhUploadSimple,
    PhX,
} from '@phosphor-icons/vue';
import { useEventListener } from '@vueuse/core';
import Button from 'primevue/button';
import { ref } from 'vue';

import { useDarkModeStore } from '#core/stores/DarkModeStore.js';
import { useFactoryPaletteState } from '#core/stores/FactoryPaletteState.js';

import ExportFlowChartDialog from './dialog/ExportFlowChartDialog.vue';
import ImportFlowChartDialog from './dialog/ImportFlowChartDialog.vue';

const factoryPaletteState = useFactoryPaletteState();
const isDark = useDarkModeStore();
const historyManager = useHistoryManager();

const exportDialogVisible = ref(false);
const importDialogVisible = ref(false);

function isEditableTarget(target: EventTarget | null) {
    if (!(target instanceof HTMLElement)) return false;
    return target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName);
}

function handleKeydown(evt: KeyboardEvent) {
    if (!evt.ctrlKey || evt.altKey || evt.metaKey) return;
    if (evt.key.toLowerCase() !== 'z') return;
    if (isEditableTarget(evt.target)) return;

    if (evt.shiftKey) {
        if (!historyManager.canRedo) return;
        historyManager.redo();
    } else {
        if (!historyManager.canUndo) return;
        historyManager.undo();
    }
    evt.preventDefault();
}

useEventListener(window, 'keydown', handleKeydown);
</script>

<template>
    <div :class="hstack({ alignItems: 'center', paddingInline: '1', flex: '[1 1 0%]' })">
        <div :class="hstack()">
            <Button
                aria-label="Toggle palette"
                severity="secondary"
                variant="outlined"
                @click="factoryPaletteState.toggleFactoryPalette()"
            >
                <PhX v-if="factoryPaletteState.factoryPaletteOpened" />
                <PhList v-else />
            </Button>
        </div>
        <div :class="hstack({ flex: '[1 1 0%]' })"></div>
        <div :class="hstack()">
            <Button
                aria-label="Import flow chart"
                severity="secondary"
                variant="outlined"
                @click="importDialogVisible = true"
            >
                <PhUploadSimple />
            </Button>
            <Button
                aria-label="Export flow chart"
                severity="secondary"
                variant="outlined"
                @click="exportDialogVisible = true"
            >
                <PhDownloadSimple />
            </Button>
            <Button
                aria-label="Undo"
                severity="secondary"
                variant="outlined"
                :disabled="!historyManager.canUndo"
                @click="historyManager.undo()"
            >
                <PhArrowUUpLeft />
            </Button>
            <Button
                aria-label="Redo"
                severity="secondary"
                variant="outlined"
                :disabled="!historyManager.canRedo"
                @click="historyManager.redo()"
            >
                <PhArrowUUpRight />
            </Button>
            <Button
                :class="css({ color: isDark ? 'yellow.300' : 'blue.600' })"
                aria-label="Toggle color scheme"
                severity="secondary"
                variant="outlined"
                @click="isDark = !isDark"
            >
                <PhSun v-if="isDark" />
                <PhMoon v-else />
            </Button>
        </div>
    </div>
    <ImportFlowChartDialog v-model="importDialogVisible" />
    <ExportFlowChartDialog v-model="exportDialogVisible" />
</template>

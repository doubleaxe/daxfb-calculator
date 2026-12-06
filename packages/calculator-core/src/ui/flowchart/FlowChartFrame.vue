<script setup lang="ts">
import './flow.css';

import { css } from '@daxfb/styles/css';
import { useDroppable } from '@dnd-kit/vue';
import { useTemplateRef } from 'vue';

import { useFlowChartModelBase } from '#core/game/model/index.js';
import { FlowChartDroppable, FlowChartFrameId } from '#core/types/flowchart/types.js';

import FlowChart from './FlowChart.vue';

const flowChartModel = useFlowChartModelBase();

const element = useTemplateRef('element');
useDroppable({ id: FlowChartDroppable, element });

function onClick(evt: MouseEvent) {
    flowChartModel.events.emit('paneClickAnywhere', evt);
}
function onPointerLeave(evt: PointerEvent) {
    flowChartModel.events.emit('panePointerLeave', evt);
}
function onPointerOver(evt: PointerEvent) {
    flowChartModel.events.emit('panePointerOver', evt);
}
</script>

<template>
    <div
        :id="FlowChartFrameId"
        ref="element"
        :class="css({ width: 'full', height: 'full' })"
        @click="onClick"
        @pointerleave="onPointerLeave"
        @pointerover="onPointerOver"
    >
        <FlowChart />
    </div>
</template>

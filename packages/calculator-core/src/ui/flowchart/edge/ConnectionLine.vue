<script setup lang="ts">
import { css } from '@daxfb/styles/css';
import type { ConnectionLineProps } from '@xyflow/vue';
import { getBezierPath } from '@xyflow/vue';
import { computed } from 'vue';

import { useFlowChartModelBase } from '#core/game/model/index.js';
import { ConnectionMode, useFlowConnectionState } from '#core/stores/FlowConnectionState.js';

// eslint-disable-next-line vue/no-unused-properties
const props = defineProps<ConnectionLineProps>();

const flowChartModel = useFlowChartModelBase();
const flowConnectionState = useFlowConnectionState();
const data = computed(() => flowChartModel.ioPortById(props.fromHandle?.id ?? ''));
const isDragging = computed(() => flowConnectionState.connectionMode === ConnectionMode.Drag);

function isValid(n: null | number | undefined) {
    if (n === null || n === undefined) return false;
    if (Number.isNaN(n) || !Number.isFinite(n)) return false;
    return true;
}
const edgePath = computed(() => {
    if (!isValid(props.fromX) || !isValid(props.fromY) || !isValid(props.toX) || !isValid(props.toY)) return undefined;
    const [path] = getBezierPath({
        sourceX: props.fromX,
        sourceY: props.fromY,
        sourcePosition: props.fromPosition,
        targetX: props.toX,
        targetY: props.toY,
        targetPosition: props.toPosition,
    });
    return path;
});
</script>

<template>
    <g v-if="data && isDragging && edgePath">
        <path
            :class="
                css({
                    stroke: 'text',
                    strokeWidth: 'var(--game-icon-size-quarter)',
                    fill: 'none',
                })
            "
            :d="edgePath"
        />
        <circle :cx="props.toX" :cy="props.toY" fill="#fff" :r="4" stroke="#6F3381" :stroke-width="1.5" />
    </g>
</template>

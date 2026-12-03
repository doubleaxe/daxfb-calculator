<script setup lang="ts">
import { css, cx } from '@daxfb/styles/css';
import { stack } from '@daxfb/styles/patterns';
import { Handle, Position } from '@xyflow/vue';
import { computed } from 'vue';

import { EdgeStatus, type RecipeIOModelBase } from '#core/game/model/index.js';
import { useDebuggerStore } from '#core/stores/DebuggerStore.js';
import { draggableSelectableCva } from '#core/styles/DraggableSelectable.js';
import GameIcon from '#core/ui/components/GameIcon.vue';

import IOConnectionMarker from './ConnectionMarkerForIO.vue';

const { ioPort } = defineProps<{
    ioPort: RecipeIOModelBase;
}>();

const debuggerStore = useDebuggerStore();

const isLtr = computed(() => (ioPort.isFlipped ? !ioPort.isInput : ioPort.isInput));
const edgePosition = computed(() => (isLtr.value ? Position.Left : Position.Right));

const flowMax = computed(() => ioPort.formatCombinedFlowMax());
const flowTotal = computed(() => ioPort.formatCombinedFlowTotal());
</script>

<template>
    <div :class="stack({ alignItems: 'center', direction: isLtr ? 'row' : 'row-reverse' })">
        <div
            :aria-selected="ioPort.status === EdgeStatus.ConnectionOrigin"
            :class="
                cx(
                    css({ position: 'relative', borderRadius: 'lg', borderColor: 'transparent' }),
                    draggableSelectableCva({ hover: 'cursor', transition: 'lift', select: 'none' })
                )
            "
            data-hoverable
            :data-item="ioPort.key"
        >
            <GameIcon :image="ioPort.image" />
            <span
                v-if="debuggerStore.showItemId"
                :class="
                    css({
                        position: 'absolute',
                        inset: '0',
                        zIndex: '10',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        overflow: 'hidden',
                        fontSize: 'xs',
                        fontWeight: 'bold',
                        lineHeight: 'none',
                        color: 'black',
                        textOverflow: 'ellipsis',
                        textShadow: '[0 0 5px white, 0 0 5px white, 0 0 5px white, 0 0 5px white]',
                        backgroundColor: 'transparent',
                        pointerEvents: 'none',
                    })
                "
            >
                {{ ioPort.ioPortId }}
            </span>
            <Handle
                :id="ioPort.ioPortId"
                :class="
                    css({
                        position: 'absolute',
                        top: '0',
                        left: '0',
                        transform: 'none',
                        minWidth: 'auto',
                        minHeight: 'auto',
                        width: 'full',
                        height: 'full',
                        borderRadius: '[0]',
                        border: '[0px transparent]',
                        backgroundColor: 'transparent',
                        cursor: 'grab',
                    })
                "
                is-connectable-end
                is-connectable-start
                :position="edgePosition"
                :type="ioPort.isInput ? 'target' : 'source'"
            >
                <IOConnectionMarker :status="ioPort.status" />
            </Handle>
        </div>
        <div
            :class="
                cx(
                    stack({ alignItems: isLtr ? 'start' : 'end' }),
                    css({
                        paddingLeft: '1',
                        paddingRight: '1',
                        flex: '1',
                        textAlign: isLtr ? 'left' : 'right',
                        fontSize: 'xs',
                    })
                )
            "
        >
            <div>{{ flowTotal }}</div>
            <div>{{ flowMax }}</div>
        </div>
    </div>
</template>

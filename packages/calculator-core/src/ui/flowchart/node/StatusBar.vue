<script setup lang="ts">
import { css, cx } from '@daxfb/styles/css';
import { hstack } from '@daxfb/styles/patterns';
import { PhArrowLeft, PhArrowRight } from '@phosphor-icons/vue';
import { computed } from 'vue';

import type { FactoryModelBase } from '#core/game/model/index.js';
import { useDebuggerStore } from '#core/stores/DebuggerStore.js';
import { formatNumber } from '#core/utils/format.js';

const props = defineProps<{ factory: FactoryModelBase }>();

const debuggerStore = useDebuggerStore();

const directionIcon = computed(() => (props.factory.isFlipped ? PhArrowLeft : PhArrowRight));
</script>

<template>
    <div
        :class="
            cx(
                hstack({ alignItems: 'center', width: 'full', paddingInline: '1', gap: '1' }),
                css({
                    fontSize: 'sm',
                    lineHeight: 'tight',
                    whiteSpace: 'nowrap',
                    color: 'text.muted',
                    borderTop: '[1px solid {colors.content.border}]',
                    backgroundColor: 'content.hoverBackground',
                })
            )
        "
    >
        <span :class="css({ flex: '1', minWidth: '0', overflow: 'hidden', textOverflow: 'ellipsis' })">
            <template v-if="props.factory.solvedCount !== undefined">
                {{
                    `${props.factory.count ? formatNumber((props.factory.solvedCount * 100) / props.factory.count) : '0'}%`
                }}
                {{ `${formatNumber(props.factory.solvedCount)} / ` }}
            </template>
            {{ formatNumber(props.factory.count) }}
        </span>
        <div :class="hstack({ alignItems: 'center', gap: '1', flexShrink: '0' })">
            <span v-if="debuggerStore.showItemId">{{ props.factory.factoryId }}</span>
            <component :is="directionIcon" :class="css({ flexShrink: 0 })" />
        </div>
    </div>
</template>

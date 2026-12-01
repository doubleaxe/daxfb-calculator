<script setup lang="ts">
import { MoveFactoryAction, useHistoryManager } from '@daxfb/core/game/actions/index.js';
import { Background } from '@vue-flow/background';
import { Controls } from '@vue-flow/controls';
import { ConnectionMode, type EdgeComponent, type NodeComponent, useVueFlow, VueFlow } from '@vue-flow/core';
import type { Component } from 'vue';
import { markRaw, onMounted, watch } from 'vue';

import { useFlowChartModelBase } from '#core/game/model/index.js';
import { type FactoryEdgeType, FactoryEdgeTypeName } from '#core/types/flowchart/edge/types.js';
import type { FactoryNodeType } from '#core/types/flowchart/node/types.js';
import { FactoryNodeTypeName, NodeDragHandleClass } from '#core/types/flowchart/node/types.js';

import ConnectionLine from './edge/ConnectionLine.vue';
import FactoryEdge from './edge/FactoryEdge.vue';
import useFlowChartConnectionManager from './FlowChartConnectionManager.js';
import FlowChartDropIndicator from './FlowChartDropIndicator.vue';
import useFlowChartDropManager from './FlowChartDropManager.js';
import useFlowChartHoverManager from './FlowChartHoverManager.js';
import FactoryNode from './node/FactoryNode.vue';

const nodeTypes: Record<string, NodeComponent> = { [FactoryNodeTypeName]: markRaw(FactoryNode as Component) };
const edgeTypes: Record<string, EdgeComponent> = { [FactoryEdgeTypeName]: markRaw(FactoryEdge as Component) };

const flowChartModel = useFlowChartModelBase();
const historyManager = useHistoryManager();
const { setNodes, setEdges, findNode, findEdge } = useVueFlow();

function syncNodes() {
    const factories = flowChartModel.factories;
    const nodes = [...factories].map((factory) => {
        const existing = findNode(factory.factoryId);
        if (existing) {
            return existing;
        }
        return {
            id: factory.factoryId,
            type: FactoryNodeTypeName,
            position: { ...factory.position },
            dragHandle: `.${NodeDragHandleClass}`,
            data: { factoryId: factory.factoryId },
        } satisfies FactoryNodeType;
    });
    setNodes(nodes);
}

function syncEdges() {
    const links = flowChartModel.links;
    const edges = [...links].map((link) => {
        const existing = findEdge(link.linkId);
        if (existing) return existing;
        return {
            id: link.linkId,
            type: FactoryEdgeTypeName,
            source: link.output.factory.factoryId,
            sourceHandle: link.output.ioPortId,
            target: link.input.factory.factoryId,
            targetHandle: link.input.ioPortId,
            data: { linkId: link.linkId },
        } satisfies FactoryEdgeType;
    });
    setEdges(edges);
}

watch(() => flowChartModel.factoriesGeneration, syncNodes, { flush: 'post' });
watch(() => flowChartModel.linksGeneration, syncEdges, { flush: 'post' });

const { onClickConnectStart, onClickConnectEnd, onConnectStart, onConnectEnd, onConnect, isValidConnection } =
    useFlowChartConnectionManager(flowChartModel);
const { dragIndicator, onPaneMouseLeave, onPaneMouseMove, onPaneClick } = useFlowChartDropManager(flowChartModel);
useFlowChartHoverManager(flowChartModel);

function onNodeDragStop(event: { node: { id: string; position: { x: number; y: number }; type?: string } }) {
    if (event.node.type === FactoryNodeTypeName) {
        const data = flowChartModel.factoryById(event.node.id);
        if (data) {
            historyManager.execute(new MoveFactoryAction(data.factoryId, event.node.position));
        }
    }
}

onMounted(() => {
    syncNodes();
    syncEdges();
});
</script>

<template>
    <VueFlow
        :connection-radius="40"
        :connection-mode="ConnectionMode.Strict"
        :edge-types="edgeTypes"
        :is-valid-connection="isValidConnection"
        :node-types="nodeTypes"
        connect-on-click
        @click-connect-end="onClickConnectEnd"
        @click-connect-start="onClickConnectStart"
        @connect="onConnect"
        @connect-end="onConnectEnd"
        @connect-start="onConnectStart"
        @node-drag-stop="onNodeDragStop"
        @pane-click="onPaneClick"
        @pane-mouse-leave="onPaneMouseLeave"
        @pane-mouse-move="onPaneMouseMove"
    >
        <Background />
        <Controls />
        <FlowChartDropIndicator v-bind="dragIndicator" />
        <template #connection-line="connectionLineProps">
            <ConnectionLine v-bind="connectionLineProps" />
        </template>
    </VueFlow>
</template>

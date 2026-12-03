import type { Node as FlowNode, NodeProps } from '@xyflow/vue';

import type { FactoryModelBase } from '#core/game/model/index.js';

export const FactoryNodeTypeName = 'factoryNode' as const;
export type FactoryNodeData = {
    factoryId: string;
};
export type FactoryNodeType = FlowNode<FactoryNodeData, typeof FactoryNodeTypeName>;

export type FactoryNodeProps = {
    data: FactoryModelBase;
};

export type FactoryNodeInstanceProps = NodeProps<FactoryNodeType>;

export const NodeDragHandleClass = 'node-drag-handle';

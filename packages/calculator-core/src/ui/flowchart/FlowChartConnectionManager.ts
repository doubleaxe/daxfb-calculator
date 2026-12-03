import { ToggleLinkAction, ToggleLinkAutoAction, useHistoryManager } from '@daxfb/core/game/actions/index.js';
import {
    type Connection,
    type IsValidConnection,
    type OnConnectStartParams,
    useVueFlow,
    useVueFlowStore,
} from '@xyflow/vue';
import { onScopeDispose } from 'vue';

import { EdgeStatus, type FlowChartModelBase, NodeStatus, type RecipeIOModelBase } from '#core/game/model/index.js';
import { ConnectionMode, useFlowConnectionState } from '#core/stores/FlowConnectionState.js';

const DragThreshold = 8;
type ConnectStartParams = {
    event?: MouseEvent | TouchEvent;
} & OnConnectStartParams;

export default function useFlowChartConnectionManager(flowChartModel: FlowChartModelBase) {
    const flowConnectionState = useFlowConnectionState();
    const historyManager = useHistoryManager();
    const { cancelConnection } = useVueFlow();
    const vueFlow = useVueFlowStore();

    let pendingDrag: { ioPort: RecipeIOModelBase; x: number; y: number } | undefined;

    function detachPendingDrag() {
        if (!pendingDrag) return;
        window.removeEventListener('pointermove', onPendingDragMove);
        pendingDrag = undefined;
    }

    function onPendingDragMove(event: PointerEvent) {
        if (!pendingDrag) return;
        const distance = Math.hypot(event.clientX - pendingDrag.x, event.clientY - pendingDrag.y);
        if (distance < DragThreshold) return;

        const ioPort = pendingDrag.ioPort;
        detachPendingDrag();

        const wasClickConnection = flowConnectionState.connectionMode === ConnectionMode.Click;
        flowConnectionState.clearActiveConnection();
        if (wasClickConnection) {
            // when a pending click connection turns into a drag, vue-flow keeps
            // waiting for a click destination unless its click state is cleared
            cancelConnection();
            vueFlow.connectionClickStartHandle = null;
        }
        flowConnectionState.startConnection(ioPort, ConnectionMode.Drag);
    }

    onScopeDispose(detachPendingDrag);

    function onClickConnectStart(params: ConnectStartParams) {
        // we manually manage click connections
        // vue-flow has its own click connections, but it is too unpredictable
        // the click connect state remains active even when we also drag the factory
        // we will have unique edge state, and only one will be connected at once
        flowConnectionState.clearActiveConnection();
        const ioPort = flowChartModel.ioPortById(params.handleId ?? '');
        if (ioPort) {
            flowConnectionState.startConnection(ioPort, ConnectionMode.Click);
        }
    }

    function onClickConnectEnd() {
        flowConnectionState.clearActiveConnection();
    }

    function onConnectStart(params: ConnectStartParams) {
        const ioPort = flowChartModel.ioPortById(params.handleId ?? '');
        if (!ioPort) return;

        // a connection drag starts on pointer down, but so does a click
        // connection. Wait for actual pointer movement before switching to
        // drag mode, otherwise the click origin is cleared before the click
        // event arrives.
        detachPendingDrag();
        const event = params.event;
        const point = event && 'touches' in event ? event.touches[0] : event;
        pendingDrag = { ioPort, x: point?.clientX ?? 0, y: point?.clientY ?? 0 };
        window.addEventListener('pointermove', onPendingDragMove);
    }

    function onConnectEnd() {
        detachPendingDrag();
        // on a click connection the click event is emitted after this pointer
        // up, so keep the origin until click connect end.
        if (flowConnectionState.connectionMode === ConnectionMode.Click) return;
        flowConnectionState.clearActiveConnection();
    }

    function onConnect(connection: Connection) {
        const origin = flowConnectionState.origin;
        if (!origin) return;

        const originFactoryId = origin.isInput ? connection.target : connection.source;
        const originHandleId = origin.isInput ? connection.targetHandle : connection.sourceHandle;
        const destFactoryId = origin.isInput ? connection.source : connection.target;
        const destHandleId = origin.isInput ? connection.sourceHandle : connection.targetHandle;
        if (!originFactoryId || !originHandleId || !destFactoryId || !destHandleId) return;

        if (destFactoryId === destHandleId) {
            // factory handle
            historyManager.execute(new ToggleLinkAutoAction(originHandleId, destFactoryId));
            return;
        }

        historyManager.execute(new ToggleLinkAction(originHandleId, destHandleId));
        flowConnectionState.clearActiveConnection();
    }

    const isValidConnection: IsValidConnection = (connection) => {
        const origin = flowConnectionState.origin;
        if (!origin) {
            if (connection.source && connection.target && connection.sourceHandle && connection.targetHandle) {
                // vueflow rechecks connection after we already created it
                const ioPort1 = flowChartModel.ioPortById(connection.sourceHandle);
                const ioPort2 = flowChartModel.ioPortById(connection.targetHandle);
                if (ioPort1 && ioPort2 && ioPort1.findAlreadyLinked(ioPort2)) return true;
            }
            return false;
        }

        const destFactoryId = origin.isInput ? connection.source : connection.target;
        const destHandleId = origin.isInput ? connection.sourceHandle : connection.targetHandle;
        if (!destFactoryId || !destHandleId) return false;

        if (destFactoryId === destHandleId) {
            // factory handle
            const destFactory = flowChartModel.factoryById(destFactoryId);
            if (!destFactory) return false;
            return [NodeStatus.PossibleDest].some((status) => status === destFactory.status);
        }

        const destIoPort = flowChartModel.ioPortById(destHandleId);
        if (!destIoPort) return false;
        return [EdgeStatus.ConnectedDest, EdgeStatus.ConnectionDest].some((status) => status === destIoPort.status);
    };

    return {
        onClickConnectStart,
        onClickConnectEnd,
        onConnectStart,
        onConnectEnd,
        onConnect,
        isValidConnection,
    };
}

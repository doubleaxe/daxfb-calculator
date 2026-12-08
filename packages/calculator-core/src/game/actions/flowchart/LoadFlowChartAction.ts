import type { FlowChartModelBase, SnapshotBase } from '#core/game/model/index.js';
import type { SerializedFlowChart } from '#core/game/model/internal/ModelSerialized.js';
import { createErrorCollector, type ErrorCollector } from '#core/utils/ErrorCollector.js';

import { ActionBase } from '../Action.js';

export class LoadFlowChartAction extends ActionBase {
    private readonly __serializedFlowChart: SerializedFlowChart;
    private readonly __chartName: string | undefined;
    private __errorCollector: ErrorCollector;
    private __snapshot: SnapshotBase | undefined;

    constructor(
        serializedFlowChart: SerializedFlowChart,
        chartName: string | undefined,
        errorCollector: ErrorCollector
    ) {
        super();
        this.__serializedFlowChart = serializedFlowChart;
        this.__chartName = chartName;
        this.__errorCollector = errorCollector;
    }

    override redo() {
        const flowChart = this.__flowChartModel;
        if (!flowChart) return;
        this.__snapshot ??= flowChart.saveToSnapshot();
        flowChart.load(this.__serializedFlowChart, this.__errorCollector);
        this.__errorCollector = createErrorCollector();
        if (this.__chartName) {
            flowChart.setChartName(this.__chartName);
        }
    }

    override undo() {
        const flowChart = this.__flowChartModel;
        const snapshot = this.__snapshot;
        if (!flowChart || !snapshot) return;
        this.__loadSnapshot(flowChart, snapshot);
    }

    private __loadSnapshot(flowChart: FlowChartModelBase, snapshot: SnapshotBase) {
        flowChart.clear();
        snapshot.loadFromSnapshot();
        flowChart.requestSolveGraph();
    }
}

import { type Ref, unref } from 'vue';

import { type HistoryManager, LoadFlowChartAction } from '#core/game/actions/index.js';
import {
    createFlowChartDecoder,
    decodeFlowChartNameHeader,
    fileNameToFlowChartName,
    type FlowChartModelBase,
    getGameSavedFromCurrentUrl,
} from '#core/game/model/index.js';

import { createErrorCollector } from './ErrorCollector.js';

export function loadFlowChart(
    flowChartModel: FlowChartModelBase,
    encodedFlowChart: Ref<string | undefined> | string,
    fileName?: Ref<string | undefined> | string,
    historyManager?: HistoryManager
) {
    const _encodedFlowChart = unref(encodedFlowChart);
    if (!_encodedFlowChart?.trim()) {
        return {
            loaded: false,
        };
    }
    const { flowChartName, encodedFlowChart: encodedFlowChartRaw } = decodeFlowChartNameHeader(_encodedFlowChart);

    const decodeErrors = createErrorCollector('Error loading FlowChart');
    const shortName = flowChartModel.gameData.description.shortName;
    const decoder = createFlowChartDecoder(shortName, decodeErrors);
    const serializedFlowChart = decoder.decode(encodedFlowChartRaw);
    if (!serializedFlowChart || decodeErrors.haveErrors) {
        return {
            loaded: false,
            errorCollector: decodeErrors,
        };
    }

    let chartName: string | undefined;
    if (flowChartName) {
        chartName = flowChartName;
    } else {
        const _fileName = unref(fileName);
        if (_fileName) chartName = fileNameToFlowChartName(_fileName);
    }

    const loadErrors = createErrorCollector("FlowChart possibly wasn't loaded correctly", true);
    if (historyManager) {
        historyManager.execute(new LoadFlowChartAction(serializedFlowChart, chartName, loadErrors));
    } else {
        flowChartModel.load(serializedFlowChart, loadErrors);
        if (chartName) flowChartModel.setChartName(chartName);
    }

    if (loadErrors.haveErrors) {
        return {
            loaded: true,
            errorCollector: loadErrors,
        };
    }
    return {
        loaded: true,
    };
}

export function loadFlowChartFromCurrentUrl(flowChartModel: FlowChartModelBase) {
    const encodedFlowChart = getGameSavedFromCurrentUrl();
    if (encodedFlowChart) {
        const { errorCollector } = loadFlowChart(flowChartModel, encodedFlowChart);
        errorCollector?.showError();
    }
}

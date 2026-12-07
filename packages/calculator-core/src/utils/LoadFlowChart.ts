import { type Ref, unref } from 'vue';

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
    fileName?: Ref<string | undefined> | string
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

    const loadErrors = createErrorCollector("FlowChart possibly wasn't loaded correctly", true);
    flowChartModel.load(serializedFlowChart, loadErrors);
    if (flowChartName) {
        flowChartModel.setChartName(flowChartName);
    } else {
        const _fileName = unref(fileName);
        if (_fileName) flowChartModel.setChartName(fileNameToFlowChartName(_fileName));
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

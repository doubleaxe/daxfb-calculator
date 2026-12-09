import { createInjectionState } from '@vueuse/core';

import { reactivity } from '#core/utils/reactivity.js';

import type { FlowChartModelBase } from './types.js';

const [useProvideFlowChartModelBase, _useFlowChartModelBase] = createInjectionState(
    (flowChartModel: FlowChartModelBase) => reactivity().makeDeepReactive(flowChartModel)
);

export { useProvideFlowChartModelBase };
export function useFlowChartModelBase() {
    const flowChartModel = _useFlowChartModelBase();
    if (!flowChartModel) {
        throw new Error('FlowChartModel is not provided');
    }
    return flowChartModel;
}

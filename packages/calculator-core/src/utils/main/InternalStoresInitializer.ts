import { useProvideHistoryManager } from '@daxfb/core/game/actions/index.js';

import { HistoryManagerImpl } from '#core/game/actions/HistoryManager.js';
import type { FlowChartModelBase } from '#core/game/model/index.js';
import { useProvideFlowChartModelBase } from '#core/game/model/index.js';
import { type GameDataBase, useGameDataBase } from '#core/game/parser/index.js';
import { DebuggerStoreImpl, useProvideDebuggerStore } from '#core/stores/DebuggerStore.js';
import { FactoryPaletteStateImpl, useProvideFactoryPaletteState } from '#core/stores/FactoryPaletteState.js';
import type { FilterStoreBase } from '#core/stores/FilterStoreBase.js';
import { FilterStoreBaseImpl, useProvideFilterStoreBase } from '#core/stores/FilterStoreBase.js';
import { FlowConnectionStateImpl, useProvideFlowConnectionState } from '#core/stores/FlowConnectionState.js';
import { StatusBarStoreImpl, useProvideStatusBarStore } from '#core/stores/StatusBarStore.js';

export type InternalStoresInitializerOptions = {
    flowChartModel: FlowChartModelBase;
    gameData?: GameDataBase;
    store?: FilterStoreBase;
};

export default function useInternalStoresInitializer(options: InternalStoresInitializerOptions) {
    const gameData = options.gameData ?? useGameDataBase();

    const filterStore = options.store ?? new FilterStoreBaseImpl(gameData);
    useProvideFilterStoreBase(filterStore);

    const factoryPaletteState = new FactoryPaletteStateImpl();
    useProvideFactoryPaletteState(factoryPaletteState);

    const statusBarStore = new StatusBarStoreImpl();
    useProvideStatusBarStore(statusBarStore);

    const debuggerStore = new DebuggerStoreImpl();
    useProvideDebuggerStore(debuggerStore);

    const flowChartModel = options.flowChartModel;
    useProvideFlowChartModelBase(flowChartModel);

    const flowConnectionState = new FlowConnectionStateImpl(flowChartModel, statusBarStore);
    useProvideFlowConnectionState(flowConnectionState);

    const historyManager = new HistoryManagerImpl(flowChartModel);
    useProvideHistoryManager(historyManager);

    return {
        gameData,
        filterStore,
        factoryPaletteState,
        flowChartModel,
        flowConnectionState,
        statusBarStore,
        debuggerStore,
        historyManager,
    };
}

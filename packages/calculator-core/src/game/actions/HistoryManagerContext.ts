import type { InterfaceOf } from '@daxfb/shared/types/UtilityTypes.js';
import { createInjectionState } from '@vueuse/core';

import { reactivity } from '#core/utils/reactivity.js';

import type { HistoryManagerImpl } from './HistoryManager.js';

export type HistoryManager = InterfaceOf<HistoryManagerImpl>;

const [useProvideHistoryManager, _useHistoryManager] = createInjectionState(
    (historyManager: HistoryManager): HistoryManager => reactivity().makeDeepReactive(historyManager)
);

export { useProvideHistoryManager };
export function useHistoryManager() {
    const historyManager = _useHistoryManager();
    if (!historyManager) {
        throw new Error('HistoryManager is not provided');
    }
    return historyManager;
}

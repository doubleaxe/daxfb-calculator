import type { InterfaceOf } from '@daxfb/shared/types/UtilityTypes.js';
import { createInjectionState } from '@vueuse/core';
import { reactive } from 'vue';

import { __DEBUG__ } from '#core/utils/debug.js';

const __ENABLE_DEBUG_FEATURES__ = false;

export class DebuggerStoreImpl {
    showItemId: boolean = __DEBUG__ && __ENABLE_DEBUG_FEATURES__;
}

export type DebuggerStore = InterfaceOf<DebuggerStoreImpl>;

const [useProvideDebuggerStore, _useDebuggerStore] = createInjectionState(
    (debuggerStore: DebuggerStore): DebuggerStore => reactive(debuggerStore)
);

export { useProvideDebuggerStore };
export function useDebuggerStore() {
    const debuggerStore = _useDebuggerStore();
    if (!debuggerStore) {
        throw new Error('DebuggerStore is not provided');
    }
    return debuggerStore;
}

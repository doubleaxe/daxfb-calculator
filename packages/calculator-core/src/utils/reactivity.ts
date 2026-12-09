import { createGlobalState } from '@vueuse/core';
import { markRaw, reactive, shallowReactive } from 'vue';

export type Reactivity = {
    makeDeepReactive: <T extends object>(target: T) => T;
    makeNonReactive: <T extends object>(target: T) => T;
    makeShallowReactive: <T extends object>(target: T) => T;
};

export function createDummyReactivity(): Reactivity {
    return {
        makeDeepReactive<T extends object>(target: T) {
            return target;
        },
        makeNonReactive<T extends object>(target: T) {
            return target;
        },
        makeShallowReactive<T extends object>(target: T) {
            return target;
        },
    } satisfies Reactivity;
}

export function createVueReactivity(): Reactivity {
    return {
        makeDeepReactive<T extends object>(target: T) {
            return reactive(target) as T;
        },
        makeNonReactive<T extends object>(target: T) {
            return markRaw(target) as T;
        },
        makeShallowReactive<T extends object>(target: T) {
            return shallowReactive(target) as T;
        },
    } satisfies Reactivity;
}

export const reactivity = createGlobalState(() => createVueReactivity());

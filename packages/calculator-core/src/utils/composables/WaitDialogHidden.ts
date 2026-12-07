import type { Ref } from 'vue';

export function useWaitDialogHidden(visible: Ref<boolean>) {
    let resolveHide: (() => void) | undefined;
    let hidePromise: Promise<void> | undefined;

    function hideDialogAndWait(): Promise<void> {
        if (!visible.value) {
            return hidePromise ?? Promise.resolve();
        }

        hidePromise ??= new Promise<void>((resolve) => {
            resolveHide = resolve;
        });

        visible.value = false;
        return hidePromise;
    }

    function onAfterHide() {
        resolveHide?.();
        resolveHide = undefined;
        hidePromise = undefined;
    }

    return {
        hideDialogAndWait,
        onAfterHide,
    };
}

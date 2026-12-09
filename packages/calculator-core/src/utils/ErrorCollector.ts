import { createGlobalState } from '@vueuse/core';

import { LOG, log } from './debug.js';

const ERROR_COLLECTOR_SYMBOL = Symbol('ErrorCollector');

type MaybeError = {
    cause?: unknown;
    message?: string;
    name?: string;
    stack?: string;
};

export function printError(err: unknown, stack: boolean | undefined, cause: boolean | undefined): string[] {
    if (Array.isArray(err)) {
        if (!err.length) return [];
        return err
            .map((_err) => printError(_err, stack, cause))
            .flat()
            .filter((_err) => _err);
    }
    if (typeof (err as MaybeError).message !== 'string') {
        if (typeof err === 'string' && err.length > 0) {
            return [err];
        }
        if (typeof err === 'number' || typeof err === 'boolean') {
            return [String(err)];
        }
        if (!err) {
            return [];
        }
        try {
            return [JSON.stringify(err)];
        } catch {
            return [];
        }
    }
    const _err = err as MaybeError;
    let messages = [_err.name, _err.message].filter((msg) => msg && typeof msg === 'string').join(': ');
    if (stack && _err.stack) {
        messages += `\n${_err.stack}`;
    }
    if (cause && _err.cause) {
        const _errCause = printError(_err.cause, stack, cause).join('\n');
        if (_errCause) {
            messages += `\nCaused by\n${_errCause}`;
        }
    }
    return [messages];
}

export type ErrorHandler = (error: ErrorCollector, title: string, isWarning?: boolean) => void;

export const getErrorHandler = createGlobalState(() => {
    let errorHandler: ErrorHandler | undefined;
    const _showError: ErrorHandler = (error, title, isWarning) => {
        errorHandler?.(error, title, isWarning);
    };

    return {
        registerErrorHandler: (_errorHandler: ErrorHandler) => {
            errorHandler = _errorHandler;
        },
        unregisterErrorHandler: (_errorHandler: ErrorHandler) => {
            if (errorHandler === _errorHandler) errorHandler = undefined;
        },
        showError: _showError,
    };
});

export function createErrorCollector(defaultTitle?: string, defaultIsWarning?: boolean) {
    const errors: unknown[] = [];

    function isNullOrEmpty(str: null | string | undefined) {
        return str === null || str === undefined || str === '';
    }

    const errorCollector = {
        [ERROR_COLLECTOR_SYMBOL]: true,
        collectError(error: unknown) {
            errors.push(error);
            return errorCollector;
        },
        get haveErrors() {
            return !!errors.length;
        },
        log() {
            const messages = printError(errors, true, true).join('\n');
            if (messages) log(LOG.ERROR, messages);
        },
        print(stack?: boolean, cause?: boolean) {
            return printError(errors, stack, cause);
        },
        showError(title?: string, isWarning?: boolean) {
            if (!errors.length) return;

            if (isNullOrEmpty(title)) title = defaultTitle;
            if (isNullOrEmpty(title)) title = printError(errors, false, false)[0];
            if (isNullOrEmpty(title)) title = 'Unknown error';

            getErrorHandler().showError(errorCollector, title, isWarning ?? defaultIsWarning);
        },
    };
    return errorCollector;
}

export type ErrorCollector = ReturnType<typeof createErrorCollector>;

export function isErrorCollector(value: unknown): value is ErrorCollector {
    return typeof value === 'object' && value !== null && ERROR_COLLECTOR_SYMBOL in value;
}

export function showError(error: unknown, title?: string, isWarning?: boolean) {
    const errorCollector = isErrorCollector(error) ? error : createErrorCollector().collectError(error);
    errorCollector.showError(title, isWarning);
}

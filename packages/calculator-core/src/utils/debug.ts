import type { Values } from '@daxfb/shared/types/UtilityTypes.js';

/// <reference types="vite/client" />
declare global {
    // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
    interface ImportMeta {
        readonly env?: {
            readonly DEV?: boolean;
        };
    }
}

export const __DEBUG__ = !!import.meta.env?.DEV;

export const LOG = {
    TRACE: 1,
    DEBUG: 2,
    INFO: 3,
    WARN: 4,
    ERROR: 5,
} as const;
export type LogSeverity = Values<typeof LOG>;

export const log =
    __DEBUG__ && typeof console?.log === 'function'
        ? (severity: LogSeverity, ...data: unknown[]) => {
              try {
                  if (severity <= LOG.INFO) {
                      console.log(...data);
                  } else if (severity <= LOG.WARN) {
                      console.warn(...data);
                  } else {
                      console.error(...data);
                  }
              } catch {
                  /**/
              }
          }
        : (_severity: LogSeverity, ..._data: unknown[]) => {
              /**/
          };

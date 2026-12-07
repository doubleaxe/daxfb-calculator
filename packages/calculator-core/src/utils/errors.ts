export class CancelError extends Error {
    constructor() {
        super();
        this.message ||= 'Cancelled';
    }
}

export function isCancelError(err: unknown): err is CancelError {
    return err instanceof CancelError;
}

import { ApiError } from '../../shared/api/http';

export function errorText(error: unknown, fallback: string): string {
    if (error instanceof ApiError) {
        const message = error.message || fallback;
        if (error.errorCode && !error.errorCode.startsWith('ERR_HTTP_')) {
            return `${message} (${error.errorCode})`;
        }
        return message;
    }
    if (error instanceof Error && error.message) return error.message;
    return fallback;
}

export function errorRequestId(error: unknown): string | undefined {
    if (error instanceof ApiError) return error.requestId;
    return undefined;
}

export function isVersionConflict(error: unknown): boolean {
    if (!(error instanceof ApiError)) return false;
    return error.status === 412 || error.errorCode === 'ERR_VERSION_CONFLICT';
}

export function isValidationError(error: unknown): boolean {
    if (!(error instanceof ApiError)) return false;
    return error.status === 422 || error.errorCode === 'ERR_INVALID_PARAMS';
}

export function isGameRunningError(error: unknown): boolean {
    if (!(error instanceof ApiError)) return false;
    return error.errorCode === 'ERR_GAME_RUNNING' || error.status === 409;
}

export function validationField(error: unknown): string | undefined {
    if (!(error instanceof ApiError)) return undefined;
    if (error.details && typeof error.details === 'object' && error.details !== null) {
        const details = error.details as Record<string, unknown>;
        if (typeof details.field === 'string') return details.field;
    }
    return undefined;
}

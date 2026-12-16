import { tr } from "../../shared/i18n/tr.ts";
import { ApiError } from '../../shared/api/http';
export interface RoomErrorInfo {
    message: string;
    requestId?: string;
    status?: number;
    errorCode?: string;
}
export function describeRoomError(error: unknown, fallback = tr("\u8BF7\u6C42\u5931\u8D25")): RoomErrorInfo {
    if (error instanceof ApiError) {
        return {
            message: error.message || fallback,
            requestId: error.requestId,
            status: error.status,
            errorCode: error.errorCode,
        };
    }
    if (error instanceof Error && error.message) {
        return { message: error.message };
    }
    return { message: fallback };
}
export function isVersionConflict(error: unknown): boolean {
    return (error instanceof ApiError &&
        (error.status === 412 || error.errorCode === 'ERR_VERSION_CONFLICT'));
}
export function extractFieldErrors(error: unknown): Record<string, string> {
    if (!(error instanceof ApiError))
        return {};
    if (!error.details || typeof error.details !== 'object' || Array.isArray(error.details)) {
        return {};
    }
    const out: Record<string, string> = {};
    for (const [key, value] of Object.entries(error.details as Record<string, unknown>)) {
        if (typeof value === 'string')
            out[key] = value;
    }
    return out;
}

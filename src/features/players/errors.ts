import { tr } from "../../shared/i18n/tr.ts";
import { ApiError } from '../../shared/api/http';
export interface PlayerActionErrorInfo {
    message: string;
    errorCode: string;
    status?: number;
    requestId?: string;
    details?: unknown;
}
export function describePlayerError(error: unknown, fallback = tr("\u64CD\u4F5C\u5931\u8D25")): PlayerActionErrorInfo {
    if (error instanceof ApiError) {
        return {
            message: error.message || fallback,
            errorCode: error.errorCode,
            status: error.status,
            requestId: error.requestId,
            details: error.details,
        };
    }
    if (error instanceof Error && error.message) {
        return { message: error.message, errorCode: '' };
    }
    if (typeof error === 'string' && error) {
        return { message: error, errorCode: '' };
    }
    return { message: fallback, errorCode: '' };
}
export function errorRequestId(error: unknown): string | undefined {
    return error instanceof ApiError ? error.requestId : undefined;
}
export function errorText(error: unknown, fallback: string): string {
    return describePlayerError(error, fallback).message;
}

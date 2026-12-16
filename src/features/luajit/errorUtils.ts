import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { ApiError } from '../../shared/api/http';
import { SUPPORT_REQUIREMENTS, errorCodeMessage, } from '../../entities/luajit/helpers';
export interface LuaJitErrorInfo {
    message: string;
    errorCode: string;
    status?: number;
    requestId?: string;
    missing: string[];
    isGameRunning: boolean;
    isLeaseBusy: boolean;
    isUnsupported: boolean;
    isInvalidPackage: boolean;
}
function extractMissing(details: unknown): string[] {
    if (!details || typeof details !== 'object' || Array.isArray(details))
        return [];
    const missing = (details as Record<string, unknown>).missing;
    if (!Array.isArray(missing))
        return [];
    return missing.filter((item): item is string => typeof item === 'string' && item.trim() !== '');
}
export function describeLuaJitError(error: unknown, fallback = tr("\u8BF7\u6C42\u5931\u8D25")): LuaJitErrorInfo {
    if (error instanceof ApiError) {
        const errorCode = error.errorCode ?? '';
        const mapped = errorCodeMessage(errorCode);
        const serverMessage = (error.message ?? '').trim();
        let message = mapped ?? serverMessage ?? fallback;
        if (mapped && serverMessage && serverMessage !== mapped && !mapped.includes(serverMessage)) {
            message = `${mapped}（${serverMessage}）`;
        }
        if (!message)
            message = fallback;
        const missing = extractMissing(error.details);
        if (missing.length > 0) {
            message = trTpl("{0} \u7F3A\u5931\u8FD0\u884C\u5E93\uFF1A{1}\u3002\u5EFA\u8BAE\u9009\u62E9\u5185\u7F6E\u517C\u5BB9\u6784\u5EFA\u3002", message, missing.join('、'));
        }
        const isGameRunning = errorCode === 'ERR_GAME_RUNNING';
        const isLeaseBusy = errorCode === 'ERR_LEASE_BUSY';
        const isUnsupported = errorCode === 'ERR_LUAJIT_UNSUPPORTED';
        const isInvalidPackage = errorCode === 'ERR_INVALID_PACKAGE';
        if (isUnsupported && !message.includes('Linux x64')) {
            message = `${message} ${SUPPORT_REQUIREMENTS}`;
        }
        return {
            message,
            errorCode,
            status: error.status,
            requestId: error.requestId,
            missing,
            isGameRunning,
            isLeaseBusy,
            isUnsupported,
            isInvalidPackage,
        };
    }
    if (error instanceof Error && error.message) {
        return {
            message: error.message,
            errorCode: '',
            missing: [],
            isGameRunning: false,
            isLeaseBusy: false,
            isUnsupported: false,
            isInvalidPackage: false,
        };
    }
    return {
        message: fallback,
        errorCode: '',
        missing: [],
        isGameRunning: false,
        isLeaseBusy: false,
        isUnsupported: false,
        isInvalidPackage: false,
    };
}

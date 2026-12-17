import { tr } from "../i18n/tr.ts";
import { isRecord } from '../lib/guards.ts';
export class ApiError extends Error {
    status: number;
    errorCode: string;
    details?: unknown;
    requestId?: string;
    constructor(message: string, options: {
        status: number;
        errorCode?: string;
        details?: unknown;
        requestId?: string;
    }) {
        super(message);
        this.name = 'ApiError';
        this.status = options.status;
        this.errorCode = options.errorCode ?? `ERR_HTTP_${options.status}`;
        this.details = options.details;
        this.requestId = options.requestId;
    }
}
export interface RequestOptions {
    signal?: AbortSignal;
    headers?: Record<string, string>;
    idempotencyKey?: string;
    body?: unknown;
    query?: Record<string, string | number | boolean | undefined | null>;
    timeoutMs?: number;
}
type QueryValue = string | number | boolean | undefined | null;
interface Envelope {
    code?: number;
    msg?: string;
    data?: unknown;
    errorCode?: string;
    details?: unknown;
    requestId?: string;
}
const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
function apiBaseUrl(): string {
    const base = import.meta.env?.VITE_API_BASE ?? '';
    return base.replace(/\/+$/, '');
}

export function apiAssetUrl(path: string): string {
    return `${apiBaseUrl()}${path}`;
}
function hasHeader(headers: Record<string, string>, name: string): boolean {
    const target = name.toLowerCase();
    return Object.keys(headers).some((key) => key.toLowerCase() === target);
}
function isBodyInit(body: unknown): body is BodyInit {
    if (typeof body === 'string')
        return true;
    if (typeof FormData !== 'undefined' && body instanceof FormData)
        return true;
    if (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams)
        return true;
    if (typeof Blob !== 'undefined' && body instanceof Blob)
        return true;
    if (body instanceof ArrayBuffer)
        return true;
    return ArrayBuffer.isView(body);
}
function serializeBody(body: unknown, headers: Record<string, string>): BodyInit | undefined {
    if (body === undefined)
        return undefined;
    if (isBodyInit(body))
        return body;
    if (!hasHeader(headers, 'Content-Type'))
        headers['Content-Type'] = 'application/json';
    return JSON.stringify(body);
}
export function buildQuery(params?: Record<string, QueryValue> | null): string {
    if (!params)
        return '';
    const parts: string[] = [];
    for (const [key, value] of Object.entries(params)) {
        if (value === undefined || value === null)
            continue;
        parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
    }
    return parts.join('&');
}
function withQuery(path: string, query?: RequestOptions['query']): string {
    const search = buildQuery(query);
    if (!search)
        return path;
    return `${path}${path.includes('?') ? '&' : '?'}${search}`;
}
export function generateIdempotencyKey(): string {
    const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
    if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
        try {
            return cryptoObj.randomUUID();
        }
        catch {
            // Fall through to the non-crypto fallback below.
        }
    }
    const part = () => Math.random().toString(36).slice(2, 10);
    return `idem-${Date.now().toString(36)}-${part()}-${part()}`;
}
function statusTextError(response: Response): ApiError {
    const message = response.statusText || `HTTP ${response.status}`;
    return new ApiError(message, {
        status: response.status,
        errorCode: `ERR_HTTP_${response.status}`,
    });
}
function toApiError(status: number, body: unknown, fallbackText: string): ApiError {
    if (isRecord(body)) {
        const envelope = body as Envelope & Record<string, unknown>;
        const code = typeof envelope.code === 'number' ? envelope.code : status;
        const effectiveStatus = status >= 400 ? status : code >= 400 ? code : status;
        const message = (typeof envelope.msg === 'string' && envelope.msg) ||
            (typeof envelope.message === 'string' && envelope.message) ||
            fallbackText ||
            `HTTP ${effectiveStatus}`;
        const details = envelope.details !== undefined ? envelope.details : envelope.data;
        return new ApiError(message, {
            status: effectiveStatus,
            errorCode: typeof envelope.errorCode === 'string' && envelope.errorCode
                ? envelope.errorCode
                : `ERR_HTTP_${effectiveStatus}`,
            details,
            requestId: typeof envelope.requestId === 'string' ? envelope.requestId : undefined,
        });
    }
    return new ApiError(fallbackText || `HTTP ${status}`, {
        status,
        errorCode: `ERR_HTTP_${status}`,
    });
}
async function fetchWithControls(url: string, init: RequestInit, options: {
    signal?: AbortSignal;
    timeoutMs?: number;
}): Promise<Response> {
    const { signal, timeoutMs } = options;
    if (!signal && !(timeoutMs && timeoutMs > 0)) {
        return fetch(url, init);
    }
    const controller = new AbortController();
    let timedOut = false;
    const onAbort = () => controller.abort();
    if (signal) {
        if (signal.aborted)
            controller.abort();
        else
            signal.addEventListener('abort', onAbort, { once: true });
    }
    const timer = timeoutMs && timeoutMs > 0
        ? setTimeout(() => {
            timedOut = true;
            controller.abort();
        }, timeoutMs)
        : undefined;
    try {
        return await fetch(url, { ...init, signal: controller.signal });
    }
    catch (error) {
        if (timedOut) {
            throw new ApiError(tr("\u8BF7\u6C42\u8D85\u65F6"), { status: 0, errorCode: 'ERR_TIMEOUT' });
        }
        throw error;
    }
    finally {
        if (timer !== undefined)
            clearTimeout(timer);
        signal?.removeEventListener('abort', onAbort);
    }
}
async function parseApiResponse<T>(response: Response): Promise<T> {
    if (response.status === 204 || response.status === 205) {
        if (!response.ok)
            throw statusTextError(response);
        return undefined as T;
    }
    const text = await response.text();
    if (!text) {
        if (!response.ok)
            throw statusTextError(response);
        return undefined as T;
    }
    let parsed: unknown;
    try {
        parsed = JSON.parse(text);
    }
    catch {
        if (!response.ok)
            throw statusTextError(response);
        return text as T;
    }
    if (!response.ok) {
        throw toApiError(response.status, parsed, response.statusText);
    }
    if (isRecord(parsed) && typeof parsed.code === 'number') {
        if (parsed.code >= 400) {
            throw toApiError(response.status, parsed, response.statusText);
        }
        return (parsed as Envelope).data as T;
    }
    return parsed as T;
}
async function apiFetch<T>(method: string, path: string, body: unknown, options: RequestOptions = {}): Promise<T> {
    const headers: Record<string, string> = {
        Accept: 'application/json',
        ...options.headers,
    };
    const payload = serializeBody(body, headers);
    if (WRITE_METHODS.has(method) && options.idempotencyKey !== '') {
        const key = options.idempotencyKey ?? generateIdempotencyKey();
        if (!hasHeader(headers, 'Idempotency-Key')) {
            headers['Idempotency-Key'] = key;
        }
    }
    const url = `${apiBaseUrl()}${withQuery(path, options.query)}`;
    const response = await fetchWithControls(url, {
        method,
        headers,
        body: payload,
        credentials: 'include',
    }, { signal: options.signal, timeoutMs: options.timeoutMs });
    return parseApiResponse<T>(response);
}
export const api = {
    get<T>(path: string, opts?: RequestOptions): Promise<T> {
        return apiFetch<T>('GET', path, undefined, opts);
    },
    post<T>(path: string, body?: unknown, opts?: RequestOptions): Promise<T> {
        return apiFetch<T>('POST', path, body, opts);
    },
    put<T>(path: string, body?: unknown, opts?: RequestOptions): Promise<T> {
        return apiFetch<T>('PUT', path, body, opts);
    },
    patch<T>(path: string, body?: unknown, opts?: RequestOptions): Promise<T> {
        return apiFetch<T>('PATCH', path, body, opts);
    },
    del<T>(path: string, opts?: RequestOptions): Promise<T> {
        return apiFetch<T>('DELETE', path, opts?.body, opts);
    },
};
export async function request<T>(path: string, init: {
    method?: string;
    body?: unknown;
    signal?: AbortSignal;
    headers?: Record<string, string>;
    raw?: boolean;
} = {}): Promise<T> {
    const headers: Record<string, string> = {
        Accept: 'application/json',
        ...init.headers,
    };
    const method = (init.method ?? 'GET').toUpperCase();
    if (WRITE_METHODS.has(method) && !hasHeader(headers, 'Idempotency-Key')) {
        headers['Idempotency-Key'] = generateIdempotencyKey();
    }
    const payload = serializeBody(init.body, headers);
    const response = await fetch(`${apiBaseUrl()}${path}`, {
        method,
        headers,
        body: payload,
        credentials: 'include',
        signal: init.signal,
    });
    if (init.raw)
        return response as T;
    return parseApiResponse<T>(response);
}
export async function legacyRequest<T>(path: string, init: {
    method?: string;
    body?: unknown;
    signal?: AbortSignal;
} = {}): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    const payload = serializeBody(init.body, headers);
    const response = await fetch(`${apiBaseUrl()}${path}`, {
        method: init.method ?? 'GET',
        headers,
        body: payload,
        credentials: 'include',
        signal: init.signal,
    });
    const text = await response.text();
    let parsed: unknown = undefined;
    if (text) {
        try {
            parsed = JSON.parse(text);
        }
        catch {
            parsed = undefined;
        }
    }
    if (!response.ok) {
        throw toApiError(response.status, parsed, response.statusText);
    }
    if (!isRecord(parsed)) {
        throw new ApiError(tr("\u54CD\u5E94\u683C\u5F0F\u65E0\u6548"), {
            status: response.status,
            errorCode: 'ERR_INVALID_ENVELOPE',
        });
    }
    const envelope = parsed as Envelope;
    if (typeof envelope.code !== 'number' || envelope.code !== 200) {
        const status = typeof envelope.code === 'number' ? envelope.code : response.status;
        const message = typeof envelope.msg === 'string' && envelope.msg
            ? envelope.msg
            : `HTTP ${status}`;
        throw new ApiError(message, {
            status,
            errorCode: typeof envelope.errorCode === 'string' && envelope.errorCode
                ? envelope.errorCode
                : `ERR_HTTP_${status}`,
            details: envelope.details !== undefined ? envelope.details : envelope.data,
            requestId: typeof envelope.requestId === 'string' ? envelope.requestId : undefined,
        });
    }
    return envelope.data as T;
}

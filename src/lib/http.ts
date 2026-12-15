import { message } from './feedback';
import { z, type ZodTypeAny } from 'zod';
import i18next from '../locales/i18n';

export class ApiError extends Error {
    code?: string | number;
    status?: number;
    details?: unknown;
    cause?: unknown;

    constructor(
        text: string,
        options: { code?: string | number; status?: number; details?: unknown; cause?: unknown } = {},
    ) {
        super(text);
        this.name = 'ApiError';
        this.code = options.code;
        this.status = options.status;
        this.details = options.details;
        this.cause = options.cause;
    }
}

export interface RequestConfig {
    url: string;
    method?: string;
    params?: Record<string, unknown>;
    data?: unknown;
    headers?: Record<string, string>;
    timeout?: number;
    signal?: AbortSignal;
    responseType?: 'json' | 'text' | 'blob';
}

function formatZodIssues(error: z.ZodError): string {
    return error.issues
        .map((issue) => `${issue.path.length ? issue.path.join('.') : 'root'}: ${issue.message}`)
        .join('; ');
}

export function parseWithSchema<T extends ZodTypeAny>(
    schema: T,
    value: unknown,
    context = 'response',
): z.infer<T> {
    const result = schema.safeParse(value);
    if (!result.success) {
        const detail = formatZodIssues(result.error);
        throw new ApiError(`数据格式异常（${context}）：${detail}`, {
            code: 'SCHEMA_VALIDATION_FAILED',
            details: result.error.issues,
        });
    }
    return result.data;
}

export function toApiError(error: unknown): ApiError {
    if (error instanceof ApiError) return error;
    return new ApiError(error instanceof Error ? error.message : '操作失败', { cause: error });
}

export function getErrorText(error: unknown, fallback = '操作失败'): string {
    if (error instanceof ApiError) return error.message || fallback;
    if (error instanceof Error) return error.message || fallback;
    return fallback;
}

const TOKEN_KEY = 'token';
const USER_KEY = 'user';
const CLUSTER_KEY = 'clusterName';
const DEFAULT_TIMEOUT = 50000;

function handleUnauthorized() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    message.warning(i18next.t('error.loginExpired'));

    const currentHash = window.location.hash.replace(/^#/, '') || '/dashboard';
    if (currentHash.startsWith('/login') || currentHash.startsWith('/init')) return;
    const returnTo = encodeURIComponent(currentHash);
    window.location.hash = `#/login?returnTo=${returnTo}`;
}

function buildUrl(url: string, params?: Record<string, unknown>): string {
    if (!params) return url;
    const search = new URLSearchParams();
    for (const [key, rawValue] of Object.entries(params)) {
        if (rawValue === undefined || rawValue === null) continue;
        if (Array.isArray(rawValue)) {
            for (const item of rawValue) {
                if (item !== undefined && item !== null) search.append(key, String(item));
            }
        } else if (rawValue instanceof Date) {
            search.append(key, rawValue.toISOString());
        } else {
            search.append(key, String(rawValue));
        }
    }
    const query = search.toString();
    if (!query) return url;
    return `${url}${url.includes('?') ? '&' : '?'}${query}`;
}

function isBodyInit(data: unknown): data is BodyInit {
    return (
        typeof data === 'string' ||
        data instanceof FormData ||
        data instanceof URLSearchParams ||
        data instanceof Blob ||
        data instanceof ArrayBuffer ||
        ArrayBuffer.isView(data)
    );
}

function isFormData(data: unknown): data is FormData {
    return typeof FormData !== 'undefined' && data instanceof FormData;
}

async function parseBody(response: Response, responseType?: RequestConfig['responseType']): Promise<unknown> {
    if (response.status === 204 || response.status === 205) return null;
    if (responseType === 'blob') return response.blob();
    const text = await response.text();
    if (!text) return null;
    if (responseType === 'text') return text;
    const contentType = response.headers.get('content-type') ?? '';
    if (responseType === 'json' || /[/+]json\b/i.test(contentType)) {
        try {
            return JSON.parse(text);
        } catch {
            return text;
        }
    }
    return text;
}

function extractHttpError(data: unknown, status: number): ApiError {
    let text = `请求失败（HTTP ${status}）`;
    let code: string | number = status;
    if (data && typeof data === 'object') {
        const record = data as Record<string, unknown>;
        if (typeof record.msg === 'string' && record.msg.trim()) {
            text = record.msg;
        } else if (typeof record.message === 'string' && record.message.trim()) {
            text = record.message;
        }
        if (typeof record.code === 'string' || typeof record.code === 'number') {
            code = record.code;
        }
    } else if (typeof data === 'string' && data.trim()) {
        text = data.trim().slice(0, 300);
    }
    return new ApiError(text, { code, status, details: data });
}

async function send(config: RequestConfig): Promise<{ data: unknown; status: number }> {
    const method = (config.method || 'GET').toUpperCase();
    const timeout = config.timeout ?? DEFAULT_TIMEOUT;
    const controller = new AbortController();
    let timedOut = false;
    let externallyAborted = false;

    const onExternalAbort = () => {
        externallyAborted = true;
        controller.abort();
    };
    if (config.signal) {
        if (config.signal.aborted) onExternalAbort();
        else config.signal.addEventListener('abort', onExternalAbort, { once: true });
    }
    const timer = timeout > 0
        ? globalThis.setTimeout(() => {
            timedOut = true;
            controller.abort();
        }, timeout)
        : undefined;

    const headers = new Headers(config.headers);
    if (!headers.has('Accept')) {
        headers.set('Accept', config.responseType === 'text' ? 'text/plain, */*' : 'application/json');
    }
    const cluster = localStorage.getItem(CLUSTER_KEY);
    if (cluster && !headers.has('Cluster')) headers.set('Cluster', cluster);

    let body: BodyInit | undefined;
    if (method !== 'GET' && method !== 'HEAD' && config.data !== undefined && config.data !== null) {
        if (isBodyInit(config.data)) {
            body = config.data;
        } else {
            body = JSON.stringify(config.data);
            if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
        }
    }
    if (isFormData(config.data)) {
        headers.delete('Content-Type');
    }

    try {
        const response = await fetch(buildUrl(config.url, config.params), {
            method,
            headers,
            body,
            credentials: 'include',
            signal: controller.signal,
        });
        const data = await parseBody(response, config.responseType);
        if (!response.ok) {
            if (response.status === 401) handleUnauthorized();
            else if (response.status === 504) message.error(i18next.t('error.serverException'));
            throw extractHttpError(data, response.status);
        }
        return { data, status: response.status };
    } catch (error) {
        if (error instanceof ApiError) throw error;
        if (timedOut) {
            throw new ApiError(`请求超时（${timeout}ms）`, { code: 'TIMEOUT', cause: error });
        }
        if (externallyAborted) {
            throw new ApiError('请求已取消', { code: 'ABORTED', cause: error });
        }
        throw new ApiError(error instanceof Error ? error.message || '网络请求失败' : '网络请求失败', {
            code: 'NETWORK_ERROR',
            cause: error,
        });
    } finally {
        if (timer !== undefined) globalThis.clearTimeout(timer);
        config.signal?.removeEventListener('abort', onExternalAbort);
    }
}

export async function rawRequest<T extends ZodTypeAny>(
    config: RequestConfig,
    schema: T,
): Promise<z.infer<T>> {
    try {
        const response = await send(config);
        return parseWithSchema(schema, response.data, `${config.method || 'GET'} ${config.url}`);
    } catch (error) {
        throw toApiError(error);
    }
}

export async function apiRequest<T extends ZodTypeAny>(
    config: RequestConfig,
    dataSchema: T,
): Promise<z.infer<T>> {
    try {
        const response = await send(config);
        const envelopeSchema = z.object({
            code: z.number(),
            msg: z.string().optional(),
            data: dataSchema.nullish(),
        });
        const envelope = parseWithSchema(
            envelopeSchema,
            response.data,
            `${config.method || 'GET'} ${config.url}`,
        );
        if (envelope.code !== 200) {
            throw new ApiError(envelope.msg || `请求失败（code ${envelope.code}）`, {
                code: envelope.code,
                status: response.status,
            });
        }
        if (envelope.data === null || envelope.data === undefined) {
            throw new ApiError('服务端未返回数据', {
                code: envelope.code,
                status: response.status,
            });
        }
        return envelope.data as z.infer<T>;
    } catch (error) {
        throw toApiError(error);
    }
}

export async function apiAction(config: RequestConfig): Promise<void> {
    try {
        const response = await send(config);
        const envelope = parseWithSchema(
            z.object({
                code: z.number(),
                msg: z.string().optional(),
                data: z.unknown().optional(),
            }),
            response.data,
            `${config.method || 'GET'} ${config.url}`,
        );
        if (envelope.code !== 200) {
            throw new ApiError(envelope.msg || `请求失败（code ${envelope.code}）`, {
                code: envelope.code,
                status: response.status,
            });
        }
    } catch (error) {
        throw toApiError(error);
    }
}

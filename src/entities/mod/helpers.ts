import { tr } from "../../shared/i18n/tr.ts";
export interface ModInfo {
    id?: number;
    modId: string;
    name: string;
    auth: string;
    consumerAppid: number;
    creatorAppid: number;
    description: string;
    fileUrl: string;
    img: string;
    lastTime: number;
    version: string;
    modConfig: Record<string, unknown>;
    update: boolean;
}
export type ModStatus = 'installed' | 'update-available' | 'missing';
export interface ModStatusMeta {
    status: ModStatus;
    label: string;
    tone: 'success' | 'warning' | 'unknown';
}
export interface ModSearchItem {
    id: string;
    name: string;
    author: string;
    description: string;
    time: number;
    subscriptions: number;
    img: string;
    fileUrl: string;
    version: string;
    lastTime: number;
    consumerAppid: number;
    creatorAppid: number;
    vote: {
        star: number;
        num: number;
    };
    child?: string[];
}
export interface CatalogEntry {
    modId: string;
    name: string;
    category: string;
    description: string;
    tags: string[];
    version?: string;
    author?: string;
    installed: boolean;
    updateAvailable: boolean;
    source: string;
}
export interface CatalogResult {
    entries: CatalogEntry[];
    warnings: string[];
    generatedAt: string;
}
export interface ModUpdateCandidate {
    modId: string;
    name: string;
    localUpdatedAt: number;
    remoteUpdatedAt: number;
}
export interface ModUpdateCheck {
    clusterName: string;
    checkedAt: string;
    checked: number;
    updates: ModUpdateCandidate[];
}
export interface DiagnosticIssue {
    severity: string;
    code: string;
    modId?: string;
    message: string;
}
export interface DiagnosticReport {
    clusterName: string;
    levelName: string;
    checkedAt: string;
    enabledMods: string[];
    issues: DiagnosticIssue[];
    healthy: boolean;
}
export interface UgcModItem {
    workshopId: string;
    name: string;
    timeUpdated: number;
    timeLast: number;
    img: string;
}

export interface PageResult<T> {
    items: T[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
}
export interface SubscribedModsQuery {
    page: number;
    pageSize: number;
    filter?: string;
    updatable?: boolean;
}
export interface ModSearchQuery {
    q: string;
    page: number;
    pageSize: number;
    sort?: string;
    lang?: string;
}
export interface CatalogQuery {
    q?: string;
    installed?: boolean;
    updateAvailable?: boolean;
    category?: string;
}
export function modStatus(mod: Pick<ModInfo, 'modId' | 'update'> | null | undefined): ModStatus {
    if (!mod || !mod.modId?.trim())
        return 'missing';
    if (mod.update)
        return 'update-available';
    return 'installed';
}
export function modStatusMeta(mod: Pick<ModInfo, 'modId' | 'update'> | null | undefined): ModStatusMeta {
    const status = modStatus(mod);
    if (status === 'update-available') {
        return { status, label: tr("\u6709\u53EF\u7528\u66F4\u65B0"), tone: 'warning' };
    }
    if (status === 'missing') {
        return { status, label: tr("\u8BB0\u5F55\u65E0\u6548"), tone: 'unknown' };
    }
    return { status, label: tr("\u5DF2\u5B89\u88C5"), tone: 'success' };
}
function positiveInt(value: number | undefined, fallback: number): number {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 1)
        return fallback;
    return Math.floor(value);
}
export function buildSubscribedModsQuery(query: SubscribedModsQuery): Record<string, string | number> {
    const result: Record<string, string | number> = {
        page: positiveInt(query.page, 1),
        pageSize: positiveInt(query.pageSize, 20),
    };
    const filter = (query.filter ?? '').trim();
    if (filter)
        result.filter = filter;
    if (query.updatable)
        result.updatable = 'true';
    return result;
}
export function buildModSearchQuery(query: ModSearchQuery): Record<string, string | number> {
    const result: Record<string, string | number> = {
        page: positiveInt(query.page, 1),
        pageSize: positiveInt(query.pageSize, 20),
        sort: (query.sort ?? '').trim() || 'hot',
        lang: (query.lang ?? '').trim() || 'zh',
    };
    const q = (query.q ?? '').trim();
    if (q)
        result.q = q;
    return result;
}
export function buildCatalogQuery(query: CatalogQuery): Record<string, string | boolean> {
    const result: Record<string, string | boolean> = {};
    const q = (query.q ?? '').trim();
    if (q)
        result.q = q;
    const category = (query.category ?? '').trim();
    if (category)
        result.category = category;
    if (typeof query.installed === 'boolean')
        result.installed = query.installed;
    if (typeof query.updateAvailable === 'boolean')
        result.updateAvailable = query.updateAvailable;
    return result;
}
export function normalizeCatalogModId(modId: string): string {
    return modId.trim().replace(/^workshop-/i, '');
}
export function isIdempotencyKeyError(error: unknown): boolean {
    if (typeof error !== 'object' || error === null)
        return false;
    const candidate = error as {
        status?: number;
        errorCode?: string;
        message?: string;
    };
    if (candidate.status !== 400)
        return false;
    return typeof candidate.message === 'string' && candidate.message.includes('Idempotency-Key');
}
function pad2(value: number): string {
    return value < 10 ? `0${value}` : String(value);
}
/** Formats Steam timestamps (unix seconds or millis) and RFC3339 strings. */
export function formatModTime(value: number | string | null | undefined): string {
    if (value === null || value === undefined || value === '')
        return '—';
    let date: Date;
    if (typeof value === 'number') {
        if (!Number.isFinite(value) || value <= 0)
            return '—';
        date = new Date(value < 1e12 ? value * 1000 : value);
    }
    else {
        const trimmed = value.trim();
        if (/^\d+(\.\d+)?$/.test(trimmed)) {
            const numeric = Number(trimmed);
            if (!Number.isFinite(numeric) || numeric <= 0)
                return '—';
            date = new Date(numeric < 1e12 ? numeric * 1000 : numeric);
        }
        else {
            date = new Date(trimmed);
        }
    }
    if (Number.isNaN(date.getTime()))
        return '—';
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
}

import { tr } from "../../shared/i18n/tr.ts";
export interface PlayerLogFilter {
    name?: string;
    kuId?: string;
    steamId?: string;
    role?: string;
    action?: string;
    ip?: string;
}
export interface PlayerLogItem {
    id: number;
    name: string;
    role: string;
    kuId: string;
    steamId: string;
    time: string;
    action: string;
    actionDesc: string;
    ip: string;
    clusterName: string;
    createdAt: string;
    updatedAt: string;
}
export interface PlayerLogListResult {
    items: PlayerLogItem[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
}
export interface PageInfo {
    page: number;
    pageSize: number;
    totalPages: number;
}
export const EMPTY_LOG_FILTER: PlayerLogFilter = {
    name: '',
    kuId: '',
    steamId: '',
    role: '',
    action: '',
    ip: '',
};
const FILTER_KEYS: readonly (keyof PlayerLogFilter)[] = [
    'name',
    'kuId',
    'steamId',
    'role',
    'action',
    'ip',
];
function normalizePositiveInt(value: number | undefined, fallback: number): number {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 1)
        return fallback;
    return Math.floor(value);
}
/** Builds GET /api/v2/player-logs query params, trimming and omitting blanks. */
export function buildPlayerLogQuery(filter: PlayerLogFilter | null | undefined, page: number, pageSize: number): Record<string, string | number> {
    const query: Record<string, string | number> = {
        page: normalizePositiveInt(page, 1),
        pageSize: normalizePositiveInt(pageSize, 20),
    };
    if (!filter)
        return query;
    for (const key of FILTER_KEYS) {
        const raw = filter[key];
        if (typeof raw !== 'string')
            continue;
        const trimmed = raw.trim();
        if (trimmed)
            query[key] = trimmed;
    }
    return query;
}
export function totalPages(total: number, pageSize: number): number {
    if (!Number.isFinite(total) || total <= 0)
        return 0;
    const size = Math.floor(pageSize);
    if (!Number.isFinite(size) || size <= 0)
        return 0;
    return Math.ceil(total / size);
}
export function clampPage(page: number, total: number, pageSize: number): number {
    const pages = totalPages(total, pageSize);
    const current = normalizePositiveInt(page, 1);
    if (pages === 0)
        return 1;
    return Math.min(current, pages);
}
export interface DeleteLogsPayload {
    ids?: number[];
    all?: boolean;
}
export type DeleteValidation = {
    ok: true;
    payload: DeleteLogsPayload;
} | {
    ok: false;
    message: string;
};
/** Validates the DELETE /player-logs body: ids or all, never both. */
export function buildDeleteLogsPayload(ids: readonly number[], all: boolean): DeleteValidation {
    const clean = Array.from(new Set(ids.filter((id) => Number.isInteger(id) && id > 0)));
    if (all && clean.length > 0) {
        return { ok: false, message: tr("ids \u4E0E all \u4E0D\u80FD\u540C\u65F6\u6307\u5B9A") };
    }
    if (all)
        return { ok: true, payload: { all: true } };
    if (clean.length === 0) {
        return { ok: false, message: tr("\u8BF7\u5148\u9009\u62E9\u8981\u5220\u9664\u7684\u65E5\u5FD7") };
    }
    return { ok: true, payload: { ids: clean } };
}
export interface StatQuery {
    startDate?: string;
    endDate?: string;
    N?: number;
    unit?: string;
}
export function buildStatQuery(query: StatQuery): Record<string, string | number> {
    const result: Record<string, string | number> = {};
    if (query.startDate?.trim())
        result.startDate = query.startDate.trim();
    if (query.endDate?.trim())
        result.endDate = query.endDate.trim();
    if (typeof query.N === 'number' && Number.isFinite(query.N) && query.N > 0) {
        result.N = Math.floor(query.N);
    }
    if (query.unit?.trim())
        result.unit = query.unit.trim().toUpperCase();
    return result;
}
export interface ActiveUserAxis {
    x: number[];
    y1: number[];
    y2: number[];
}
export interface TopStatItem {
    id: number;
    count: number;
    name: string;
    kuId: string;
    steamId: string;
    role: string;
    actionDesc: string;
    createdAt: string;
}
export interface RoleRateItem {
    role: string;
    count: number;
}
export interface RegenerateItem {
    id: number;
    clusterName: string;
    createdAt: string;
    updatedAt: string;
}
export interface StatisticsBundle {
    activeUsers: ActiveUserAxis;
    topDeaths: TopStatItem[];
    topLogins: TopStatItem[];
    topActive: TopStatItem[];
    roleRates: RoleRateItem[];
    regenerates: RegenerateItem[];
}
function pad2(value: number): string {
    return value < 10 ? `0${value}` : String(value);
}
export function formatLogTime(value: string | number | null | undefined): string {
    if (value === null || value === undefined || value === '')
        return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime()))
        return '—';
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
}
export function formatAxisBucket(stamp: number, unit?: string): string {
    if (!Number.isFinite(stamp))
        return '—';
    const ms = stamp < 1e12 ? stamp * 1000 : stamp;
    const date = new Date(ms);
    if (Number.isNaN(date.getTime()))
        return '—';
    if ((unit ?? '').toUpperCase() === 'MONTH') {
        return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
    }
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}
export function actionDisplayText(action: string, actionDesc: string): string {
    const desc = actionDesc?.trim();
    if (desc)
        return desc;
    const cleaned = action?.trim().replace(/^\[|\]$/g, '');
    return cleaned || '—';
}

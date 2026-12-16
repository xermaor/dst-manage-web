import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { isRecord } from '../../shared/lib/guards.ts';
export type ConfigField = 'serverIni' | 'levelDataOverride' | 'modOverrides';
export const CONFIG_FIELDS: readonly ConfigField[] = [
    'serverIni',
    'levelDataOverride',
    'modOverrides',
];
export interface ConfigDraft {
    serverIni: string;
    levelDataOverride: string;
    modOverrides: string;
}
export const CONFIG_FIELD_LABELS: Record<ConfigField, string> = {
    serverIni: 'server.ini',
    levelDataOverride: 'leveldataoverride.lua',
    modOverrides: 'modoverrides.lua',
};
export function configFieldLabel(field: string): string {
    return CONFIG_FIELD_LABELS[field as ConfigField] ?? field;
}
/** Strips weak markers, quotes and whitespace from an ETag value. */
export function normalizeEtag(etag: string | null | undefined): string {
    if (typeof etag !== 'string')
        return '';
    let value = etag.trim();
    if (value.toLowerCase().startsWith('w/'))
        value = value.slice(2).trim();
    value = value.replace(/^"+|"+$/g, '').trim();
    return value;
}
/**
 * Returns true when the incoming ETag represents a different server version.
 * An empty incoming ETag never counts as a change.
 */
export function hasEtagChanged(previous: string | null | undefined, next: string | null | undefined): boolean {
    const nextNormalized = normalizeEtag(next);
    if (!nextNormalized)
        return false;
    const previousNormalized = normalizeEtag(previous);
    if (!previousNormalized)
        return true;
    return previousNormalized !== nextNormalized;
}
/** Builds a partial update containing only fields that changed. */
export function diffConfigFields(base: Partial<ConfigDraft> | null | undefined, draft: Partial<ConfigDraft> | null | undefined): Partial<ConfigDraft> {
    const source = base ?? {};
    const next = draft ?? {};
    const update: Partial<ConfigDraft> = {};
    for (const field of CONFIG_FIELDS) {
        const before = source[field] ?? '';
        const after = next[field] ?? '';
        if (before !== after)
            update[field] = after;
    }
    return update;
}
export function hasConfigChanges(base: Partial<ConfigDraft> | null | undefined, draft: Partial<ConfigDraft> | null | undefined): boolean {
    return Object.keys(diffConfigFields(base, draft)).length > 0;
}
export function changedConfigFields(base: Partial<ConfigDraft> | null | undefined, draft: Partial<ConfigDraft> | null | undefined): ConfigField[] {
    return CONFIG_FIELDS.filter((field) => {
        const before = base?.[field] ?? '';
        const after = draft?.[field] ?? '';
        return before !== after;
    });
}
/** Server accepts either the world name or its UUID as delete confirmation. */
export function isValidConfirmName(input: string, worldName: string | null | undefined, worldUuid?: string | null): boolean {
    const typed = typeof input === 'string' ? input.trim() : '';
    if (!typed)
        return false;
    const name = typeof worldName === 'string' ? worldName.trim() : '';
    const uuid = typeof worldUuid === 'string' ? worldUuid.trim() : '';
    return (name.length > 0 && typed === name) || (uuid.length > 0 && typed === uuid);
}
function normalizeCap(cap: number, fallback = 2000): number {
    if (!Number.isFinite(cap))
        return fallback;
    return Math.max(0, Math.floor(cap));
}
/** Appends new lines and keeps only the most recent `cap` entries. */
export function appendCappedLines(existing: readonly string[], incoming: readonly string[], cap = 2000): string[] {
    const limit = normalizeCap(cap);
    if (limit === 0)
        return [];
    const combined = [...existing, ...incoming];
    if (combined.length <= limit)
        return combined;
    return combined.slice(combined.length - limit);
}
export function appendLogLine(existing: readonly string[], line: string, cap = 2000): string[] {
    return appendCappedLines(existing, [line], cap);
}
/** Mutable ring buffer used by non-React consumers and tests. */
export class LogRingBuffer {
    private readonly cap: number;
    private buffer: string[] = [];
    constructor(cap = 2000) {
        this.cap = normalizeCap(cap);
    }
    append(line: string): void {
        if (this.cap === 0)
            return;
        this.buffer.push(line);
        if (this.buffer.length > this.cap) {
            this.buffer.splice(0, this.buffer.length - this.cap);
        }
    }
    appendMany(lines: readonly string[]): void {
        if (this.cap === 0)
            return;
        for (const line of lines)
            this.append(line);
    }
    clear(): void {
        this.buffer = [];
    }
    toArray(): string[] {
        return [...this.buffer];
    }
    get size(): number {
        return this.buffer.length;
    }
}
export interface LogStreamSnapshot {
    lines: string[];
    path: string;
    totalBytes: number;
    updatedAt: string | null;
}
/** Parses a `snapshot` SSE payload carrying a log tail baseline. */
export function parseLogSnapshotData(raw: unknown): LogStreamSnapshot | null {
    let value: unknown = raw;
    if (typeof raw === 'string') {
        const trimmed = raw.trim();
        if (!trimmed)
            return null;
        try {
            value = JSON.parse(trimmed);
        }
        catch {
            return null;
        }
    }
    if (!isRecord(value) || !Array.isArray(value.lines))
        return null;
    const lines = value.lines.filter((item): item is string => typeof item === 'string');
    const path = typeof value.path === 'string' ? value.path : '';
    const totalBytes = typeof value.totalBytes === 'number' && Number.isFinite(value.totalBytes) && value.totalBytes > 0
        ? value.totalBytes
        : 0;
    const updatedAt = typeof value.updatedAt === 'string' ? value.updatedAt : null;
    return { lines, path, totalBytes, updatedAt };
}
/** Parses a `log` SSE payload (`data: {"line":"..."}`). */
export function parseLogEventData(raw: unknown): string | null {
    let value: unknown = raw;
    if (typeof raw === 'string') {
        const trimmed = raw.trim();
        if (!trimmed)
            return null;
        try {
            value = JSON.parse(trimmed);
        }
        catch {
            return null;
        }
    }
    if (isRecord(value) && typeof value.line === 'string')
        return value.line;
    return null;
}
/** Parses a server-sent `error` event payload (`{"message":"..."}`). */
export function parseStreamErrorMessage(raw: unknown): string | null {
    let value: unknown = raw;
    if (typeof raw === 'string') {
        const trimmed = raw.trim();
        if (!trimmed)
            return null;
        try {
            value = JSON.parse(trimmed);
        }
        catch {
            return trimmed;
        }
    }
    if (isRecord(value) && typeof value.message === 'string')
        return value.message;
    return null;
}
export function filterLogLines(lines: readonly string[], keyword: string): string[] {
    const needle = keyword.trim().toLowerCase();
    if (!needle)
        return [...lines];
    return lines.filter((line) => line.toLowerCase().includes(needle));
}
export function formatBytes(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes <= 0)
        return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let value = bytes;
    let unitIndex = 0;
    while (value >= 1024 && unitIndex < units.length - 1) {
        value /= 1024;
        unitIndex += 1;
    }
    const precision = unitIndex === 0 || value >= 100 ? 0 : value >= 10 ? 1 : 2;
    return `${value.toFixed(precision)} ${units[unitIndex]}`;
}
function pad2(value: number): string {
    return value < 10 ? `0${value}` : String(value);
}
function toDate(value: string | number | Date | null | undefined): Date | null {
    if (value === null || value === undefined || value === '')
        return null;
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}
export function formatDateTime(value: string | number | Date | null | undefined): string {
    const date = toDate(value);
    if (!date)
        return '—';
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
}
const MINUTE_MS = 60000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
export function formatRelativeTime(value: string | number | Date | null | undefined, now: number | Date = Date.now()): string {
    const date = toDate(value);
    if (!date)
        return '—';
    const nowMs = now instanceof Date ? now.getTime() : now;
    if (!Number.isFinite(nowMs))
        return formatDateTime(date);
    const diff = nowMs - date.getTime();
    if (diff < MINUTE_MS)
        return tr("\u521A\u521A");
    if (diff < HOUR_MS)
        return trTpl("{0} \u5206\u949F\u524D", Math.floor(diff / MINUTE_MS));
    if (diff < DAY_MS)
        return trTpl("{0} \u5C0F\u65F6\u524D", Math.floor(diff / HOUR_MS));
    if (diff < 7 * DAY_MS)
        return trTpl("{0} \u5929\u524D", Math.floor(diff / DAY_MS));
    return formatDateTime(date);
}
export type WorldType = 'master' | 'caves' | 'custom';
export function worldTypeOf(world: {
    isMaster?: boolean;
    name?: string;
    uuid?: string;
}): WorldType {
    const name = (world.name ?? '').toLowerCase();
    const uuid = (world.uuid ?? '').toLowerCase();
    if (world.isMaster || name === 'master' || (!name && uuid === 'master'))
        return 'master';
    if (name.includes('cave') || uuid.includes('cave'))
        return 'caves';
    return 'custom';
}
export type WorldStatusTone = 'running' | 'pending' | 'stopped' | 'error' | 'unknown';
export function worldStatusTone(world: {
    running?: boolean;
    status?: string;
}): WorldStatusTone {
    const status = (world.status ?? '').toLowerCase();
    if (status === 'error' || status === 'failed' || status === 'crashed')
        return 'error';
    if (status === 'pending' || status === 'starting' || status === 'stopping')
        return 'pending';
    if (world.running || status === 'running' || status === 'online' || status === 'active') {
        return 'running';
    }
    if (status === 'stopped' || status === 'exited' || status === 'offline' || status === '') {
        return 'stopped';
    }
    return world.running ? 'running' : 'stopped';
}
export interface ConsoleHistoryEntry {
    command: string;
    at: number;
    success?: boolean;
    message?: string;
}
export function appendConsoleHistory(history: readonly ConsoleHistoryEntry[], entry: ConsoleHistoryEntry, cap = 50): ConsoleHistoryEntry[] {
    const limit = normalizeCap(cap, 50);
    if (limit === 0)
        return [];
    const next = [entry, ...history];
    return next.length > limit ? next.slice(0, limit) : next;
}
export function consoleHistoryStorageKey(uuid: string): string {
    return `dst.world-console.history.${uuid}`;
}
export function parseConsoleHistory(raw: string | null | undefined): ConsoleHistoryEntry[] {
    if (!raw)
        return [];
    try {
        const parsed: unknown = JSON.parse(raw);
        if (!Array.isArray(parsed))
            return [];
        const entries: ConsoleHistoryEntry[] = [];
        for (const item of parsed) {
            if (!isRecord(item))
                continue;
            if (typeof item.command !== 'string' || !item.command.trim())
                continue;
            entries.push({
                command: item.command,
                at: typeof item.at === 'number' && Number.isFinite(item.at) ? item.at : Date.now(),
                success: typeof item.success === 'boolean' ? item.success : undefined,
                message: typeof item.message === 'string' ? item.message : undefined,
            });
        }
        return entries.slice(0, 50);
    }
    catch {
        return [];
    }
}

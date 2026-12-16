export interface BackupListFilter {
    page: number;
    pageSize: number;
    q?: string;
}

export interface BackupItem {
    fileName: string;
    fileSize: number;
    createTime: string;
    time: number;
}

export interface BackupListResult {
    items: BackupItem[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
}

export interface BackupSnapshotSetting {
    id?: number;
    name: string;
    enable: number;
    interval: number;
    maxSnapshots: number;
    isCSave: number;
}

export interface SaveHealthLevel {
    uuid: string;
    name: string;
    dirExists: boolean;
    serverIni: boolean;
    modoverrides: boolean;
    leveldataoverride: boolean;
    sessionDir: boolean;
}

export interface SaveHealthReport {
    status: string;
    healthy: boolean;
    clusterName: string;
    clusterDir: string;
    checkedAt: string;
    hasClusterIni: boolean;
    hasToken: boolean;
    hasLevelJSON: boolean;
    hasModSetup: boolean;
    levels: SaveHealthLevel[];
    issues: string[];
    warnings: string[];
}

export function formatFileSize(bytes: number | null | undefined): string {
    if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes <= 0) {
        return '0 B';
    }
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let value = bytes;
    let index = 0;
    while (value >= 1024 && index < units.length - 1) {
        value /= 1024;
        index += 1;
    }
    const precision = index === 0 || value >= 100 ? 0 : value >= 10 ? 1 : 2;
    return `${value.toFixed(precision)} ${units[index]}`;
}

function pad2(value: number): string {
    return value < 10 ? `0${value}` : String(value);
}

/** Normalizes backend timestamps (RFC3339 strings, unix seconds, or millis). */
export function parseBackupDate(value: string | number | null | undefined): Date | null {
    if (value === null || value === undefined || value === '') return null;
    if (typeof value === 'number') {
        if (!Number.isFinite(value) || value <= 0) return null;
        const ms = value < 1e12 ? value * 1000 : value;
        const date = new Date(ms);
        return Number.isNaN(date.getTime()) ? null : date;
    }
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (/^\d+(\.\d+)?$/.test(trimmed)) {
        const numeric = Number(trimmed);
        if (!Number.isFinite(numeric) || numeric <= 0) return null;
        const ms = numeric < 1e12 ? numeric * 1000 : numeric;
        const date = new Date(ms);
        return Number.isNaN(date.getTime()) ? null : date;
    }
    const date = new Date(trimmed);
    return Number.isNaN(date.getTime()) ? null : date;
}

export function formatBackupTime(value: string | number | null | undefined): string {
    const date = parseBackupDate(value);
    if (!date) return '—';
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
}

/** High-risk restore requires typing the exact backup file name. */
export function isRestoreConfirmValid(input: string, fileName: string | null | undefined): boolean {
    const typed = typeof input === 'string' ? input.trim() : '';
    const expected = typeof fileName === 'string' ? fileName.trim() : '';
    return expected.length > 0 && typed === expected;
}

export function isBackupZipName(name: string): boolean {
    const trimmed = name.trim();
    return trimmed.length > 0 && trimmed.toLowerCase().endsWith('.zip') && !/[\\/]/.test(trimmed);
}

export function buildBackupListQuery(filter: BackupListFilter): Record<string, string | number> {
    const query: Record<string, string | number> = {
        page: Math.max(1, Math.floor(filter.page) || 1),
        pageSize: Math.max(1, Math.floor(filter.pageSize) || 20),
    };
    const q = (filter.q ?? '').trim();
    if (q) query.q = q;
    return query;
}

export function backupDownloadPath(fileName: string): string {
    return `/api/v2/backups/download?fileName=${encodeURIComponent(fileName)}`;
}

export interface ErrorLike {
    status?: number;
    errorCode?: string;
    message?: string;
}

export function isGameRunningError(error: unknown): boolean {
    if (typeof error !== 'object' || error === null) return false;
    const candidate = error as ErrorLike;
    return candidate.errorCode === 'ERR_GAME_RUNNING';
}

export function isConfirmRequiredError(error: unknown): boolean {
    if (typeof error !== 'object' || error === null) return false;
    return (error as ErrorLike).errorCode === 'ERR_CONFIRM_REQUIRED';
}

export function totalPages(total: number, pageSize: number): number {
    if (!Number.isFinite(total) || total <= 0) return 0;
    const size = Math.floor(pageSize);
    if (!Number.isFinite(size) || size <= 0) return 0;
    return Math.ceil(total / size);
}

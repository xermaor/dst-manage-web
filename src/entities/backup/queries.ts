import { api, generateIdempotencyKey, request } from '../../shared/api/http';
import { isRecord } from '../../shared/lib/guards';
import {
    buildBackupListQuery,
    type BackupItem,
    type BackupListFilter,
    type BackupListResult,
    type BackupSnapshotSetting,
    type SaveHealthLevel,
    type SaveHealthReport,
} from './helpers';

export const backupKeys = {
    all: ['v2', 'backups'] as const,
    list: (filter: BackupListFilter) => [...backupKeys.all, 'list', filter] as const,
    snapshots: (page: number, pageSize: number) => [...backupKeys.all, 'snapshots', page, pageSize] as const,
    saveHealth: () => [...backupKeys.all, 'save-health'] as const,
    snapshotSetting: () => [...backupKeys.all, 'snapshot-setting'] as const,
};

const BASE = '/api/v2/backups';

function str(value: unknown, fallback = ''): string {
    return typeof value === 'string' ? value : fallback;
}

function num(value: unknown, fallback = 0): number {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && value.trim() !== '') {
        const parsed = Number(value);
        if (Number.isFinite(parsed)) return parsed;
    }
    return fallback;
}

function bool(value: unknown, fallback = false): boolean {
    return typeof value === 'boolean' ? value : fallback;
}

function parseBackupItem(value: unknown): BackupItem {
    const record = isRecord(value) ? value : {};
    return {
        fileName: str(record.fileName),
        fileSize: num(record.fileSize),
        createTime: str(record.createTime),
        time: num(record.time),
    };
}

export async function fetchBackups(
    filter: BackupListFilter,
    signal?: AbortSignal,
): Promise<BackupListResult> {
    const raw = await api.get<unknown>(BASE, {
        query: buildBackupListQuery(filter),
        signal,
    });
    const record = isRecord(raw) ? raw : {};
    const items = Array.isArray(record.items) ? record.items.map(parseBackupItem) : [];
    const page = num(record.page, 1) || 1;
    const pageSize = num(record.pageSize, items.length) || items.length || 20;
    const total = num(record.total, items.length);
    const totalPages = num(record.totalPages, pageSize > 0 ? Math.ceil(total / pageSize) : 0);
    return { items, total, page, pageSize, totalPages };
}

export async function fetchSnapshotBackups(
    page: number,
    pageSize: number,
    signal?: AbortSignal,
): Promise<BackupListResult> {
    const raw = await api.get<unknown>(`${BASE}/snapshots`, {
        query: { page, pageSize },
        signal,
    });
    const record = isRecord(raw) ? raw : {};
    const items = Array.isArray(record.items) ? record.items.map(parseBackupItem) : [];
    const currentPage = num(record.page, 1) || 1;
    const size = num(record.pageSize, items.length) || items.length || pageSize;
    const total = num(record.total, items.length);
    const totalPages = num(record.totalPages, size > 0 ? Math.ceil(total / size) : 0);
    return { items, total, page: currentPage, pageSize: size, totalPages };
}

export async function createBackup(backupName?: string): Promise<{ backupName: string }> {
    const body = backupName?.trim() ? { backupName: backupName.trim() } : {};
    const raw = await api.post<unknown>(BASE, body);
    const record = isRecord(raw) ? raw : {};
    return { backupName: str(record.backupName, backupName ?? '') };
}

export async function uploadBackup(file: File): Promise<{ fileName: string; uploaded: boolean }> {
    const form = new FormData();
    form.append('file', file, file.name);
    const raw = await request<unknown>(`${BASE}/upload`, {
        method: 'POST',
        body: form,
        headers: { 'Idempotency-Key': generateIdempotencyKey() },
    });
    const record = isRecord(raw) ? raw : {};
    return { fileName: str(record.fileName, file.name), uploaded: bool(record.uploaded, true) };
}

export async function deleteBackups(fileNames: string[]): Promise<void> {
    await api.del<unknown>(BASE, { body: { fileNames } });
}

export async function renameBackup(fileName: string, newName: string): Promise<{ fileName: string }> {
    const raw = await api.put<unknown>(`${BASE}/rename`, { fileName, newName });
    const record = isRecord(raw) ? raw : {};
    return { fileName: str(record.fileName, newName) };
}

export async function restoreBackup(backupName: string): Promise<{ restored: string }> {
    const raw = await api.post<unknown>(`${BASE}/restore`, { backupName, confirm: true });
    const record = isRecord(raw) ? raw : {};
    return { restored: str(record.restored, backupName) };
}

function toBoolFlag(value: unknown): boolean {
    return value === true || value === 1;
}

export async function fetchSnapshotSetting(signal?: AbortSignal): Promise<BackupSnapshotSetting> {
    const raw = await api.get<unknown>(`${BASE}/snapshot/setting`, { signal });
    const record = isRecord(raw) ? raw : {};
    return {
        id: typeof record.id === 'number' ? record.id : undefined,
        name: str(record.name),
        enable: num(record.enable),
        interval: num(record.interval),
        maxSnapshots: num(record.maxSnapshots),
        isCSave: num(record.isCSave),
    };
}

export async function saveSnapshotSetting(setting: BackupSnapshotSetting): Promise<BackupSnapshotSetting> {
    const raw = await api.put<unknown>(`${BASE}/snapshot/setting`, {
        name: setting.name,
        enable: setting.enable,
        interval: setting.interval,
        maxSnapshots: setting.maxSnapshots,
        isCSave: setting.isCSave,
    });
    const record = isRecord(raw) ? raw : {};
    return {
        id: typeof record.id === 'number' ? record.id : undefined,
        name: str(record.name, setting.name),
        enable: num(record.enable, setting.enable),
        interval: num(record.interval, setting.interval),
        maxSnapshots: num(record.maxSnapshots, setting.maxSnapshots),
        isCSave: num(record.isCSave, setting.isCSave),
    };
}

function parseLevel(value: unknown): SaveHealthLevel {
    const record = isRecord(value) ? value : {};
    return {
        uuid: str(record.uuid),
        name: str(record.name),
        dirExists: bool(record.dirExists),
        serverIni: bool(record.serverIni),
        modoverrides: bool(record.modoverrides),
        leveldataoverride: bool(record.leveldataoverride),
        sessionDir: bool(record.sessionDir),
    };
}

export async function fetchSaveHealth(signal?: AbortSignal): Promise<SaveHealthReport> {
    const raw = await api.get<unknown>('/api/v2/save-health', { signal });
    const record = isRecord(raw) ? raw : {};
    const healthy = bool(record.healthy);
    return {
        status: str(record.status, healthy ? 'healthy' : 'unhealthy'),
        healthy,
        clusterName: str(record.clusterName),
        clusterDir: str(record.clusterDir),
        checkedAt: str(record.checkedAt),
        hasClusterIni: toBoolFlag(record.hasClusterIni) || record.hasClusterIni === true,
        hasToken: toBoolFlag(record.hasToken) || record.hasToken === true,
        hasLevelJSON: toBoolFlag(record.hasLevelJSON) || record.hasLevelJSON === true,
        hasModSetup: toBoolFlag(record.hasModSetup) || record.hasModSetup === true,
        levels: Array.isArray(record.levels) ? record.levels.map(parseLevel) : [],
        issues: Array.isArray(record.issues)
            ? record.issues.filter((item): item is string => typeof item === 'string')
            : [],
        warnings: Array.isArray(record.warnings)
            ? record.warnings.filter((item): item is string => typeof item === 'string')
            : [],
    };
}

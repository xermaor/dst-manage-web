import { api } from '../../shared/api/http';
import { isRecord } from '../../shared/lib/guards';
import {
    buildCatalogQuery,
    buildModSearchQuery,
    buildSubscribedModsQuery,
    type CatalogQuery,
    type CatalogResult,
    type DiagnosticReport,
    type ModInfo,
    type UgcModItem,
    type ModSearchItem,
    type ModUpdateCheck,
    type PageResult,
    type SubscribedModsQuery,
} from './helpers';

export const modKeys = {
    all: ['v2', 'mods'] as const,
    list: (query: SubscribedModsQuery) => [...modKeys.all, 'list', query] as const,
    detail: (modId: string) => [...modKeys.all, 'detail', modId] as const,
    search: (q: string, page: number, pageSize: number) =>
        [...modKeys.all, 'search', q, page, pageSize] as const,
    catalog: (query: CatalogQuery) => [...modKeys.all, 'catalog', query] as const,
    updates: () => [...modKeys.all, 'updates'] as const,
    diagnostics: (levelName: string) => [...modKeys.all, 'diagnostics', levelName] as const,
    ugc: (levelName: string) => [...modKeys.all, 'ugc', levelName] as const,
};

const BASE = '/api/v2/mods';

function str(value: unknown, fallback = ''): string {
    return typeof value === 'string' ? value : fallback;
}

function num(value: unknown, fallback = 0): number {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function bool(value: unknown, fallback = false): boolean {
    return typeof value === 'boolean' ? value : fallback;
}

function stringArray(value: unknown): string[] {
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is string => typeof item === 'string');
}

function parsePage<T>(raw: unknown, parseItem: (item: Record<string, unknown>) => T): PageResult<T> {
    const record = isRecord(raw) ? raw : {};
    const items = Array.isArray(record.items)
        ? record.items.filter(isRecord).map(parseItem)
        : [];
    const page = num(record.page, 1) || 1;
    const pageSize = num(record.pageSize, items.length) || items.length || 20;
    const total = num(record.total, items.length);
    const totalPages = num(record.totalPages, pageSize > 0 ? Math.ceil(total / pageSize) : 0);
    return { items, total, page, pageSize, totalPages };
}

export function parseModInfo(value: unknown): ModInfo {
    const record = isRecord(value) ? value : {};
    return {
        id: typeof record.id === 'number' ? record.id : undefined,
        modId: str(record.modId),
        name: str(record.name),
        auth: str(record.auth),
        consumerAppid: num(record.consumerAppid),
        creatorAppid: num(record.creatorAppid),
        description: str(record.description),
        fileUrl: str(record.fileUrl),
        img: str(record.img),
        lastTime: num(record.lastTime),
        version: str(record.version),
        modConfig: isRecord(record.modConfig) ? record.modConfig : {},
        update: bool(record.update),
    };
}

function parseSearchItem(value: unknown): ModSearchItem {
    const record = isRecord(value) ? value : {};
    const vote = isRecord(record.vote) ? record.vote : {};
    return {
        id: str(record.id),
        name: str(record.name),
        author: str(record.author),
        description: str(record.description),
        time: num(record.time),
        subscriptions: num(record.subscriptions),
        img: str(record.img),
        fileUrl: str(record.fileUrl),
        version: str(record.version),
        lastTime: num(record.lastTime),
        consumerAppid: num(record.consumerAppid),
        creatorAppid: num(record.creatorAppid),
        vote: { star: num(vote.star), num: num(vote.num) },
        child: Array.isArray(record.child) ? stringArray(record.child) : undefined,
    };
}

export async function fetchSubscribedMods(
    query: SubscribedModsQuery,
    signal?: AbortSignal,
): Promise<PageResult<ModInfo>> {
    const raw = await api.get<unknown>(BASE, {
        query: buildSubscribedModsQuery(query),
        signal,
    });
    return parsePage(raw, parseModInfo);
}

export async function fetchModDetail(modId: string, signal?: AbortSignal): Promise<ModInfo> {
    const raw = await api.get<unknown>(`${BASE}/${encodeURIComponent(modId)}`, { signal });
    return parseModInfo(raw);
}

export async function searchWorkshopMods(
    query: { q: string; page: number; pageSize: number },
    signal?: AbortSignal,
): Promise<PageResult<ModSearchItem>> {
    const raw = await api.get<unknown>(`${BASE}/search`, {
        query: buildModSearchQuery(query),
        signal,
    });
    return parsePage(raw, parseSearchItem);
}

export async function fetchModCatalog(
    query: CatalogQuery,
    signal?: AbortSignal,
): Promise<CatalogResult> {
    const raw = await api.get<unknown>(`${BASE}/catalog`, {
        query: buildCatalogQuery(query),
        signal,
    });
    const record = isRecord(raw) ? raw : {};
    const entries = Array.isArray(record.entries)
        ? record.entries.filter(isRecord).map((entry) => ({
            modId: str(entry.modId),
            name: str(entry.name),
            category: str(entry.category),
            description: str(entry.description),
            tags: stringArray(entry.tags),
            version: str(entry.version) || undefined,
            author: str(entry.author) || undefined,
            installed: bool(entry.installed),
            updateAvailable: bool(entry.updateAvailable),
            source: str(entry.source),
        }))
        : [];
    return {
        entries,
        warnings: stringArray(record.warnings),
        generatedAt: str(record.generatedAt),
    };
}

export async function installCatalogMod(modId: string): Promise<{ modId: string; name: string; installed: boolean }> {
    const raw = await api.post<unknown>(`${BASE}/catalog/${encodeURIComponent(modId)}/install`);
    const record = isRecord(raw) ? raw : {};
    return {
        modId: str(record.modId, modId),
        name: str(record.name),
        installed: bool(record.installed, true),
    };
}

export async function installWorkshopMod(modId: string): Promise<ModInfo> {
    const raw = await api.post<unknown>(`${BASE}/${encodeURIComponent(modId)}/install`);
    return parseModInfo(raw);
}

export async function updateMod(modId: string): Promise<ModInfo> {
    const raw = await api.put<unknown>(`${BASE}/${encodeURIComponent(modId)}`);
    return parseModInfo(raw);
}

export async function removeMod(modId: string): Promise<void> {
    await api.del<unknown>(`${BASE}/${encodeURIComponent(modId)}`);
}

export async function updateAllModInfos(): Promise<void> {
    await api.put<unknown>(`${BASE}/modinfo`);
}

export async function addModInfoFile(workshopId: string, modinfo: string): Promise<void> {
    await api.post<unknown>(`${BASE}/modinfo/file`, { workshopId, modinfo });
}

export async function fetchUgcMods(levelName: string, signal?: AbortSignal): Promise<UgcModItem[]> {
    const raw = await api.get<unknown>(`${BASE}/ugc/acf`, {
        query: { levelName },
        signal,
    });
    const record = isRecord(raw) ? raw : {};
    const items = Array.isArray(record.items) ? record.items : [];
    return items.filter(isRecord).map((item) => ({
        workshopId: str(item.workshopId),
        name: str(item.name),
        timeUpdated: num(item.timeupdated),
        timeLast: num(item.timelast),
        img: str(item.img),
    }));
}

export async function deleteUgcMod(levelName: string, workshopId: string): Promise<void> {
    await api.del<unknown>(`${BASE}/ugc`, {
        query: { levelName, workshopId },
    });
}

export async function deleteAllWorkshopMods(): Promise<void> {
    await api.del<unknown>(`${BASE}/setup/workshop`);
}

export interface SaveModInfoInput {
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

export async function saveModInfo(input: SaveModInfoInput): Promise<ModInfo> {
    const raw = await api.post<unknown>(`${BASE}/modinfo`, input);
    return parseModInfo(raw);
}

export async function repairModDownload(): Promise<void> {
    await api.post<unknown>(`${BASE}/repair-download`);
}

export async function fetchModUpdates(signal?: AbortSignal): Promise<ModUpdateCheck> {
    const raw = await api.get<unknown>(`${BASE}/updates`, { signal });
    const record = isRecord(raw) ? raw : {};
    const updates = Array.isArray(record.updates)
        ? record.updates.filter(isRecord).map((item) => ({
            modId: str(item.modId),
            name: str(item.name),
            localUpdatedAt: num(item.localUpdatedAt),
            remoteUpdatedAt: num(item.remoteUpdatedAt),
        }))
        : [];
    return {
        clusterName: str(record.clusterName),
        checkedAt: str(record.checkedAt),
        checked: num(record.checked),
        updates,
    };
}

export async function fetchModDiagnostics(
    levelName: string,
    signal?: AbortSignal,
): Promise<DiagnosticReport> {
    const raw = await api.get<unknown>(`${BASE}/diagnostics`, {
        query: { levelName },
        signal,
    });
    const record = isRecord(raw) ? raw : {};
    const issues = Array.isArray(record.issues)
        ? record.issues.filter(isRecord).map((issue) => ({
            severity: str(issue.severity, 'info'),
            code: str(issue.code),
            modId: str(issue.modId) || undefined,
            message: str(issue.message),
        }))
        : [];
    return {
        clusterName: str(record.clusterName),
        levelName: str(record.levelName, levelName),
        checkedAt: str(record.checkedAt),
        enabledMods: stringArray(record.enabledMods),
        issues,
        healthy: bool(record.healthy, issues.length === 0),
    };
}

import { api } from '../../shared/api/http';
import { isRecord } from '../../shared/lib/guards';
import { parseJob, parseJobList } from '../jobs/helpers';
import type { Job } from '../jobs/schemas';
import {
    normalizeAgentList,
    normalizeContainerStatus,
    normalizeRemoteBackupList,
    normalizeAgentStatus,
    type ContainerStatus,
    type FleetAgent,
    type FleetAgentInput,
    type FleetClusterStatus,
    type RemoteBackup,
    type WebLinkInput,
} from './helpers';

const V2 = '/api/v2';

export interface SystemDiagnostics {
    version: string;
    goVersion: string;
    goroutines: number;
    checkedAt: string;
    dataDir: string;
    bindAddress: string;
    port: string;
    configValid: boolean;
    ready: boolean;
    readyReason: string;
    startedAt?: string;
    uptimeSeconds?: number;
    db?: Record<string, number> | null;
    activeLeases: number;
    activeLeaseKeys: string[];
    hubEpoch: string;
    hubDropped: number;
    jobs: Record<string, number>;
    initialized?: boolean;
}

export interface SystemVersion {
    version: string;
}

export interface ContainerLogs {
    levelName: string;
    tail: number;
    logs: string;
}

export interface WebLink {
    id: number;
    title: string;
    url: string;
    width: string;
    height: string;
    createdAt: string;
    updatedAt: string;
}

export interface UserProfile {
    username: string;
    displayName: string;
    photoURL: string;
}

export interface KvEntry {
    key: string;
    value: string;
}

function asString(value: unknown, fallback = ''): string {
    return typeof value === 'string' ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asRecord(value: unknown): Record<string, unknown> {
    return isRecord(value) ? value : {};
}

function parseStringNumberMap(value: unknown): Record<string, number> {
    const out: Record<string, number> = {};
    if (!isRecord(value)) return out;
    for (const [key, item] of Object.entries(value)) {
        if (typeof item === 'number' && Number.isFinite(item)) out[key] = item;
    }
    return out;
}

export const systemKeys = {
    diagnostics: ['v2', 'system', 'diagnostics'] as const,
    version: ['v2', 'system', 'version'] as const,
    containerStatus: ['v2', 'container', 'status'] as const,
    agents: ['v2', 'fleet', 'agents'] as const,
    webLinks: ['v2', 'web-links'] as const,
    profile: ['v2', 'user'] as const,
    kv: (key: string) => ['v2', 'kv', key] as const,
    jobs: ['v2', 'jobs'] as const,
    runtimeStatus: ['v2', 'runtime', 'status'] as const,
    aiTools: ['v2', 'ai', 'tools'] as const,
};

export interface RuntimeInstallation {
    id: string;
    name: string;
    path: string;
    supported: boolean;
}

export interface RuntimeTarget {
    id: string;
    name: string;
    online: boolean;
    os: string;
    arch: string;
    installations: RuntimeInstallation[];
}

export interface RuntimeWorldStatus {
    uuid: string;
    name: string;
    isMaster: boolean;
    running: boolean;
    status: string;
}

export interface RuntimeStatus {
    clusterName: string;
    os: string;
    arch: string;
    worlds: RuntimeWorldStatus[];
    targets: RuntimeTarget[];
}

export interface AiTool {
    name: string;
    description: string;
    inputSchema: Record<string, unknown>;
}

function parseRuntimeStatus(raw: unknown): RuntimeStatus {
    const record = asRecord(raw);
    const worlds = Array.isArray(record.worlds)
        ? record.worlds.filter(isRecord).map((item) => ({
            uuid: asString(item.uuid),
            name: asString(item.name),
            isMaster: item.isMaster === true,
            running: item.running === true,
            status: asString(item.status),
        }))
        : [];
    const targets = Array.isArray(record.targets)
        ? record.targets.filter(isRecord).map((item) => ({
            id: asString(item.id),
            name: asString(item.name),
            online: item.online === true,
            os: asString(item.os),
            arch: asString(item.arch),
            installations: Array.isArray(item.installations)
                ? item.installations.filter(isRecord).map((installation) => ({
                    id: asString(installation.id),
                    name: asString(installation.name),
                    path: asString(installation.path),
                    supported: installation.supported === true,
                }))
                : [],
        }))
        : [];
    return {
        clusterName: asString(record.clusterName),
        os: asString(record.os),
        arch: asString(record.arch),
        worlds,
        targets,
    };
}

export async function fetchRuntimeStatus(signal?: AbortSignal): Promise<RuntimeStatus> {
    return parseRuntimeStatus(await api.get<unknown>(`${V2}/runtime/status`, { signal }));
}

export async function triggerGameUpdate(): Promise<number | null> {
    const raw = asRecord(await api.post<unknown>(`${V2}/runtime/game-update`));
    const jobId = raw.jobId;
    return typeof jobId === 'number' && Number.isFinite(jobId) ? jobId : null;
}

export async function fetchAiTools(signal?: AbortSignal): Promise<AiTool[]> {
    const raw = asRecord(await api.get<unknown>(`${V2}/ai/tools`, { signal }));
    const items = Array.isArray(raw.items) ? raw.items : [];
    return items.filter(isRecord).map((item) => ({
        name: asString(item.name),
        description: asString(item.description),
        inputSchema: isRecord(item.inputSchema) ? item.inputSchema : {},
    }));
}

export async function callAiTool(name: string, args: Record<string, unknown>): Promise<unknown> {
    return api.post<unknown>(`${V2}/ai/call`, { name, arguments: args });
}

export async function fetchDiagnostics(): Promise<SystemDiagnostics> {
    const raw = asRecord(await api.get<unknown>(`${V2}/system/diagnostics`));
    return {
        version: asString(raw.version),
        goVersion: asString(raw.goVersion),
        goroutines: asNumber(raw.goroutines),
        checkedAt: asString(raw.checkedAt),
        dataDir: asString(raw.dataDir),
        bindAddress: asString(raw.bindAddress),
        port: asString(raw.port, typeof raw.port === 'number' ? String(raw.port) : ''),
        configValid: raw.configValid === true,
        ready: raw.ready === true,
        readyReason: asString(raw.readyReason),
        startedAt: typeof raw.startedAt === 'string' ? raw.startedAt : undefined,
        uptimeSeconds: typeof raw.uptimeSeconds === 'number' ? raw.uptimeSeconds : undefined,
        db: isRecord(raw.db) ? parseStringNumberMap(raw.db) : null,
        activeLeases: asNumber(raw.activeLeases),
        activeLeaseKeys: Array.isArray(raw.activeLeaseKeys)
            ? raw.activeLeaseKeys.filter((item): item is string => typeof item === 'string')
            : [],
        hubEpoch: asString(raw.hubEpoch),
        hubDropped: asNumber(raw.hubDropped),
        jobs: parseStringNumberMap(raw.jobs),
        initialized: typeof raw.initialized === 'boolean' ? raw.initialized : undefined,
    };
}

export async function fetchSystemVersion(): Promise<SystemVersion> {
    const raw = asRecord(await api.get<unknown>(`${V2}/system/version`));
    return { version: asString(raw.version) };
}

export async function fetchContainerStatus(): Promise<ContainerStatus> {
    return normalizeContainerStatus(await api.get<unknown>(`${V2}/container/status`));
}

export async function fetchContainerLogs(levelName: string, tail: number): Promise<ContainerLogs> {
    const raw = asRecord(await api.get<unknown>(`${V2}/container/logs`, {
        query: { levelName, tail },
    }));
    return {
        levelName: asString(raw.levelName, levelName),
        tail: asNumber(raw.tail, tail),
        logs: asString(raw.logs),
    };
}

export type ContainerAction = 'start' | 'stop' | 'restart';

export async function runContainerAction(
    action: ContainerAction,
    levelName: string,
): Promise<{ action: string; levelName: string; success: boolean }> {
    const raw = asRecord(await api.post<unknown>(`${V2}/container/game/${action}`, {
        levelName,
        confirm: true,
    }));
    return {
        action: asString(raw.action, action),
        levelName: asString(raw.levelName, levelName),
        success: raw.success === true,
    };
}

export async function fetchAgents(): Promise<FleetAgent[]> {
    return normalizeAgentList(await api.get<unknown>(`${V2}/fleet/agents`));
}

export async function createAgent(input: FleetAgentInput): Promise<void> {
    await api.post(`${V2}/fleet/agents`, input);
}

export async function updateAgent(id: number, input: FleetAgentInput): Promise<void> {
    await api.put(`${V2}/fleet/agents/${id}`, input);
}

export async function deleteAgent(id: number): Promise<void> {
    await api.del(`${V2}/fleet/agents/${id}`);
}

export async function checkAgent(id: number): Promise<FleetClusterStatus> {
    return normalizeAgentStatus(await api.post<unknown>(`${V2}/fleet/agents/${id}/check`));
}

export async function fetchAgentStatus(id: number): Promise<FleetClusterStatus> {
    return normalizeAgentStatus(await api.get<unknown>(`${V2}/fleet/agents/${id}/status`));
}

export type FleetGameAction = 'start' | 'stop' | 'restart' | 'startAll' | 'stopAll';

export async function runAgentGameAction(
    id: number,
    action: FleetGameAction,
    levelName: string,
): Promise<unknown> {
    return api.post<unknown>(
        `${V2}/fleet/agents/${id}/game/${action}`,
        action === 'startAll' || action === 'stopAll' ? {} : { levelName },
    );
}

export async function sendAgentConsole(
    id: number,
    levelName: string,
    command: string,
): Promise<unknown> {
    return api.post<unknown>(`${V2}/fleet/agents/${id}/command`, { levelName, command });
}

export async function fetchAgentBackups(id: number): Promise<RemoteBackup[]> {
    return normalizeRemoteBackupList(await api.get<unknown>(`${V2}/fleet/agents/${id}/backups`));
}

export async function createAgentBackup(id: number, backupName: string): Promise<unknown> {
    return api.post<unknown>(
        `${V2}/fleet/agents/${id}/backups`,
        backupName.trim() ? { backupName: backupName.trim() } : {},
    );
}

export async function restoreAgentBackup(id: number, backupName: string): Promise<unknown> {
    return api.post<unknown>(`${V2}/fleet/agents/${id}/backups/restore`, { backupName });
}

function normalizeWebLink(raw: unknown): WebLink | null {
    if (!isRecord(raw)) return null;
    const id = asNumber(raw.id);
    if (id <= 0) return null;
    return {
        id,
        title: asString(raw.title),
        url: asString(raw.url),
        width: asString(raw.width),
        height: asString(raw.height),
        createdAt: asString(raw.createdAt),
        updatedAt: asString(raw.updatedAt),
    };
}

export async function fetchWebLinks(): Promise<WebLink[]> {
    const raw = await api.get<unknown>(`${V2}/web-links`);
    const source = Array.isArray(raw)
        ? raw
        : isRecord(raw) && Array.isArray(raw.items)
            ? raw.items
            : [];
    const links: WebLink[] = [];
    for (const item of source) {
        const link = normalizeWebLink(item);
        if (link) links.push(link);
    }
    return links;
}

export async function createWebLink(input: WebLinkInput): Promise<void> {
    await api.post(`${V2}/web-links`, input);
}

export async function updateWebLink(id: number, input: WebLinkInput): Promise<void> {
    await api.put(`${V2}/web-links/${id}`, input);
}

export async function deleteWebLink(id: number): Promise<void> {
    await api.del(`${V2}/web-links`, { query: { id } });
}

export async function fetchKv(key: string): Promise<KvEntry> {
    const raw = asRecord(await api.get<unknown>(`${V2}/kv`, { query: { key } }));
    return { key: asString(raw.key, key), value: asString(raw.value) };
}

export async function saveKv(key: string, value: string): Promise<KvEntry> {
    const raw = asRecord(await api.put<unknown>(`${V2}/kv`, { key, value }));
    return { key: asString(raw.key, key), value: asString(raw.value, value) };
}

export async function clearKv(key: string): Promise<void> {
    await api.del(`${V2}/kv`, { query: { key } });
}

function normalizeProfile(raw: unknown): UserProfile {
    const record = asRecord(raw);
    return {
        username: asString(record.username),
        displayName: asString(record.displayName),
        photoURL: asString(record.photoURL),
    };
}

export async function fetchUserProfile(): Promise<UserProfile> {
    return normalizeProfile(await api.get<unknown>(`${V2}/user`));
}

export async function updateUserProfile(input: {
    username: string;
    displayName: string;
    photoURL: string;
    password?: string;
}): Promise<UserProfile> {
    return normalizeProfile(await api.put<unknown>(`${V2}/user`, input));
}

export async function changePassword(newPassword: string): Promise<void> {
    await api.post(`${V2}/auth/change-password`, { newPassword });
}

export interface JobListQuery {
    page: number;
    pageSize: number;
    status?: string;
    kind?: string;
}

export interface JobListResult {
    items: Job[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
}

export async function fetchJobsPage(query: JobListQuery): Promise<JobListResult> {
    const raw = await api.get<unknown>(`${V2}/jobs`, {
        query: {
            page: query.page,
            pageSize: query.pageSize,
            status: query.status || undefined,
            kind: query.kind?.trim() || undefined,
        },
    });
    const record = asRecord(raw);
    const items = parseJobList(record.items);
    const page = asNumber(record.page, query.page);
    const pageSize = asNumber(record.pageSize, query.pageSize);
    const total = asNumber(record.total, items.length);
    const totalPages = asNumber(
        record.totalPages,
        pageSize > 0 ? Math.ceil(total / pageSize) : 0,
    );
    return { items, total, page, pageSize, totalPages };
}

export async function fetchJob(id: number): Promise<Job | null> {
    return parseJob(await api.get<unknown>(`${V2}/jobs/${id}`));
}

export async function cancelJob(id: number): Promise<Job | null> {
    return parseJob(await api.post<unknown>(`${V2}/jobs/${id}/cancel`));
}

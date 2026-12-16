import { api, request } from '../../shared/api/http';
import { isRecord } from '../../shared/lib/guards';
import {
    accessListSchema,
    roomActionSchema,
    roomConfigSchema,
    roomConfigUpdateResultSchema,
    roomHealthSchema,
    roomOverviewSchema,
    type AccessListDTO,
    type AccessListName,
    type ConfigUpdate,
    type RoomAction,
    type RoomActionAccepted,
    type RoomConfig,
    type RoomConfigUpdateResult,
    type RoomHealth,
    type RoomOverview,
} from '../../entities/room/schemas';
import {
    formatIfMatch,
    normalizeEtag,
    parseEtagHeader,
} from '../../entities/room/helpers';

const ROOM_BASE = '/api/v2/room';

async function readEtagHeader(path: string): Promise<string> {
    try {
        const response = await request<Response>(path, { raw: true });
        return parseEtagHeader(response.headers.get('ETag'));
    } catch {
        return '';
    }
}

export async function fetchRoomOverview(signal?: AbortSignal): Promise<RoomOverview> {
    const raw = await api.get<unknown>(`${ROOM_BASE}/overview`, { signal });
    return roomOverviewSchema.parse(raw);
}

export interface RoomConfigResult {
    config: RoomConfig;
    etag: string;
}

export async function fetchRoomConfig(
    revealToken: boolean,
    signal?: AbortSignal,
): Promise<RoomConfigResult> {
    const path = `${ROOM_BASE}/config${revealToken ? '?revealToken=true' : ''}`;
    const raw = await api.get<unknown>(path, { signal });
    const config = roomConfigSchema.parse(raw);
    let etag = normalizeEtag(config.etag);
    if (!etag) {
        etag = await readEtagHeader(path);
    }
    return { config: { ...config, etag }, etag };
}

export interface UpdateRoomConfigVariables {
    etag: string;
    update: ConfigUpdate;
}

export async function updateRoomConfig({
    etag,
    update,
}: UpdateRoomConfigVariables): Promise<RoomConfigUpdateResult> {
    const raw = await api.put<unknown>(`${ROOM_BASE}/config`, update, {
        headers: { 'If-Match': formatIfMatch(etag) },
    });
    const parsed = roomConfigUpdateResultSchema.parse(raw);
    const newEtag = normalizeEtag(parsed.etag) || normalizeEtag(parsed.config.etag);
    const config: RoomConfig = {
        ...parsed.config,
        etag: newEtag,
        clusterToken: '',
    };
    return {
        config,
        etag: newEtag,
        diff: parsed.diff,
    };
}

export interface AccessListResult {
    data: AccessListDTO;
    etag: string;
}

export async function fetchAccessList(
    list: AccessListName,
    signal?: AbortSignal,
): Promise<AccessListResult> {
    const path = `${ROOM_BASE}/access-lists/${list}`;
    const raw = await api.get<unknown>(path, { signal });
    const parsed = accessListSchema.parse(raw);
    let etag = normalizeEtag(parsed.etag);
    if (!etag) {
        etag = await readEtagHeader(path);
    }
    return { data: { ...parsed, etag }, etag };
}

export interface UpdateAccessListVariables {
    list: AccessListName;
    etag: string;
    items: string[];
}

export async function updateAccessList({
    list,
    etag,
    items,
}: UpdateAccessListVariables): Promise<AccessListResult> {
    const raw = await api.put<unknown>(
        `${ROOM_BASE}/access-lists/${list}`,
        { items },
        { headers: { 'If-Match': formatIfMatch(etag) } },
    );
    const parsed = accessListSchema.parse(raw);
    const newEtag = normalizeEtag(parsed.etag);
    return { data: { ...parsed, etag: newEtag }, etag: newEtag };
}

export async function runRoomAction(action: RoomAction): Promise<RoomActionAccepted> {
    const parsedAction = roomActionSchema.parse(action);
    const raw = await api.post<unknown>(`${ROOM_BASE}/actions`, { action: parsedAction });
    if (!isRecord(raw)) return { jobId: null, job: raw };
    let jobId: number | null = null;
    if (typeof raw.jobId === 'number' && Number.isFinite(raw.jobId)) {
        jobId = raw.jobId;
    } else if (isRecord(raw.job) && typeof raw.job.id === 'number' && Number.isFinite(raw.job.id)) {
        jobId = raw.job.id;
    }
    return { jobId, job: raw.job };
}

export async function fetchRoomHealth(signal?: AbortSignal): Promise<RoomHealth> {
    const raw = await api.get<unknown>(`${ROOM_BASE}/health`, { signal });
    return roomHealthSchema.parse(raw);
}

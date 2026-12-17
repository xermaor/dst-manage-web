import { api } from '../../shared/api/http';
import {
    actionListSchema,
    historyListSchema,
    inventorySnapshotSchema,
    operationListSchema,
    operationResponseSchema,
    playerDetailSchema,
    playerListSchema,
    type ActionMeta,
    type HistoryList,
    type InventorySnapshot,
    type OnlineResult,
    type OperationHistoryItem,
    type OperationList,
    type OperationRequest,
    type OperationResponse,
    type PlayerDetail,
    type PlayerList,
} from '../../entities/player/schemas';
import {
    buildOperationHistoryQuery,
    buildPlayerHistoryQuery,
    buildPlayerListQuery,
    normalizeOnlineResult,
    type OperationHistoryFilter,
    type PlayerHistoryFilter,
    type PlayerListFilter,
} from '../../entities/player/helpers';

export const playerKeys = {
    all: ['v2', 'players'] as const,
    onlineAll: ['v2', 'players', 'online'] as const,
    online: (world: string) => ['v2', 'players', 'online', world || 'all'] as const,
    lists: ['v2', 'players', 'list'] as const,
    list: (filter: PlayerListFilter) => ['v2', 'players', 'list', filter] as const,
    stats: ['v2', 'players', 'stats'] as const,
    detailAll: ['v2', 'players', 'detail'] as const,
    detail: (kuId: string, world: string) => ['v2', 'players', 'detail', kuId, world || 'all'] as const,
    historyAll: ['v2', 'players', 'history'] as const,
    history: (kuId: string, filter: PlayerHistoryFilter) =>
        ['v2', 'players', 'history', kuId, filter] as const,
    inventoryAll: ['v2', 'players', 'inventory'] as const,
    inventory: (kuId: string, world: string) =>
        ['v2', 'players', 'inventory', kuId, world || 'all'] as const,
    actions: ['v2', 'players', 'actions'] as const,
    operationsAll: ['v2', 'players', 'operations'] as const,
    operations: (filter: OperationHistoryFilter) =>
        ['v2', 'players', 'operations', filter] as const,
};

const BASE = '/api/v2/players';

function playerPath(kuId: string, suffix = ''): string {
    return `${BASE}/${encodeURIComponent(kuId)}${suffix}`;
}

function worldQuery(world: string | undefined): Record<string, string> | undefined {
    const value = (world ?? '').trim();
    if (!value || value === 'all') return undefined;
    return { world: value };
}

export async function fetchOnlinePlayers(
    world: string,
    signal?: AbortSignal,
): Promise<OnlineResult> {
    const raw = await api.get<unknown>(`${BASE}/online`, {
        query: worldQuery(world),
        signal,
    });
    return normalizeOnlineResult(raw);
}

export async function fetchPlayerList(
    filter: PlayerListFilter,
    signal?: AbortSignal,
): Promise<PlayerList> {
    const raw = await api.get<unknown>(BASE, {
        query: buildPlayerListQuery(filter),
        signal,
    });
    return playerListSchema.parse(raw);
}

export interface PlayerStats {
    knownTotal: number;
    bannedTotal: number;
}

export async function fetchPlayerStats(signal?: AbortSignal): Promise<PlayerStats> {
    const [all, banned] = await Promise.all([
        fetchPlayerList({ page: 1, pageSize: 1 }, signal),
        fetchPlayerList({ page: 1, pageSize: 1, status: 'banned' }, signal),
    ]);
    return { knownTotal: all.total, bannedTotal: banned.total };
}

export async function fetchPlayerDetail(
    kuId: string,
    world: string | undefined,
    signal?: AbortSignal,
): Promise<PlayerDetail> {
    const raw = await api.get<unknown>(playerPath(kuId), {
        query: worldQuery(world),
        signal,
    });
    return playerDetailSchema.parse(raw);
}

export async function fetchPlayerHistory(
    kuId: string,
    filter: PlayerHistoryFilter,
    signal?: AbortSignal,
): Promise<HistoryList> {
    const raw = await api.get<unknown>(playerPath(kuId, '/history'), {
        query: buildPlayerHistoryQuery(filter),
        signal,
    });
    return historyListSchema.parse(raw);
}

export interface PlayerInventoryQuery {
    source?: 'auto' | 'live' | 'save';
    sourceId?: string;
    session?: string;
    refresh?: boolean;
}

export async function fetchPlayerInventory(
    kuId: string,
    world: string | undefined,
    options: PlayerInventoryQuery = {},
    signal?: AbortSignal,
): Promise<InventorySnapshot> {
    const query: Record<string, string> = { ...(worldQuery(world) ?? {}) };
    if (options.source && options.source !== 'auto') query.source = options.source;
    if (options.sourceId) query.sourceId = options.sourceId;
    if (options.session) query.session = options.session;
    if (options.refresh) query.refresh = 'true';
    const raw = await api.get<unknown>(playerPath(kuId, '/inventory'), {
        query: Object.keys(query).length > 0 ? query : undefined,
        signal,
    });
    return inventorySnapshotSchema.parse(raw);
}

export async function fetchPlayerActions(signal?: AbortSignal): Promise<ActionMeta[]> {
    const raw = await api.get<unknown>(`${BASE}/actions`, { signal });
    // Accept either the documented `{items: ActionMeta[]}` envelope or a bare array.
    if (Array.isArray(raw)) {
        const parsed = actionListSchema.safeParse({ items: raw });
        return parsed.success ? parsed.data.items : [];
    }
    const parsed = actionListSchema.parse(raw);
    return parsed.items;
}

export async function submitPlayerOperation(
    request: OperationRequest,
): Promise<OperationResponse> {
    // Do not pass idempotencyKey: the HTTP helper generates a fresh key for every submission.
    const raw = await api.post<unknown>(`${BASE}/operations`, request);
    return operationResponseSchema.parse(raw);
}

export async function fetchPlayerOperations(
    filter: OperationHistoryFilter,
    signal?: AbortSignal,
): Promise<OperationList> {
    const raw = await api.get<unknown>(`${BASE}/operations`, {
        query: buildOperationHistoryQuery(filter),
        signal,
    });
    return operationListSchema.parse(raw);
}

export type { OperationHistoryItem };

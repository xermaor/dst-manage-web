import { api } from '../../shared/api/http';
import { isRecord } from '../../shared/lib/guards';
import {
    buildPlayerLogQuery,
    buildStatQuery,
    type ActiveUserAxis,
    type DeleteLogsPayload,
    type PlayerLogFilter,
    type PlayerLogItem,
    type PlayerLogListResult,
    type RegenerateItem,
    type RoleRateItem,
    type StatQuery,
    type StatisticsBundle,
    type TopStatItem,
} from './helpers';

export const playerLogKeys = {
    all: ['v2', 'player-logs'] as const,
    list: (filter: PlayerLogFilter, page: number, pageSize: number) =>
        [...playerLogKeys.all, 'list', filter, page, pageSize] as const,
    statistics: (query: StatQuery) => ['v2', 'statistics', query] as const,
};

function str(value: unknown, fallback = ''): string {
    return typeof value === 'string' ? value : fallback;
}

function num(value: unknown, fallback = 0): number {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    return fallback;
}

function parseLogItem(value: unknown): PlayerLogItem {
    const record = isRecord(value) ? value : {};
    return {
        id: num(record.id),
        name: str(record.name),
        role: str(record.role),
        kuId: str(record.kuId),
        steamId: str(record.steamId),
        time: str(record.time),
        action: str(record.action),
        actionDesc: str(record.actionDesc),
        ip: str(record.ip),
        clusterName: str(record.clusterName),
        createdAt: str(record.createdAt),
        updatedAt: str(record.updatedAt),
    };
}

export async function fetchPlayerLogs(
    filter: PlayerLogFilter,
    page: number,
    pageSize: number,
    signal?: AbortSignal,
): Promise<PlayerLogListResult> {
    const raw = await api.get<unknown>('/api/v2/player-logs', {
        query: buildPlayerLogQuery(filter, page, pageSize),
        signal,
    });
    const record = isRecord(raw) ? raw : {};
    const items = Array.isArray(record.items)
        ? record.items.filter(isRecord).map(parseLogItem)
        : [];
    const currentPage = num(record.page, 1) || 1;
    const size = num(record.pageSize, items.length) || items.length || 20;
    const total = num(record.total, items.length);
    const totalPages = num(record.totalPages, size > 0 ? Math.ceil(total / size) : 0);
    return { items, total, page: currentPage, pageSize: size, totalPages };
}

export async function deletePlayerLogs(payload: DeleteLogsPayload): Promise<void> {
    await api.del<unknown>('/api/v2/player-logs', { body: payload });
}

function parseTopList(raw: unknown): TopStatItem[] {
    if (!Array.isArray(raw)) return [];
    return raw.filter(isRecord).map((item) => ({
        id: num(item.id),
        count: num(item.count),
        name: str(item.name),
        kuId: str(item.kuId),
        steamId: str(item.steamId),
        role: str(item.role),
        actionDesc: str(item.actionDesc),
        createdAt: str(item.createdAt),
    }));
}

function parseActiveAxis(raw: unknown): ActiveUserAxis {
    const record = isRecord(raw) ? raw : {};
    const numbers = (value: unknown): number[] =>
        Array.isArray(value)
            ? value.filter((item): item is number => typeof item === 'number' && Number.isFinite(item))
            : [];
    return {
        x: numbers(record.x),
        y1: numbers(record.y1),
        y2: numbers(record.y2),
    };
}

function parseRoleRates(raw: unknown): RoleRateItem[] {
    if (!Array.isArray(raw)) return [];
    return raw.filter(isRecord).map((item) => ({
        role: str(item.role),
        count: num(item.count),
    }));
}

function parseRegenerates(raw: unknown): RegenerateItem[] {
    if (!Array.isArray(raw)) return [];
    return raw.filter(isRecord).map((item) => ({
        id: num(item.id),
        clusterName: str(item.clusterName),
        createdAt: str(item.createdAt),
        updatedAt: str(item.updatedAt),
    }));
}

export interface StatisticsQuery {
    unit: 'DAY' | 'MONTH';
    N?: number;
    startDate?: string;
    endDate?: string;
}

export async function fetchStatistics(
    query: StatisticsQuery,
    signal?: AbortSignal,
): Promise<StatisticsBundle> {
    const statQuery = buildStatQuery({
        N: query.N,
        startDate: query.startDate,
        endDate: query.endDate,
    });
    const activeQuery = buildStatQuery({
        N: query.N,
        startDate: query.startDate,
        endDate: query.endDate,
        unit: query.unit,
    });
    const [activeUsers, topDeaths, topLogins, topActive, roleRates, regenerates] = await Promise.all([
        api.get<unknown>('/api/v2/statistics/active/user', { query: activeQuery, signal }),
        api.get<unknown>('/api/v2/statistics/top/death', { query: statQuery, signal }),
        api.get<unknown>('/api/v2/statistics/top/login', { query: statQuery, signal }),
        api.get<unknown>('/api/v2/statistics/top/active', { query: statQuery, signal }),
        api.get<unknown>('/api/v2/statistics/rate/role', { query: statQuery, signal }),
        api.get<unknown>('/api/v2/statistics/regenerate', { query: statQuery, signal }),
    ]);
    return {
        activeUsers: parseActiveAxis(activeUsers),
        topDeaths: parseTopList(topDeaths),
        topLogins: parseTopList(topLogins),
        topActive: parseTopList(topActive),
        roleRates: parseRoleRates(roleRates),
        regenerates: parseRegenerates(regenerates),
    };
}

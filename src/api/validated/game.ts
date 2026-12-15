import { z } from 'zod';
import { apiAction, apiRequest, ApiError } from '../../lib/http';
import {
    clusterIniResponseSchema,
    levelDataListSchema,
    levelDataSchema,
    levelStatusListSchema,
    nameListSchema,
    type ClusterIni,
    type LevelData,
    type LevelStatus,
} from '../../lib/schemas';

async function postWithLegacyGetFallback(
    postConfig: { url: string; params?: Record<string, unknown>; data?: unknown },
    legacyGetUrl: string,
    params?: Record<string, unknown>,
): Promise<void> {
    try {
        await apiAction({ method: 'POST', ...postConfig });
    } catch (error) {
        if (error instanceof ApiError && (error.status === 404 || error.status === 405)) {
            await apiAction({ method: 'GET', url: legacyGetUrl, params });
            return;
        }
        throw error;
    }
}

export async function getLevelStatuses(): Promise<LevelStatus[]> {
    return apiRequest(
        { method: 'GET', url: '/api/game/8level/status', params: { _t: Date.now() } },
        levelStatusListSchema,
    );
}

export async function setLevelEnabled(levelName: string, enabled: boolean): Promise<void> {
    const action = enabled ? 'start' : 'stop';
    const params = { levelName };
    await postWithLegacyGetFallback(
        { url: `/api/game/8level/${action}`, params },
        `/api/game/8level/${action}`,
        params,
    );
}

export async function setAllLevelsEnabled(enabled: boolean): Promise<void> {
    const action = enabled ? 'start/all' : 'stop/all';
    await postWithLegacyGetFallback(
        { url: `/api/game/8level/${action}` },
        `/api/game/8level/${action}`,
    );
}

export async function sendLevelCommand(levelName: string, command: string): Promise<void> {
    await apiAction({
        method: 'POST',
        url: '/api/game/8level/command',
        data: { levelName, command },
    });
}

export async function getLevels() {
    return apiRequest({ method: 'GET', url: '/api/cluster/level' }, levelDataListSchema);
}

export async function createLevel(payload: Record<string, unknown>): Promise<LevelData> {
    return apiRequest(
        { method: 'POST', url: '/api/cluster/level', data: payload, timeout: 1800000 },
        levelDataSchema,
    );
}

export async function deleteLevel(levelName: string): Promise<void> {
    await apiAction({
        method: 'DELETE',
        url: '/api/cluster/level',
        params: { levelName },
        timeout: 1800000,
    });
}

export async function updateLevels(levels: unknown[]): Promise<void> {
    await apiAction({
        method: 'PUT',
        url: '/api/cluster/level',
        data: { levels },
        timeout: 1800000,
    });
}

export async function getLevelServerLog(levelName: string, lines: number): Promise<string[]> {
    return apiRequest(
        { method: 'GET', url: '/api/game/level/server/log', params: { levelName, lines } },
        z.array(z.string()),
    );
}

export async function getPanelLog(lines: number | string): Promise<string[]> {
    return apiRequest(
        { method: 'GET', url: '/api/game/dst-admin-go/log', params: { lines } },
        z.array(z.string()),
    );
}

export async function applyPreinstall(name: string): Promise<void> {
    await apiAction({ method: 'GET', url: '/api/game/preinstall', params: { name } });
}

export async function getClusterIni(): Promise<ClusterIni> {
    const result = await apiRequest(
        { method: 'GET', url: '/api/game/8level/clusterIni' },
        clusterIniResponseSchema,
    );
    return { ...result.cluster, cluster_token: result.token ?? result.cluster.cluster_token };
}

export async function saveClusterIni(cluster: ClusterIni): Promise<void> {
    const { cluster_token, ...clusterValues } = cluster;
    await apiAction({
        method: 'POST',
        url: '/api/game/8level/clusterIni',
        data: { cluster: clusterValues, token: cluster_token ?? '' },
    });
}

export type NameListKind = 'admin' | 'whitelist' | 'blacklist';

function nameListPath(kind: NameListKind): string {
    if (kind === 'admin') return '/api/game/8level/adminlist';
    return `/api/game/8level/${kind}`;
}

export async function getNameList(kind: NameListKind): Promise<string[]> {
    try {
        return await apiRequest({ method: 'GET', url: nameListPath(kind) }, nameListSchema);
    } catch (error) {
        if (kind === 'admin' && error instanceof ApiError && (error.status === 404 || error.status === 405)) {
            return apiRequest({ method: 'GET', url: '/api/game/8level/adminilist' }, nameListSchema);
        }
        throw error;
    }
}

const onlinePlayerSchema = z.object({
    name: z.string().default(''),
    kuId: z.string().default(''),
    role: z.string().default(''),
    day: z.string().default(''),
}).loose();

export async function getOnlinePlayers(levelName?: string): Promise<Array<z.infer<typeof onlinePlayerSchema>>> {
    return apiRequest(
        {
            method: 'GET',
            url: levelName ? '/api/game/8level/players' : '/api/game/8level/players/all',
            params: levelName ? { levelName } : undefined,
        },
        z.array(onlinePlayerSchema),
    );
}

const gameArchiveSchema = z.record(z.string(), z.unknown());

export async function getGameArchive(): Promise<Record<string, unknown>> {
    return apiRequest({ method: 'GET', url: '/api/game/archive' }, gameArchiveSchema);
}

export async function getDstConfig(): Promise<Record<string, unknown>> {
    return apiRequest({ method: 'GET', url: '/api/dst/config' }, gameArchiveSchema);
}

export async function cleanLevel(levelUuid: string): Promise<void> {
    await apiAction({
        method: 'GET',
        url: '/api/game/clean/level',
        params: { level: levelUuid },
    });
}

export async function updateGame(deleteFiles: boolean): Promise<void> {
    await apiAction({
        method: 'POST',
        url: '/api/game/update',
        params: { isDelete: deleteFiles },
        timeout: 600000,
    });
}

export async function repairModDownload(): Promise<void> {
    await apiAction({ method: 'POST', url: '/api/game/mod-download/repair' });
}

export async function saveNameList(kind: NameListKind, list: string[]): Promise<void> {
    const bodyKey = kind === 'admin' ? 'adminlist' : kind;
    try {
        await apiAction({
            method: 'POST',
            url: nameListPath(kind),
            data: { [bodyKey]: list },
        });
    } catch (error) {
        if (kind === 'admin' && error instanceof ApiError && (error.status === 404 || error.status === 405)) {
            await apiAction({
                method: 'POST',
                url: '/api/game/8level/adminilist',
                data: { adminlist: list },
            });
            return;
        }
        throw error;
    }
}

import { apiRequest } from '../../lib/http';
import {
    connectSchema,
    consoleRecordSchema,
    spawnSchema,
    worldOverviewSchema,
    type Connect,
    type ConsoleRecord,
    type Spawn,
    type WorldOverview,
} from '../../lib/schemas/world';

export async function getWorldOverview(): Promise<WorldOverview> {
    return apiRequest({ method: 'GET', url: '/api/world/overview' }, worldOverviewSchema);
}

export async function getConsoleRecords(params?: { levelName?: string; limit?: number }): Promise<ConsoleRecord[]> {
    return apiRequest(
        {
            method: 'GET',
            url: '/api/world/console/records',
            params: {
                levelName: params?.levelName,
                limit: params?.limit,
            },
        },
        consoleRecordSchema.array(),
    );
}

export async function getSpawns(limit?: number): Promise<Spawn[]> {
    return apiRequest(
        { method: 'GET', url: '/api/world/spawns', params: { limit } },
        spawnSchema.array(),
    );
}

export async function getConnects(limit?: number): Promise<Connect[]> {
    return apiRequest(
        { method: 'GET', url: '/api/world/connects', params: { limit } },
        connectSchema.array(),
    );
}

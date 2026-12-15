import { z } from 'zod';
import { apiAction, apiRequest } from '../../lib/http';

export async function generateDstMap(levelName: string): Promise<void> {
    await apiAction({ method: 'POST', url: '/api/dst/map/gen', params: { levelName } });
}

export async function hasWalrusHutPlains(levelName: string): Promise<boolean> {
    return apiRequest(
        { method: 'GET', url: '/api/dst/map/has/walrusHut/plains', params: { levelName } },
        z.boolean(),
    );
}

export async function getSessionFile(clusterName: string, levelName: string): Promise<string> {
    return apiRequest(
        {
            method: 'GET',
            url: '/api/dst/map/session/file',
            params: { clusterName, levelName },
        },
        z.string(),
    );
}

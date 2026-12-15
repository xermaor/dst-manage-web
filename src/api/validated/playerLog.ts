import { apiAction, apiRequest } from '../../lib/http';
import {
    playerLogPageSchema,
    type PlayerLogPage,
    type PlayerLogQuery,
} from '../../lib/schemas';

export async function getPlayerLogs(query: PlayerLogQuery): Promise<PlayerLogPage> {
    return apiRequest(
        {
            method: 'GET',
            url: '/api/player/log',
            params: {
                page: query.current,
                size: query.pageSize,
                name: query.name,
                role: query.role,
                kuId: query.kuId,
                steamId: query.steamId,
                action: query.action,
                ip: query.ip,
            },
        },
        playerLogPageSchema,
    );
}

export async function deletePlayerLogs(ids: Array<string | number>): Promise<void> {
    await apiAction({
        method: 'POST',
        url: '/api/player/log/delete',
        data: { ids },
        timeout: 300000,
    });
}

export async function addBlacklistPlayers(kuIds: string[]): Promise<void> {
    await apiAction({
        method: 'POST',
        url: '/api/game/player/blacklist',
        data: { blacklist: kuIds },
    });
}

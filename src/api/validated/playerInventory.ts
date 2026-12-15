import { apiRequest } from '../../lib/http';
import {
    playerInventoryResultSchema,
    type PlayerInventoryResult,
} from '../../lib/schemas/playerInventory';

export type PlayerInventoryParams = {
    levelName: string;
    kuId: string;
    session?: string;
};

export async function getPlayerInventory(params: PlayerInventoryParams): Promise<PlayerInventoryResult> {
    return apiRequest(
        {
            method: 'GET',
            url: '/api/player/inventory',
            params: {
                levelName: params.levelName,
                kuId: params.kuId,
                session: params.session,
            },
        },
        playerInventoryResultSchema,
    );
}

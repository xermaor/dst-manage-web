import { z } from 'zod';
import { apiAction, apiRequest } from '../../lib/http';
import {
    containerStatusSchema,
    type ContainerAction,
    type ContainerStatus,
} from '../../lib/schemas/container';

export async function getContainerStatus(): Promise<ContainerStatus> {
    return apiRequest({ method: 'GET', url: '/api/container/status' }, containerStatusSchema);
}

export async function getContainerLogs(levelName: string, tail?: number): Promise<string> {
    return apiRequest(
        {
            method: 'GET',
            url: '/api/container/logs',
            params: { levelName, tail },
        },
        z.string(),
    );
}

export async function containerAction(action: ContainerAction, levelName: string): Promise<void> {
    await apiAction({
        method: 'POST',
        url: `/api/container/game/${action}`,
        data: { levelName },
    });
}

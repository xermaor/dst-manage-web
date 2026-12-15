import { apiAction, apiRequest } from '../../lib/http';
import {
    fleetAgentSchema,
    fleetClusterStatusSchema,
    type FleetAgent,
    type FleetAgentInput,
    type FleetClusterStatus,
    type FleetGameAction,
} from '../../lib/schemas/fleet';
import { backupListSchema, type BackupItem } from '../../lib/schemas/backup';
import { z } from 'zod';

export async function getFleetAgents(): Promise<FleetAgent[]> {
    return apiRequest({ method: 'GET', url: '/api/fleet/agents' }, fleetAgentSchema.array());
}

export async function createFleetAgent(input: FleetAgentInput): Promise<FleetAgent> {
    return apiRequest(
        { method: 'POST', url: '/api/fleet/agents', data: input },
        fleetAgentSchema,
    );
}

export async function updateFleetAgent(id: number, input: FleetAgentInput): Promise<FleetAgent> {
    return apiRequest(
        { method: 'PUT', url: `/api/fleet/agents/${id}`, data: input },
        fleetAgentSchema,
    );
}

export async function deleteFleetAgent(id: number): Promise<void> {
    await apiAction({ method: 'DELETE', url: `/api/fleet/agents/${id}` });
}

export async function checkFleetAgent(id: number): Promise<FleetClusterStatus> {
    return apiRequest(
        { method: 'POST', url: `/api/fleet/agents/${id}/check` },
        fleetClusterStatusSchema,
    );
}

export async function getFleetAgentStatus(id: number): Promise<FleetClusterStatus> {
    return apiRequest(
        { method: 'GET', url: `/api/fleet/agents/${id}/status` },
        fleetClusterStatusSchema,
    );
}

export async function fleetGameAction(
    id: number,
    action: FleetGameAction,
    levelName?: string,
): Promise<void> {
    await apiAction({
        method: 'POST',
        url: `/api/fleet/agents/${id}/game/${action}`,
        data: levelName ? { levelName } : {},
    });
}

const fleetCommandResultSchema = z.object({
    success: z.boolean().default(true),
}).loose();

export async function fleetConsole(
    id: number,
    levelName: string,
    command: string,
): Promise<{ success: boolean }> {
    return apiRequest(
        {
            method: 'POST',
            url: `/api/fleet/agents/${id}/command`,
            data: { levelName, command },
        },
        fleetCommandResultSchema,
    );
}

export async function listFleetBackups(id: number): Promise<BackupItem[]> {
    return apiRequest(
        { method: 'GET', url: `/api/fleet/agents/${id}/backups` },
        backupListSchema,
    );
}

export async function createFleetBackup(id: number, backupName?: string): Promise<void> {
    await apiAction({
        method: 'POST',
        url: `/api/fleet/agents/${id}/backups`,
        data: backupName ? { backupName } : {},
    });
}

export async function restoreFleetBackup(id: number, backupName: string): Promise<void> {
    await apiAction({
        method: 'POST',
        url: `/api/fleet/agents/${id}/backups/restore`,
        data: { backupName },
    });
}

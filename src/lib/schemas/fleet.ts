import { z } from 'zod';

export const fleetAgentSchema = z.object({
    id: z.coerce.number(),
    name: z.string().default(''),
    baseUrl: z.string().default(''),
    enabled: z.boolean().default(false),
    hasToken: z.boolean().default(false),
    lastStatus: z.string().default(''),
    lastError: z.string().default(''),
    lastSeen: z.string().nullish(),
    createdAt: z.string().optional().default(''),
    updatedAt: z.string().optional().default(''),
}).loose();

export type FleetAgent = z.infer<typeof fleetAgentSchema>;

export const fleetLevelStatusSchema = z.object({
    uuid: z.string().default(''),
    name: z.string().default(''),
    isMaster: z.boolean().default(false),
    running: z.boolean().default(false),
    error: z.string().optional(),
}).loose();

export type FleetLevelStatus = z.infer<typeof fleetLevelStatusSchema>;

export const fleetClusterStatusSchema = z.object({
    version: z.string().default(''),
    clusterName: z.string().default(''),
    levels: z.array(fleetLevelStatusSchema).default([]),
    time: z.string().optional().default(''),
}).loose();

export type FleetClusterStatus = z.infer<typeof fleetClusterStatusSchema>;

export interface FleetAgentInput {
    name: string;
    baseUrl: string;
    token?: string;
    enabled: boolean;
}

export type FleetGameAction = 'start' | 'stop' | 'restart' | 'startAll' | 'stopAll';

import { tr } from "../../shared/i18n/tr.ts";
import { z } from 'zod';
export const worldSummarySchema = z
    .object({
    uuid: z.string(),
    name: z.string(),
    isMaster: z.boolean(),
    running: z.boolean(),
    status: z.string(),
    port: z.number(),
    cpuPercent: z.number().nullish(),
    rssBytes: z.number().nullish(),
    playersOnline: z.number().nullish(),
})
    .loose();
export const saveHealthSummarySchema = z
    .object({
    status: z.string(),
    issueCount: z.number(),
    issues: z.array(z.string()).optional(),
})
    .loose();
export const luaJitSummarySchema = z
    .object({
    installed: z.boolean(),
    version: z.string(),
})
    .loose();
export const roomOverviewSchema = z
    .object({
    clusterName: z.string(),
    worlds: z.array(worldSummarySchema),
    runningWorlds: z.number(),
    totalWorlds: z.number(),
    saveHealth: saveHealthSummarySchema.optional(),
    luaJit: luaJitSummarySchema.optional(),
    generatedAt: z.string(),
})
    .loose();
export const roomConfigSchema = z
    .object({
    clusterName: z.string(),
    clusterDescription: z.string(),
    clusterIntention: z.string(),
    clusterPassword: z.string(),
    clusterLanguage: z.string(),
    maxPlayers: z.number(),
    gameMode: z.string(),
    pvp: z.boolean(),
    pauseWhenNoPlayers: z.boolean(),
    voteEnabled: z.boolean(),
    voteKickEnabled: z.boolean(),
    lanOnlyCluster: z.boolean(),
    offlineCluster: z.boolean(),
    whitelistSlots: z.number(),
    tickRate: z.number(),
    consoleEnabled: z.boolean(),
    maxSnapshots: z.number(),
    shardEnabled: z.boolean(),
    bindIp: z.string(),
    masterIp: z.string(),
    masterPort: z.number(),
    clusterKey: z.string(),
    steamGroupId: z.string(),
    steamGroupOnly: z.boolean(),
    steamGroupAdmins: z.boolean(),
    clusterToken: z.string().optional().default(''),
    tokenSet: z.boolean().optional().default(false),
    etag: z.string().optional().default(''),
})
    .loose();
export const roomConfigUpdateResultSchema = z
    .object({
    config: roomConfigSchema,
    etag: z.string().optional().default(''),
    diff: z.array(z.string()).optional().default([]),
})
    .loose();
export const accessListSchema = z
    .object({
    list: z.string(),
    items: z.array(z.string()),
    etag: z.string().optional().default(''),
    updatedAt: z.string().optional().default(''),
})
    .loose();
export const healthCheckSchema = z
    .object({
    id: z.string(),
    name: z.string(),
    status: z.string(),
    message: z.string(),
    fixable: z.boolean(),
})
    .loose();
export const roomHealthSchema = z
    .object({
    status: z.string(),
    checks: z.array(healthCheckSchema),
    checkedAt: z.string(),
})
    .loose();
export const roomActionSchema = z.enum(['start', 'stop', 'restart']);
export type WorldSummary = z.infer<typeof worldSummarySchema>;
export type SaveHealthSummary = z.infer<typeof saveHealthSummarySchema>;
export type LuaJitSummary = z.infer<typeof luaJitSummarySchema>;
export type RoomOverview = z.infer<typeof roomOverviewSchema>;
export type RoomConfig = z.infer<typeof roomConfigSchema>;
export type RoomAction = z.infer<typeof roomActionSchema>;
export type AccessListDTO = z.infer<typeof accessListSchema>;
export type AccessListName = 'admins' | 'whitelist' | 'blacklist';
export type HealthCheck = z.infer<typeof healthCheckSchema>;
export type RoomHealth = z.infer<typeof roomHealthSchema>;
export interface RoomConfigUpdateResult {
    config: RoomConfig;
    etag: string;
    diff: string[];
}
export interface ConfigUpdate {
    clusterName?: string;
    clusterDescription?: string;
    clusterIntention?: string;
    clusterPassword?: string;
    clusterLanguage?: string;
    maxPlayers?: number;
    gameMode?: string;
    pvp?: boolean;
    pauseWhenNoPlayers?: boolean;
    voteEnabled?: boolean;
    voteKickEnabled?: boolean;
    lanOnlyCluster?: boolean;
    offlineCluster?: boolean;
    whitelistSlots?: number;
    tickRate?: number;
    consoleEnabled?: boolean;
    maxSnapshots?: number;
    shardEnabled?: boolean;
    bindIp?: string;
    masterIp?: string;
    masterPort?: number;
    clusterKey?: string;
    steamGroupId?: string;
    steamGroupOnly?: boolean;
    steamGroupAdmins?: boolean;
    clusterToken?: string;
    clearToken?: boolean;
}
export interface RoomActionAccepted {
    jobId: number | null;
    job: unknown;
}
export const ROOM_ACTION_LABELS: Record<RoomAction, string> = {
    start: tr("\u542F\u52A8\u5168\u90E8"),
    stop: tr("\u505C\u6B62\u5168\u90E8"),
    restart: tr("\u91CD\u542F\u5168\u90E8"),
};
export const ACCESS_LIST_LABELS: Record<AccessListName, string> = {
    admins: tr("\u7BA1\u7406\u5458"),
    whitelist: tr("\u767D\u540D\u5355"),
    blacklist: tr("\u9ED1\u540D\u5355"),
};
export const ACCESS_LIST_NAMES: readonly AccessListName[] = ['admins', 'whitelist', 'blacklist'];

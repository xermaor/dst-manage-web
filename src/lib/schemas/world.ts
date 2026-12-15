import { z } from 'zod';

const gormFields = {
    ID: z.number(),
    CreatedAt: z.string(),
    UpdatedAt: z.string(),
    DeletedAt: z.string().nullish(),
};

export const consoleRecordSchema = z.object({
    ...gormFields,
    clusterName: z.string(),
    levelName: z.string(),
    command: z.string(),
    operator: z.string(),
    success: z.boolean(),
    message: z.string(),
}).loose();

export const spawnSchema = z.object({
    ...gormFields,
    Name: z.string(),
    Role: z.string(),
    Time: z.string(),
    ClusterName: z.string(),
}).loose();

export const connectSchema = z.object({
    ...gormFields,
    Ip: z.string(),
    Name: z.string(),
    KuId: z.string(),
    SteamId: z.string(),
    Time: z.string(),
    ClusterName: z.string(),
    SessionFile: z.string(),
}).loose();

export const worldProcessStatsSchema = z.object({
    cpuUage: z.string().default(''),
    memUage: z.string().default(''),
    VSZ: z.string().default(''),
    RSS: z.string().default(''),
}).loose();

export const levelOverviewSchema = z.object({
    uuid: z.string(),
    name: z.string(),
    isMaster: z.boolean(),
    running: z.boolean(),
    ps: worldProcessStatsSchema.default({ cpuUage: '', memUage: '', VSZ: '', RSS: '' }),
    error: z.string().optional(),
}).loose();

export const worldOverviewSchema = z.object({
    clusterName: z.string(),
    levels: z.array(levelOverviewSchema),
    recentConsole: z.array(consoleRecordSchema),
    recentSpawns: z.array(spawnSchema),
    recentConnects: z.array(connectSchema),
}).loose();

export type ConsoleRecord = z.infer<typeof consoleRecordSchema>;
export type Spawn = z.infer<typeof spawnSchema>;
export type Connect = z.infer<typeof connectSchema>;
export type WorldProcessStats = z.infer<typeof worldProcessStatsSchema>;
export type LevelOverview = z.infer<typeof levelOverviewSchema>;
export type WorldOverview = z.infer<typeof worldOverviewSchema>;

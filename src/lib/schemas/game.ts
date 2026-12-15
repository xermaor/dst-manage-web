import { z } from 'zod';

const statNumber = z.coerce.number();

export const processStatSchema = z.object({
    RSS: statNumber.optional(),
    VSZ: statNumber.optional(),
    memUage: statNumber.optional(),
    cpuUage: statNumber.optional(),
    elapsed: statNumber.optional(),
}).loose();

export const levelStatusSchema = z.object({
    uuid: z.string(),
    levelName: z.string(),
    status: z.boolean(),
    isMaster: z.boolean().optional(),
    runVersion: z.number().optional(),
    leveldataoverride: z.string().nullish(),
    modoverrides: z.string().nullish(),
    Ps: processStatSchema.optional(),
    ps: processStatSchema.optional(),
    serverIni: z.record(z.string(), z.unknown()).optional(),
}).loose();

export const levelStatusListSchema = z.array(levelStatusSchema);

export const levelDataSchema = z.object({
    levelName: z.string(),
    uuid: z.string().optional(),
    leveldataoverride: z.string().optional(),
    modoverrides: z.string().optional(),
    server_ini: z.record(z.string(), z.unknown()).optional(),
}).loose();

export const levelDataListSchema = z.array(levelDataSchema);

export const levelActionSchema = z.object({
    levelName: z.string().min(1, '世界名称不能为空'),
    enabled: z.boolean(),
});

export const commandPayloadSchema = z.object({
    levelName: z.string().min(1),
    command: z.string().min(1, '命令不能为空'),
});

export const nameListSchema = z.array(z.string());

export const clusterIniSchema = z.object({
    cluster_name: z.string().optional(),
    cluster_description: z.string().optional(),
    game_mode: z.string().optional(),
    customization_mode: z.string().optional(),
    max_players: z.number().optional(),
    cluster_password: z.string().optional(),
    cluster_token: z.string().optional(),
    pvp: z.boolean().optional(),
    vote_enabled: z.boolean().optional(),
    pause_when_nobody: z.boolean().optional(),
    console_enabled: z.boolean().optional(),
    whitelist_slots: z.number().optional(),
    tick_rate: z.number().optional(),
    offline_cluster: z.boolean().optional(),
    lan_only_cluster: z.boolean().optional(),
    max_snapshots: z.number().optional(),
    cluster_language: z.string().optional(),
    shard_enabled: z.boolean().optional(),
    bind_ip: z.string().optional(),
    master_ip: z.string().optional(),
    master_port: z.number().optional(),
    cluster_key: z.string().optional(),
    steam_group_id: z.string().optional(),
    steam_group_only: z.boolean().optional(),
    steam_group_admins: z.boolean().optional(),
}).loose();

export const clusterIniResponseSchema = z.object({
    cluster: clusterIniSchema,
    token: z.string().optional(),
});

export type LevelStatus = z.infer<typeof levelStatusSchema>;
export type LevelData = z.infer<typeof levelDataSchema>;
export type ClusterIni = z.infer<typeof clusterIniSchema>;

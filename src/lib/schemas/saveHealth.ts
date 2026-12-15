import { z } from 'zod';

export const levelReportSchema = z.object({
    uuid: z.string(),
    name: z.string(),
    dirExists: z.boolean(),
    serverIni: z.boolean(),
    modoverrides: z.boolean(),
    leveldataoverride: z.boolean(),
    sessionDir: z.boolean(),
}).loose();

export const saveHealthReportSchema = z.object({
    clusterName: z.string(),
    clusterDir: z.string(),
    healthy: z.boolean(),
    checkedAt: z.string(),
    hasClusterIni: z.boolean(),
    hasToken: z.boolean(),
    hasLevelJSON: z.boolean(),
    hasModSetup: z.boolean(),
    levels: z.array(levelReportSchema),
    issues: z.array(z.string()),
    warnings: z.array(z.string()),
}).loose();

export type LevelReport = z.infer<typeof levelReportSchema>;
export type SaveHealthReport = z.infer<typeof saveHealthReportSchema>;

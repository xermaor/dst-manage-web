import { z } from 'zod';

export const backupItemSchema = z.object({
    fileName: z.string(),
    fileSize: z.number().optional().default(0),
    createTime: z.number().optional().default(0),
    key: z.number().optional(),
}).loose();

export const backupListSchema = z.array(backupItemSchema);

export const backupSnapshotSettingSchema = z.object({
    enable: z.union([z.boolean(), z.number()]).optional(),
    isCSave: z.union([z.boolean(), z.number()]).optional(),
    interval: z.number().optional(),
    maxSnapshots: z.number().optional(),
}).loose();

export type BackupItem = z.infer<typeof backupItemSchema>;
export type BackupSnapshotSetting = z.infer<typeof backupSnapshotSettingSchema>;

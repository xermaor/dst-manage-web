import { z } from 'zod';
import { pageResultSchema } from './common';

export const playerLogRecordSchema = z.object({
    ID: z.union([z.string(), z.number()]),
    name: z.string().default(''),
    role: z.string().default(''),
    kuId: z.string().default(''),
    steamId: z.string().default(''),
    CreatedAt: z.string().default(''),
    ip: z.string().default(''),
    action: z.string().default(''),
    actionDesc: z.string().default(''),
}).loose();

export const playerLogPageSchema = pageResultSchema(playerLogRecordSchema);

export const playerLogQuerySchema = z.object({
    current: z.number().int().min(1).optional(),
    pageSize: z.number().int().min(1).max(200).optional(),
    name: z.string().optional(),
    role: z.string().optional(),
    kuId: z.string().optional(),
    steamId: z.string().optional(),
    action: z.string().optional(),
    ip: z.string().optional(),
});

export type PlayerLogRecord = z.infer<typeof playerLogRecordSchema>;
export type PlayerLogPage = z.infer<typeof playerLogPageSchema>;
export type PlayerLogQuery = z.infer<typeof playerLogQuerySchema>;

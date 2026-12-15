import { z } from 'zod';

const dbDiagnosticsSchema = z.object({
    open: z.coerce.number().default(0),
    inUse: z.coerce.number().default(0),
    idle: z.coerce.number().default(0),
    waitCount: z.coerce.number().default(0),
    maxOpen: z.coerce.number().default(0),
}).loose();

export const systemDiagnosticsSchema = z.object({
    version: z.string().default(''),
    goVersion: z.string().default(''),
    goroutines: z.coerce.number().default(0),
    checkedAt: z.string().default(''),
    dataDir: z.string().optional(),
    bindAddress: z.string().optional(),
    port: z.coerce.number().optional(),
    db: dbDiagnosticsSchema.optional(),
    collectorRunning: z.boolean().default(false),
    scheduleRunning: z.boolean().default(false),
    activeLeases: z.record(z.string(), z.string()).optional(),
}).loose();

export type SystemDiagnostics = z.infer<typeof systemDiagnosticsSchema>;

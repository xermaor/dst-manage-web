import { z } from 'zod';

export const jobStatusSchema = z.enum([
    'pending',
    'running',
    'cancelling',
    'succeeded',
    'failed',
    'cancelled',
    'interrupted',
]);

export const jobSchema = z
    .object({
        id: z.number(),
        kind: z.string(),
        clusterName: z.string().nullish(),
        target: z.string().nullish(),
        targetId: z.string().nullish(),
        installationId: z.string().nullish(),
        operator: z.string().nullish(),
        status: jobStatusSchema,
        progress: z.number(),
        message: z.string().nullish(),
        error: z.string().nullish(),
        errorCode: z.string().nullish(),
        stage: z.string().nullish(),
        detail: z.unknown().optional(),
        currentBytes: z.number(),
        totalBytes: z.number(),
        cancelable: z.boolean(),
        result: z.unknown(),
        startedAt: z.string().nullable(),
        finishedAt: z.string().nullable(),
        createdAt: z.string().nullish(),
    })
    .loose();

export type JobStatus = z.infer<typeof jobStatusSchema>;
export type Job = z.infer<typeof jobSchema>;

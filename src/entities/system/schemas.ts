import { z } from 'zod';

export const systemVersionSchema = z
    .object({
        version: z.string(),
    })
    .loose();

export const healthSchema = z
    .object({
        status: z.string(),
    })
    .loose();

export type SystemVersion = z.infer<typeof systemVersionSchema>;
export type Health = z.infer<typeof healthSchema>;

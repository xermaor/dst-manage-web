import { z } from 'zod';

export const containerInfoSchema = z.object({
    name: z.string(),
    image: z.string(),
    state: z.string(),
    status: z.string(),
    cluster: z.string(),
    level: z.string(),
}).loose();

export const containerStatusSchema = z.object({
    available: z.boolean(),
    reason: z.string().optional(),
    engineVersion: z.string().optional(),
    containers: z.array(containerInfoSchema).default([]),
}).loose();

export type ContainerInfo = z.infer<typeof containerInfoSchema>;
export type ContainerStatus = z.infer<typeof containerStatusSchema>;
export type ContainerAction = 'start' | 'stop' | 'restart';

import { z } from 'zod';

export const systemInfoSchema = z.object({
    cpu: z.object({
        cpuUsedPercent: z.number().default(0),
        cpuPercent: z.array(z.number()).default([]),
        cores: z.number().default(0),
    }).optional(),
    mem: z.object({
        total: z.number().default(0),
        usedPercent: z.number().default(0),
        used: z.number().default(0),
        available: z.number().default(0),
    }).optional(),
    disk: z.object({
        devices: z.array(z.object({
            total: z.number().default(0),
            usage: z.number().default(0),
        }).loose()).default([]),
    }).optional(),
    host: z.object({
        os: z.string().optional(),
        kernelArch: z.string().optional(),
        platform: z.string().optional(),
    }).optional(),
    panelMemUsage: z.number().optional(),
}).loose();

export const modSummarySchema = z.object({
    modid: z.union([z.string(), z.number()]).optional(),
    name: z.string().optional(),
    description: z.string().optional(),
    author: z.string().optional(),
}).loose();

export const modListSchema = z.array(modSummarySchema);

export type SystemInfo = z.infer<typeof systemInfoSchema>;
export type ModSummary = z.infer<typeof modSummarySchema>;

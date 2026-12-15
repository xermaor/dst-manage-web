import { z } from 'zod';

export const activePlayerSeriesSchema = z.object({
    x: z.array(z.union([z.string(), z.number()])).default([]),
    y1: z.array(z.number()).default([]),
    y2: z.array(z.number()).default([]),
});

export const topNActiveItemSchema = z.object({
    name: z.string(),
    count: z.number(),
    kuId: z.string().optional(),
}).loose();

export const roleRateItemSchema = z.object({
    role: z.string(),
    count: z.number(),
});

export const regenerateItemSchema = z.object({
    CreatedAt: z.string(),
}).loose();

export const activePlayerResponseSchema = z.object({
    data: activePlayerSeriesSchema,
});

export type ActivePlayerSeries = z.infer<typeof activePlayerSeriesSchema>;
export type RoleRateItem = z.infer<typeof roleRateItemSchema>;

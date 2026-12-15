import { z } from 'zod';

export interface InventoryItem {
    slot: string;
    prefab: string;
    name?: string;
    count?: number;
    metrics?: Record<string, unknown>;
    contents?: InventoryItem[];
}

export const inventoryItemSchema: z.ZodType<InventoryItem> = z.object({
    slot: z.string(),
    prefab: z.string(),
    name: z.string().optional(),
    count: z.number().optional(),
    metrics: z.record(z.string(), z.unknown()).optional(),
    contents: z.array(z.lazy(() => inventoryItemSchema)).optional(),
}).loose();

export const playerInventoryResultSchema = z.object({
    playerId: z.string(),
    levelName: z.string(),
    sessionId: z.string(),
    fileName: z.string(),
    capturedAt: z.string(),
    character: z.string().optional(),
    equipment: z.array(inventoryItemSchema),
    inventory: z.array(inventoryItemSchema),
    activeItem: inventoryItemSchema.optional(),
    warnings: z.array(z.string()),
    partial: z.boolean(),
    source: z.string(),
}).loose();

export type PlayerInventoryResult = z.infer<typeof playerInventoryResultSchema>;

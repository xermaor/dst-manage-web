import { z } from 'zod';

export const modCatalogEntrySchema = z.object({
    modId: z.string(),
    name: z.string().default(''),
    category: z.string().optional().default(''),
    description: z.string().optional().default(''),
    tags: z.array(z.string()).optional().default([]),
    version: z.string().optional(),
    author: z.string().optional(),
    installed: z.boolean().optional().default(false),
    updateAvailable: z.boolean().optional().default(false),
    source: z.string().optional().default(''),
}).loose();

export const modCatalogResultSchema = z.object({
    entries: z.array(modCatalogEntrySchema).default([]),
    warnings: z.array(z.string()).optional().default([]),
    generatedAt: z.string().optional().default(''),
}).loose();

export const modCatalogInstallResultSchema = z.object({
    modId: z.string(),
    name: z.string().optional().default(''),
    installed: z.boolean().optional().default(true),
}).loose();

export type ModCatalogEntry = z.infer<typeof modCatalogEntrySchema>;
export type ModCatalogResult = z.infer<typeof modCatalogResultSchema>;
export type ModCatalogInstallResult = z.infer<typeof modCatalogInstallResultSchema>;

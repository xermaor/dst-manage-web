import { z } from 'zod';

export const patchFieldSchema = z.object({
    key: z.string(),
    group: z.string().optional(),
    type: z.enum(['bool', 'number', 'text', 'select']).or(z.string()),
    label: z.string(),
    default: z.string(),
    description: z.string().optional(),
    category: z.string().optional(),
    recommended: z.boolean().optional(),
    placement: z.string().optional(),
    min: z.number().optional(),
    max: z.number().optional(),
    options: z.array(z.object({ value: z.string(), label: z.string() })).optional(),
    readonly: z.boolean().optional(),
    secret: z.boolean().optional(),
    omit_if_empty: z.boolean().optional(),
}).loose();

export const patchProcessSchema = z.object({
    pid: z.number(),
    shard: z.string(),
    loaded: z.boolean(),
});

export const patchStatusSchema = z.object({
    supported: z.boolean(),
    reason: z.string().default(''),
    installed: z.boolean(),
    enabled: z.boolean(),
    managed: z.boolean().optional(),
    version: z.string().default(''),
    directory: z.string().default(''),
    bin: z.number(),
    config: z.string().default(''),
    default_config: z.string().default(''),
    default_version: z.string().default(''),
    metadata_source: z.enum(['patch', 'none']).or(z.string()),
    aliases: z.record(z.string(), z.string()).nullable().optional(),
    cpu_config: z.string().default(''),
    config_error: z.string().default(''),
    config_exists: z.boolean(),
    process_error: z.string().default(''),
    schema: z.array(patchFieldSchema).default([]),
    processes: z.array(patchProcessSchema).default([]),
}).loose();

export type PatchStatus = z.infer<typeof patchStatusSchema>;
export type PatchField = z.infer<typeof patchFieldSchema>;

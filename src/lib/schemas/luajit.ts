import { z } from 'zod';

function stringValue(fallback = '') {
    return z
        .union([z.string(), z.null()])
        .optional()
        .transform((value) => value ?? fallback);
}

function booleanValue(fallback = false) {
    return z
        .union([z.boolean(), z.null()])
        .optional()
        .transform((value) => value ?? fallback);
}

const dateValueSchema = z
    .union([z.string(), z.date(), z.null()])
    .optional()
    .transform((value) => {
        if (value === undefined || value === null) return null;
        return value instanceof Date ? value.toISOString() : value;
    });

export const luaJitStatusSchema = z.object({
    supported: booleanValue(false),
    reason: stringValue(''),
    installed: booleanValue(false),
    version: stringValue(''),
    directory: stringValue(''),
    files: z.array(z.string()).default([]),
    installedAt: dateValueSchema,
    bin: z.coerce.number().default(0),
    mode: stringValue(''),
}).loose();

export type LuaJitStatus = z.infer<typeof luaJitStatusSchema>;

export const luaJitReleaseSchema = z.object({
    id: stringValue(''),
    version: stringValue(''),
    channel: stringValue(''),
    url: z.union([z.string(), z.null()]).optional().transform((value) => value ?? undefined),
    sha256: stringValue(''),
    size: z.coerce.number().default(0),
    cached: booleanValue(false),
    source: z.union([z.string(), z.null()]).optional().transform((value) => value ?? undefined),
}).loose();

export type LuaJitRelease = z.infer<typeof luaJitReleaseSchema>;

export const luaJitReleaseListSchema = z.array(luaJitReleaseSchema);

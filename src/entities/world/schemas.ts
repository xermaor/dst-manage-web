import { z } from 'zod';

const finiteNumber = (fallback = 0) =>
    z.preprocess((value) => {
        if (typeof value === 'string' && value.trim() !== '') {
            const parsed = Number(value);
            return Number.isFinite(parsed) ? parsed : value;
        }
        return value;
    }, z.number().finite().catch(fallback));

const stringValue = (fallback = '') => z.string().catch(fallback);
const booleanValue = (fallback = false) => z.boolean().catch(fallback);

function tolerantArray<T extends z.ZodTypeAny>(schema: T, fallback: z.infer<T>[] = []) {
    return z
        .array(z.unknown())
        .catch([])
        .transform((items) => {
            const out: z.infer<T>[] = [];
            for (const item of items) {
                const parsed = schema.safeParse(item);
                if (parsed.success) out.push(parsed.data);
            }
            return out.length > 0 ? out : fallback;
        });
}

/** A configured DST world (level/shard). */
export const worldSchema = z
    .object({
        uuid: stringValue(''),
        name: stringValue(''),
        isMaster: booleanValue(false),
        running: booleanValue(false),
        status: stringValue('stopped'),
        port: finiteNumber(0),
        playersOnline: finiteNumber(0),
        modsEnabled: finiteNumber(0),
        runtimeMode: stringValue('game'),
        lastRuntimeMode: stringValue(''),
        actualMode: z.string().nullish().catch(null).transform((value) => value ?? null),
        exists: booleanValue(true),
    })
    .loose();

export const worldListSchema = z
    .object({
        items: tolerantArray(worldSchema),
    })
    .loose();

/** Raw config files plus their optimistic-concurrency version. */
export const worldConfigSchema = z
    .object({
        etag: stringValue(''),
        serverIni: stringValue(''),
        levelDataOverride: stringValue(''),
        modOverrides: stringValue(''),
    })
    .loose();

export const worldConfigUpdateResponseSchema = z
    .object({
        config: worldConfigSchema,
        etag: stringValue(''),
        diff: tolerantArray(z.string()),
    })
    .loose()
    .transform((value) => ({
        ...value,
        config: {
            ...value.config,
            etag: value.config.etag || value.etag,
        },
    }));

export const issueSchema = z
    .object({
        code: stringValue(''),
        message: stringValue(''),
    })
    .loose();

export const preflightSchema = z
    .object({
        world: worldSchema,
        action: stringValue(''),
        running: booleanValue(false),
        canProceed: booleanValue(true),
        backupRecommended: booleanValue(false),
        blockers: tolerantArray(issueSchema),
        warnings: tolerantArray(issueSchema),
    })
    .loose();

export const templateSchema = z
    .object({
        name: stringValue(''),
        path: stringValue(''),
        isMaster: booleanValue(false),
        canApply: booleanValue(false),
        description: stringValue(''),
    })
    .loose();

export const templateListSchema = z
    .object({
        items: tolerantArray(templateSchema),
    })
    .loose();

export const saveSummarySchema = z
    .object({
        worldUuid: stringValue(''),
        dirExists: booleanValue(false),
        saveFiles: finiteNumber(0),
        backups: finiteNumber(0),
        sizeBytes: finiteNumber(0),
    })
    .loose();

export const logTailSchema = z
    .object({
        worldUuid: stringValue(''),
        path: z.string().nullish().catch(''),
        lines: tolerantArray(z.string()),
        totalBytes: finiteNumber(0),
        updatedAt: z.string().nullish().catch(null),
    })
    .loose();

export const consoleResultSchema = z
    .object({
        worldUuid: stringValue(''),
        command: stringValue(''),
        success: booleanValue(false),
        message: stringValue(''),
        recordedAt: stringValue(''),
    })
    .loose();

export const jobAcceptedSchema = z
    .object({
        jobId: finiteNumber(0),
        job: z.unknown().optional(),
    })
    .loose();

export type World = z.infer<typeof worldSchema>;
export type WorldConfig = z.infer<typeof worldConfigSchema>;
export type WorldConfigUpdateResponse = z.infer<typeof worldConfigUpdateResponseSchema>;
export type Issue = z.infer<typeof issueSchema>;
export type Preflight = z.infer<typeof preflightSchema>;
export type Template = z.infer<typeof templateSchema>;
export type SaveSummary = z.infer<typeof saveSummarySchema>;
export type LogTail = z.infer<typeof logTailSchema>;
export type ConsoleResult = z.infer<typeof consoleResultSchema>;
export type JobAccepted = z.infer<typeof jobAcceptedSchema>;

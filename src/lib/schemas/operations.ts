import { z } from 'zod';

const idValueSchema = z.union([z.string(), z.number(), z.null()]).optional();

function stringValue(fallback = '') {
    return z
        .union([z.string(), z.null()])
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

const operationJobRawSchema = z.object({
    ID: idValueSchema,
    Id: idValueSchema,
    id: idValueSchema,
    CreatedAt: dateValueSchema,
    createdAt: dateValueSchema,
    UpdatedAt: dateValueSchema,
    updatedAt: dateValueSchema,
    DeletedAt: dateValueSchema,
    deletedAt: dateValueSchema,
    kind: stringValue(''),
    clusterName: stringValue(''),
    target: stringValue(''),
    status: stringValue('pending'),
    progress: z.coerce.number().default(0),
    message: stringValue(''),
    error: stringValue(''),
    result: stringValue(''),
    startedAt: dateValueSchema,
    finishedAt: dateValueSchema,
}).loose();

export const operationJobSchema = operationJobRawSchema.transform((raw) => {
    const rawId = raw.ID ?? raw.id ?? raw.Id;
    const rawCreatedAt = raw.CreatedAt ?? raw.createdAt;
    const rawUpdatedAt = raw.UpdatedAt ?? raw.updatedAt;
    const rawDeletedAt = raw.DeletedAt ?? raw.deletedAt;
    return {
        id: rawId === undefined || rawId === null ? '' : String(rawId),
        createdAt: rawCreatedAt ?? null,
        updatedAt: rawUpdatedAt ?? null,
        deletedAt: rawDeletedAt ?? null,
        kind: raw.kind,
        clusterName: raw.clusterName,
        target: raw.target,
        status: raw.status,
        progress: raw.progress,
        message: raw.message,
        error: raw.error,
        result: raw.result,
        startedAt: raw.startedAt,
        finishedAt: raw.finishedAt,
    };
});

export type OperationJob = z.infer<typeof operationJobSchema>;

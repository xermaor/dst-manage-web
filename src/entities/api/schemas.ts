import { z } from 'zod';

export const envelopeMetaSchema = z
    .object({
        code: z.number(),
        msg: z.string(),
        data: z.unknown(),
        errorCode: z.string().optional(),
        details: z.unknown().optional(),
        requestId: z.string().optional(),
    })
    .loose();

export const apiEnvelopeSchema = <T extends z.ZodTypeAny>(dataSchema: T) =>
    z
        .object({
            code: z.number(),
            msg: z.string(),
            data: dataSchema.nullable(),
            errorCode: z.string().optional(),
            details: z.unknown().optional(),
            requestId: z.string().optional(),
        })
        .loose();

export const pageSchema = <T extends z.ZodTypeAny>(itemSchema: T) =>
    z
        .object({
            items: z.array(itemSchema),
            total: z.number(),
            page: z.number(),
            pageSize: z.number(),
            totalPages: z.number(),
        })
        .loose();

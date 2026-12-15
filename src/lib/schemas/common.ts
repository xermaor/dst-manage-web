import { z } from 'zod';

export const apiEnvelopeSchema = <T extends z.ZodTypeAny>(data: T) =>
    z.object({
        code: z.number(),
        msg: z.string().optional(),
        data: data.nullable().optional(),
    });

export const apiActionEnvelopeSchema = z.object({
    code: z.number(),
    msg: z.string().optional(),
    data: z.unknown().optional(),
});

export const paginationMetaSchema = z.object({
    total: z.number(),
    page: z.number().optional(),
    size: z.number().optional(),
});

export const pageResultSchema = <T extends z.ZodTypeAny>(item: T) =>
    z.object({
        data: z.array(item),
        total: z.number(),
    });

export const looseObjectSchema = z.looseObject({});

export const unknownRecordSchema = z.record(z.string(), z.unknown());

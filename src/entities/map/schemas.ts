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
const nullableDate = z.union([z.string(), z.null()]).catch(null);

/** Map cache state and latest world save metadata. */
export const mapStatusSchema = z
    .object({
        worldUuid: stringValue(''),
        worldName: stringValue(''),
        saveAvailable: booleanValue(false),
        saveUpdatedAt: nullableDate,
        imageAvailable: booleanValue(false),
        imageUpdatedAt: nullableDate,
        stale: booleanValue(false),
        width: finiteNumber(0),
        height: finiteNumber(0),
        sizeBytes: finiteNumber(0),
        imageVersion: stringValue(''),
    })
    .loose();

export const mapRenderAcceptedSchema = z
    .object({
        jobId: finiteNumber(0),
        job: z.unknown().optional(),
    })
    .loose();

export type MapStatus = z.infer<typeof mapStatusSchema>;
export type MapRenderAccepted = z.infer<typeof mapRenderAcceptedSchema>;

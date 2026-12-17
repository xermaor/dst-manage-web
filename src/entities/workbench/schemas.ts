import { z } from 'zod';

const prefabSchema = z
    .object({
        id: z.string().min(1),
        nameZhCN: z.string().catch(''),
        nameEn: z.string().catch(''),
        type: z.string().catch(''),
        imageUrl: z.string().catch(''),
    })
    .loose();

export type WorkbenchPrefab = z.infer<typeof prefabSchema>;

const emptyCatalog: WorkbenchCatalog = {
    gameVersion: '',
    entities: 0,
    illustrated: 0,
    items: [],
};

export const workbenchCatalogSchema = z
    .object({
        gameVersion: z.string().catch(''),
        entities: z.number().catch(0),
        illustrated: z.number().catch(0),
        items: z
            .array(z.unknown())
            .catch([])
            .transform((entries) => {
                const out: WorkbenchPrefab[] = [];
                for (const entry of entries) {
                    const parsed = prefabSchema.safeParse(entry);
                    if (parsed.success) out.push(parsed.data);
                }
                return out;
            }),
    })
    .loose()
    .catch(emptyCatalog);

export type WorkbenchCatalog = z.infer<typeof workbenchCatalogSchema>;

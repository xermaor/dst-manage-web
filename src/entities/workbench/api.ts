import { api, apiAssetUrl } from '../../shared/api/http';
import { workbenchCatalogSchema, type WorkbenchCatalog, type WorkbenchPrefab } from './schemas.ts';

export const workbenchKeys = {
    catalog: ['v2', 'workbench', 'catalog'] as const,
};

export async function fetchWorkbenchCatalog(signal?: AbortSignal): Promise<WorkbenchCatalog> {
    const raw = await api.get<unknown>('/api/v2/workbench/catalog', { signal });
    return workbenchCatalogSchema.parse(raw);
}

export function workbenchArtworkUrl(item: Pick<WorkbenchPrefab, 'imageUrl'>): string | undefined {
    const path = item.imageUrl?.trim();
    if (!path) return undefined;
    return apiAssetUrl(path);
}

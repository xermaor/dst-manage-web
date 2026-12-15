import { apiRequest } from '../../lib/http';
import {
    modCatalogInstallResultSchema,
    modCatalogResultSchema,
    type ModCatalogInstallResult,
    type ModCatalogResult,
} from '../../lib/schemas/modCatalog';

export async function getModCatalog(refresh = false): Promise<ModCatalogResult> {
    return apiRequest(
        {
            method: 'GET',
            url: '/api/mod/catalog',
            params: refresh ? { refresh: 'true' } : undefined,
        },
        modCatalogResultSchema,
    );
}

export async function installCatalogMod(modId: string, lang: string): Promise<ModCatalogInstallResult> {
    return apiRequest(
        {
            method: 'POST',
            url: `/api/mod/catalog/${encodeURIComponent(modId)}/install`,
            params: { lang: lang.includes('zh') ? 'zh' : lang },
        },
        modCatalogInstallResultSchema,
    );
}

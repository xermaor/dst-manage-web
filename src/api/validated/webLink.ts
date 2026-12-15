import { z } from 'zod';
import { apiAction, apiRequest } from '../../lib/http';

export const webLinkSchema = z.object({
    ID: z.union([z.string(), z.number()]).optional(),
    title: z.string(),
    url: z.string(),
    width: z.union([z.string(), z.number()]).optional(),
    height: z.union([z.string(), z.number()]).optional(),
}).loose();

export type WebLinkItem = z.infer<typeof webLinkSchema>;

export async function getWebLinks(): Promise<WebLinkItem[]> {
    return apiRequest({ method: 'GET', url: '/api/web/link' }, z.array(webLinkSchema));
}

export async function addWebLink(webLink: {
    title: string;
    url: string;
    width?: string | number;
    height?: string | number;
}): Promise<void> {
    await apiAction({ method: 'POST', url: '/api/web/link', data: webLink });
}

export async function deleteWebLink(id: number | string): Promise<void> {
    await apiAction({ method: 'DELETE', url: '/api/web/link', params: { ID: id } });
}

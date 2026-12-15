import { z } from 'zod';
import { apiAction, apiRequest, rawRequest } from '../../lib/http';

const modInfoSchema = z.object({
    modid: z.union([z.string(), z.number()]).transform(String),
    name: z.string().default(''),
    img: z.string().optional(),
    update: z.boolean().optional(),
    installed: z.boolean().optional(),
    enable: z.boolean().optional(),
    last_time: z.number().optional(),
    mod_config: z.record(z.string(), z.unknown()).optional(),
}).loose();

export type ModInfo = z.infer<typeof modInfoSchema>;

const workshopVoteSchema = z.object({
    star: z.number().default(0),
    num: z.number().default(0),
}).loose();

const workshopModSchema = z.object({
    id: z.union([z.string(), z.number()]).transform(String),
    name: z.string().default(''),
    author: z.string().nullish(),
    img: z.string().optional(),
    sub: z.number().optional(),
    time: z.number().default(0),
    vote: workshopVoteSchema.nullish(),
    favorited: z.number().optional(),
    favorite: z.number().optional(),
}).loose();

const workshopSearchPageSchema = z.object({
    data: z.array(workshopModSchema),
    page: z.number().default(1),
    size: z.number().default(10),
    total: z.number().default(0),
}).loose();

const ugcWorkshopSchema = z.object({
    img: z.string().default(''),
    name: z.string().default(''),
    workshopId: z.string().default(''),
    timeupdated: z.number().default(0),
    timelast: z.number().default(0),
}).loose();

function normalizeLang(lang: string): string {
    return lang.includes('zh') ? 'zh' : lang;
}

export async function getMyMods(): Promise<ModInfo[]> {
    return apiRequest({ method: 'GET', url: '/api/mod' }, z.array(modInfoSchema));
}

export async function searchMods(
    lang: string,
    text: string,
    page: number | string,
    size: number | string,
    sort = 'hot',
) {
    return apiRequest(
        {
            method: 'GET',
            url: '/api/mod/search',
            params: { text, page, size, sort, lang: normalizeLang(lang) },
        },
        workshopSearchPageSchema,
    );
}

export async function getModInfo(lang: string, modId: string): Promise<ModInfo> {
    return apiRequest(
        {
            method: 'GET',
            url: `/api/mod/${encodeURIComponent(modId)}`,
            params: { lang: normalizeLang(lang) },
            timeout: 600000,
        },
        modInfoSchema,
    );
}

export async function deleteMod(modId: string): Promise<void> {
    await apiAction({ method: 'DELETE', url: `/api/mod/${encodeURIComponent(modId)}` });
}

export async function deleteSetupWorkshop(): Promise<void> {
    await apiAction({ method: 'DELETE', url: '/api/mod/setup/workshop' });
}

export async function updateMod(lang: string, modId: string): Promise<ModInfo> {
    return apiRequest(
        {
            method: 'PUT',
            url: `/api/mod/${encodeURIComponent(modId)}`,
            params: { lang: normalizeLang(lang) },
            data: {},
        },
        modInfoSchema,
    );
}

export async function updateAllModInfos(lang: string): Promise<void> {
    await apiAction({
        method: 'PUT',
        url: '/api/mod/modinfo',
        params: { lang: normalizeLang(lang) },
    });
}

export async function getModInfoFile(modId: string) {
    return apiRequest(
        { method: 'GET', url: `/api/mod/modinfo/${encodeURIComponent(modId)}` },
        z.record(z.string(), z.unknown()),
    );
}

export async function addModInfoFile(data: { workshopId: string; modinfo?: string }): Promise<void> {
    await apiAction({ method: 'POST', url: '/api/mod/modinfo/file', data });
}

export async function getUgcModAcf(levelName: string) {
    return apiRequest(
        { method: 'GET', url: '/api/mod/ugc/acf', params: { levelName } },
        z.array(ugcWorkshopSchema),
    );
}

export async function deleteUgcModAcfFile(levelName: string, workshopId: string): Promise<void> {
    await apiAction({
        method: 'DELETE',
        url: '/api/mod/ugc',
        params: { levelName, workshopId },
    });
}

export const modCommandIndexSchema = z.array(z.object({
    name: z.string(),
    desc: z.string().default(''),
    image: z.string().default(''),
    file: z.string(),
}).loose());

export async function getModCommandIndex(): Promise<string> {
    return rawRequest(
        { method: 'GET', url: '/api/dst-static/dst-mod-command/index.json', responseType: 'text' },
        z.string(),
    );
}

export async function getModCommandFile(filename: string): Promise<string> {
    return rawRequest(
        {
            method: 'GET',
            url: `/api/dst-static/dst-mod-command/${encodeURIComponent(filename)}`,
            responseType: 'text',
        },
        z.string(),
    );
}

export type ModCommandItem = z.infer<typeof modCommandIndexSchema>[number];

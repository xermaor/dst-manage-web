import { z } from 'zod';
import { parseWithSchema, rawRequest } from '../../lib/http';

export interface DstHomeListParams {
    name?: string;
    current?: number;
    pageSize?: number;
    mod?: number | string;
    password?: number | string;
    sort_way?: number | string;
    world?: number | string;
    pvp?: number | string;
    sort_type?: string;
    search_type?: number;
    search_content?: string;
    page?: number;
    paginate?: number;
    [key: string]: unknown;
}

export interface DstHomeDetailParams {
    rowId: number | string;
    region: string;
}

const lobbyListBodySchema = z.object({
    successinfo: z.object({
        fields: z.array(z.string()),
        data: z.array(z.array(z.unknown())),
        total_count: z.number().optional(),
        total: z.number().default(0),
        per_page: z.number().optional(),
        current_page: z.number().optional(),
        last_page: z.number().optional(),
        fetch_time_delta: z.number().optional(),
    }).loose(),
}).loose();

const lobbyRawSchema = z.union([z.string(), z.record(z.string(), z.unknown())]);

function toLobbyObject(raw: string | Record<string, unknown>): unknown {
    return typeof raw === 'string' ? JSON.parse(raw) : raw;
}

export async function dstHomeListApi(params: DstHomeListParams) {
    const payload = {
        sort_type: 'connected',
        sort_way: 1,
        search_type: 1,
        mod: -1,
        pvp: -1,
        password: -1,
        world: -1,
        search_content: params.name,
        page: params.current,
        paginate: 10,
        ...params,
    };
    const body: Record<string, unknown> = { ...payload };
    for (const key of ['mod', 'password', 'sort_way', 'world', 'pvp'] as const) {
        if (body[key] !== undefined) body[key] = Number.parseInt(String(body[key]), 10);
    }

    const raw = await rawRequest(
        {
            method: 'POST',
            url: '/api/dst/home/server',
            data: body,
            headers: { 'X-Requested-With': 'XMLHttpRequest' },
        },
        lobbyRawSchema,
    );
    const parsed = parseWithSchema(lobbyListBodySchema, toLobbyObject(raw), 'POST /api/dst/home/server');
    const { fields, data, ...meta } = parsed.successinfo;
    const homelist = data.map((value) => {
        const info: Record<string, unknown> = {};
        fields.forEach((key, index) => {
            info[key] = value[index];
        });
        return info;
    });
    return { data: homelist, ...meta };
}

export async function dstHomeDetailApi(params: DstHomeDetailParams): Promise<string> {
    const raw = await rawRequest(
        {
            method: 'POST',
            url: '/api/dst/home/server/detail',
            data: { rowId: params.rowId, region: params.region },
            headers: { 'X-Requested-With': 'XMLHttpRequest' },
        },
        lobbyRawSchema,
    );
    return typeof raw === 'string' ? raw : JSON.stringify(raw);
}

import { http } from "../utils/http";

const dstHomeServerListUrl = "/api/dst/home/server"
const dstHomeServerDetailUrl = "/api/dst/home/server/detail"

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

export interface DstHomeListQuery {
    current?: number;
    pageSize?: number;
    [key: string]: string | number | boolean | undefined;
}

async function getHomeListApi(params: DstHomeListParams) {
    // const url = '/dst/index/serverlist/getserverlist.html'
    const  _payload = {}; void _payload;
    if (params.mod !== undefined) {
        params.mod = parseInt(String(params.mod), 10)
    }
    if (params.password !== undefined) {
        params.password = parseInt(String(params.password), 10)
    }
    if (params.sort_way !== undefined) {
        params.sort_way = parseInt(String(params.sort_way), 10)
    }
    if (params.world !== undefined) {
        params.world = parseInt(String(params.world), 10)
    }

    const response = await http.post(dstHomeServerListUrl, {
        ...
            {
                sort_type: 'connected',
                sort_way: 1,
                search_type: 1,
                mod: -1,
                pvp: -1,
                password: -1,
                world: -1,
                search_content: params.name,
                page: params.current,
                paginate: 10, ...params
            }
    }, {
        headers: {
            'X-Requested-With': 'XMLHttpRequest'
        }
    })
    return response.data
}

export async function dstHomeListApi(params: DstHomeListParams) {
    const response = await getHomeListApi(params)
    const responseData = JSON.parse(response)
    const fields = responseData.successinfo.fields
    const data = responseData.successinfo.data

    const homelist = data.map((value: unknown[]) => {
        const info: Record<string, unknown> = {}
        fields.map((key: string, index: number) => {
            info[key] = value[index]
            return key
        })
        return info
    })
    const temp = {
        data: homelist,
        total_count: responseData.successinfo.total_count,
        total: responseData.successinfo.total,
        per_page: responseData.successinfo.per_page,
        current_page: responseData.successinfo.current_page,
        last_page: responseData.successinfo.last_page,
        fetch_time_delta: responseData.successinfo.fetch_time_delta
    }

    return temp
}

export async function dstHomeDetailApi(params: DstHomeDetailParams) {
    // const url = '/dst/index/serverlist/getserverdetail.html'

    const response = await http.post(dstHomeServerDetailUrl, {
        rowId: params.rowId,
        region: params.region
    }, {
        headers: {
            'X-Requested-With': 'XMLHttpRequest'
        }
    })
    return response.data
}



export async function dstHomeListApi2(params: DstHomeListQuery) {

    const params2 = new URLSearchParams();

    // 遍历对象的属性并添加到URLSearchParams对象中
    // eslint-disable-next-line no-restricted-syntax
    for (const key in params) {
        // eslint-disable-next-line no-prototype-builtins
        if (params.hasOwnProperty(key) && params[key] !== undefined) {
            params2.append(key, String(params[key]));
        }
    }

    
    const url = `/api/dst/home/server2?${params2.toString()}`
    const response = await http.get(url)

    return response.data
}

export async function dstHomeDetailApi2(rowId: number | string) {
    const url = `/api/dst/home/server/detail2?rowId=${rowId}`
    const response = await http.get(url)

    return response.data
}

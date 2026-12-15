import { http } from "../utils/http";

export interface PlayerLogParams {
    current?: number;
    pageSize?: number;
    name?: string;
    role?: string;
    kuId?: string;
    steamId?: string;
    action?: string;
    ip?: string;
}

export interface DeleteLogsPayload {
    ids: unknown[];
}

async function logPage(name: string | undefined, page: number | string, size: number | string) {
    let url
    if (name === undefined || name === null || name === '') {
        url = `/api/player/log?page=${page}&size=${size}`
    } else {
        url = `/api/player/log?page=${page}&size=${size}&name=${name}`
    }
    
    // const url = `/api/statistics/top/active?N=${N}&startDate=${startDate}&endDate=${endDate}`
    const response = await http.get(url)
    return response.data
}

async function getPlayerLog(cluster: string | undefined,paramsData: PlayerLogParams) {

    const params = {
        page: paramsData.current,
        size: paramsData.pageSize,
        name: paramsData.name,
        role: paramsData.role,
        kuId: paramsData.kuId,
        steamId: paramsData.steamId,
        action: paramsData.action,
        ip: paramsData.ip,
    };

    const filteredParams: Record<string, string | number> = {};
    Object.entries(params).forEach(([key, value]: [string, string | number | undefined]) => {
        if (value !== null && value !== undefined && value !== '') {
            filteredParams[key] = value;
        }
    });

    const queryString = Object.keys(filteredParams)
        .map((key: string) => `${encodeURIComponent(key)}=${encodeURIComponent(filteredParams[key])}`)
        .join('&');

    const url = `/api/player/log?${queryString}`;
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function deleteLogs(cluster: string | undefined, data: DeleteLogsPayload) {
    const url  = `/api/player/log/delete`
    const response = await http.post(url, data,{
        timeout: 1000 * 60 * 30,
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

export {
    logPage,
    getPlayerLog,
    deleteLogs
}
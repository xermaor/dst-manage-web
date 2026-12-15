import {http} from "../utils/http";

export interface JobTaskPayload {
    date?: string;
    cron?: string;
    category: string;
    levelName: string;
    uuid?: string;
    comment?: string;
    announcement?: string;
    sleep?: number;
    times?: number;
}

export async function getTaskServerTime(signal: AbortSignal) {
    const {data} = await http.get('/api/task/time', {signal, timeout: 5000});
    if (!Number.isSafeInteger(data?.unixMs)) throw new Error('Invalid server time');
    return data.unixMs;
}

async function getJobTaskListApi(cluster: string | undefined) {
    const url = '/api/task'
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function addJobTaskApi(cluster: string | undefined, jobTask: JobTaskPayload) {
    const url = '/api/task'
    const response = await http.post(url,jobTask,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function deleteJobTaskApi(cluster: string | undefined, jobId: number | string) {
    const url = `/api/task?jobId=${jobId}`
    const response = await http.delete(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

export {
    getJobTaskListApi,
    addJobTaskApi,
    deleteJobTaskApi
}
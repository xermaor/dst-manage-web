import {http} from "../utils/http";

export async function getTaskServerTime(signal: any) {
    const {data} = await http.get('/api/task/time', {signal, timeout: 5000});
    if (!Number.isSafeInteger(data?.unixMs)) throw new Error('Invalid server time');
    return data.unixMs;
}

async function getJobTaskListApi(cluster: any) {
    const url = '/api/task'
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function addJobTaskApi(cluster: any, jobTask: any) {
    const url = '/api/task'
    const response = await http.post(url,jobTask,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function deleteJobTaskApi(cluster: any, jobId: any) {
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
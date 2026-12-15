import {http} from "../utils/http";

async function getUserInfoApi(cluster: any) {
    const url = '/api/user'
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function updateUserApi(cluster: any, data: any) {
    const url = `/api/user`
    const response = await http.post(url,data,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

export {
    getUserInfoApi,
    updateUserApi,
}
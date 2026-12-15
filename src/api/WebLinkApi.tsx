import {http} from "../utils/http";

export interface WebLinkItem {
    ID?: number | string;
    title: string;
    url: string;
    width?: number | string;
    height?: number | string;
}

async function getWebLinkListApi(cluster: string | undefined) {
    const url = '/api/web/link'
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function addWebLinkApi(cluster: string | undefined, webLink: WebLinkItem) {
    const url = '/api/web/link'
    const response = await http.post(url,webLink,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function deleteWebLinkApi(cluster: string | undefined, ID: number | string) {
    const url = `/api/web/link?ID=${ID}`
    const response = await http.delete(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

export {
    getWebLinkListApi,
    addWebLinkApi,
    deleteWebLinkApi
}
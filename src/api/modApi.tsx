import { http } from "../utils/http";

async function searchMod(lang: string, cluster: string | undefined, text: string, page: number | string, size: number | string, sort: string = 'hot') {
    const response = await http.get('/api/mod/search', {
        params: {
            text,
            page,
            size,
            sort,
            lang: lang.includes('zh') ? 'zh' : lang,
        },
        headers: {
            'Cluster': cluster,
        },
    })
    return response.data
}

async function getModInfo(lang: string,cluster: string | undefined,modId: string) {
    if (lang.includes('zh')) {
        lang = 'zh'
    }
    const url = `/api/mod/${modId}?lang=${lang}`
    const response = await http.get(url,{
        timeout: 1000*60*10,
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function deleteModInfo(cluster: string | undefined,modId: string) {
    const url = `/api/mod/${modId}`
    const response = await http.delete(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function getMyModInfoList(cluster: string | undefined) {
    const url = '/api/mod'
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function deleteStepupWorkshopApi(cluster: string | undefined) {
    const url = '/api/mod/setup/workshop'
    const response = await http.delete(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}
async function updateModinfosApi(lang: string) {
    if (lang.includes('zh')) {
        lang = 'zh'
    }
    const url = `/api/mod/modinfo?lang=${lang}`
    const response = await http.put(url)
    return response.data
}


async function getModInfoFileApi(cluster: string | undefined,modId: string) {
    const url = `/api/mod/modinfo/${modId}`
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function updateModApi(cluster: string | undefined,modId: string, lang: string) {
    if (lang.includes('zh')) {
        lang = 'zh'
    }
    const url = `/api/mod/${modId}?lang=${lang}`
    const response = await http.put(url,{},{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function addModInfoFileApi(cluster: string | undefined,data: unknown) {
    const url = `/api/mod/modinfo/file`
    const response = await http.post(url,data,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function getUgcModAcfApi(cluster: string | undefined, levelName: string) {
    const url = `/api/mod/ugc/acf?levelName=${levelName}`
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function deleteUgcModAcfFileApi(cluster: string | undefined, levelName: string, workshopId: string) {
    const url = `/api/mod/ugc?levelName=${levelName}&workshopId=${workshopId}`
    const response = await http.delete(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

export {
    searchMod,getModInfo, getMyModInfoList,deleteModInfo,deleteStepupWorkshopApi,
    getModInfoFileApi,
    updateModApi,

    addModInfoFileApi,
    updateModinfosApi,

    getUgcModAcfApi,
    deleteUgcModAcfFileApi
}
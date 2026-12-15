import { http } from "../utils/http";

async function searchMod(lang: any, cluster: any,text: any, page: any, size: any) {

    const url = `/api/mod/search?text=${text}&page=${page}&size=${size}&lang=${lang}`
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function getModInfo(lang: any,cluster: any,modId: any) {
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

async function deleteModInfo(cluster: any,modId: any) {
    const url = `/api/mod/${modId}`
    const response = await http.delete(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function getMyModInfoList(cluster: any) {
    const url = '/api/mod'
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function deleteStepupWorkshopApi(cluster: any) {
    const url = '/api/mod/setup/workshop'
    const response = await http.delete(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}
async function updateModinfosApi(lang: any) {
    if (lang.includes('zh')) {
        lang = 'zh'
    }
    const url = `/api/mod/modinfo?lang=${lang}`
    const response = await http.put(url)
    return response.data
}


async function getModInfoFileApi(cluster: any,modId: any) {
    const url = `/api/mod/modinfo/${modId}`
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function updateModApi(cluster: any,modId: any, lang: any) {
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

async function addModInfoFileApi(cluster: any,data: any) {
    const url = `/api/mod/modinfo/file`
    const response = await http.post(url,data,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function getUgcModAcfApi(cluster: any, levelName: any) {
    const url = `/api/mod/ugc/acf?levelName=${levelName}`
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function deleteUgcModAcfFileApi(cluster: any, levelName: any, workshopId: any) {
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
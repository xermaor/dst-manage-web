import {http} from "../utils/http";

async function autoCheckStatusApi(cluster: any) {
    const url = '/api/auto/check/status'
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function enableAutoCheckMasterRunApi(cluster: any, enable: any) {
    let e = 0
    if (enable) {
        e = 1
    }
    const url = `/api/auto/check/master?enable=${e}`
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function enableAutoCheckCavesRunApi(cluster: any, enable: any) {
    let e = 0
    if (enable) {
        e = 1
    }
    const url = `/api/auto/check/caves?enable=${e}`
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function enableAutoCheckUpdateVersionApi(cluster: any, enable: any) {
    let e = 0
    if (enable) {
        e = 1
    }
    const url = `/api/auto/check/version?enable=${e}`
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function enableAutoCheckMasterModUpdateApi(cluster: any, enable: any) {
    let e = 0
    if (enable) {
        e = 1
    }
    const url = `/api/auto/check/master/mod?enable=${e}`
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function enableAutoCheckCavesModUpdateApi(cluster: any, enable: any) {
    let e = 0
    if (enable) {
        e = 1
    }
    const url = `/api/auto/check/caves/mod?enable=${e}`
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function autoCheckApi(cluster: any, name: any) {
    const url = `/api/auto/check?name=${name}`
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function saveAutoCheckApi(cluster: any, data: any) {
    if (data.enable) {
        data.enable = 1
    } else {
        data.enable = 0
    }
    const url = `/api/auto/check`
    const response = await http.post(url,data,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function autoCheck2Api(cluster: any, checkType: any) {
    const url = `/api/auto/check2?checkType=${checkType}`
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function saveAutoCheck2Api(cluster: any, data: any) {
    if (data.enable) {
        data.enable = 1
    } else {
        data.enable = 0
    }
    const url = `/api/auto/check2`
    const response = await http.post(url,data,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

export {
    autoCheckStatusApi,
    enableAutoCheckMasterRunApi,
    enableAutoCheckCavesRunApi,
    enableAutoCheckUpdateVersionApi,
    enableAutoCheckMasterModUpdateApi,
    enableAutoCheckCavesModUpdateApi,

    autoCheckApi,
    saveAutoCheckApi,


    autoCheck2Api,
    saveAutoCheck2Api,
}
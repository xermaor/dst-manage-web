import { http } from "../utils/http";

async function repairModDownloadApi(cluster: string | undefined) {
    const response = await http.post('/api/game/mod-download/repair', null, {
        headers: {'Cluster': cluster},
    })
    return response.data
}

async function updateGameApi(cluster: string | undefined, isDelete: boolean) {
    const url = '/api/game/update?isDelete=' + isDelete
    const response = await http.get(url, {
        timeout: 1000*60*10,
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function startHomeApi(cluster: string | undefined,checked: boolean, type: string) {

    console.log('checked:', checked, "type:", type);
    let url = ""
    // 启动
    if(checked) {
        url = `/api/game/start?type=${type}`
    } else {
        url = `/api/game/stop?type=${type}`
    }

    // const url = '/api/dashboard'
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}


async function getHomeConfigApi(cluster: string | undefined) {
    const url = '/api/game/config'
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function saveHomeConfigApi(cluster: string | undefined, data: unknown) {
    const url = "/api/game/config"
    const response = await http.post(url, data,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function getGameConfigApi(cluster: string | undefined) {
    const url = '/api/cluster/game/config'
    const response = await http.get(url, {
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function saveGameConfigApi(cluster: string | undefined,data: unknown) {
    const url = "/api/cluster/game/config"
    const response = await http.post(url, data,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function regenerateworldApi(cluster: string | undefined) {
    const url = "/api/game/regenerateworld"
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function cleanWorldApi(cluster: string | undefined) {
    const url = "/api/game/clean"
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function archiveApi(cluster: string | undefined) {
    const url = "/api/game/archive"
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function rollbackApi(cluster: string | undefined,day: number) {
    const url = `/api/game/rollback?dayNums=${day}`
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function masterConsoleApi(cluster: string | undefined,instruct: string) {
    const url = "/api/game/master/console"
    const response = await http.post(url,{
        command: instruct
    },{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function cavesConsoleApi(cluster: string | undefined,instruct: string) {
    const url = "/api/game/caves/console"
    const response = await http.post(url,{
        command: instruct
    },{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function sentBroadcastApi(cluster: string | undefined,message: string) {
    const url = `/api/game/sent/broadcast?message=${message}`
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

export {
    repairModDownloadApi,
    updateGameApi,
    startHomeApi,
    getHomeConfigApi,
    saveHomeConfigApi,
    getGameConfigApi,
    saveGameConfigApi,
    regenerateworldApi,
    cleanWorldApi,
    archiveApi,
    rollbackApi,
    masterConsoleApi,
    cavesConsoleApi,
    sentBroadcastApi,
}

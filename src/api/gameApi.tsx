import { http } from "../utils/http";

async function repairModDownloadApi(cluster: any) {
    const response = await http.post('/api/game/mod-download/repair', null, {
        headers: {'Cluster': cluster},
    })
    return response.data
}

async function updateGameApi(cluster: any, isDelete: any) {
    const url = '/api/game/update?isDelete=' + isDelete
    const response = await http.get(url, {
        timeout: 1000*60*10,
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function startHomeApi(cluster: any,checked: any, type: any) {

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


async function getHomeConfigApi(cluster: any) {
    const url = '/api/game/config'
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function saveHomeConfigApi(cluster: any, data: any) {
    const url = "/api/game/config"
    const response = await http.post(url, data,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function getGameConfigApi(cluster: any) {
    const url = '/api/cluster/game/config'
    const response = await http.get(url, {
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function saveGameConfigApi(cluster: any,data: any) {
    const url = "/api/cluster/game/config"
    const response = await http.post(url, data,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function regenerateworldApi(cluster: any) {
    const url = "/api/game/regenerateworld"
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function cleanWorldApi(cluster: any) {
    const url = "/api/game/clean"
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function archiveApi(cluster: any) {
    const url = "/api/game/archive"
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function rollbackApi(cluster: any,day: any) {
    const url = `/api/game/rollback?dayNums=${day}`
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function masterConsoleApi(cluster: any,instruct: any) {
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

async function cavesConsoleApi(cluster: any,instruct: any) {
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

async function sentBroadcastApi(cluster: any,message: any) {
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

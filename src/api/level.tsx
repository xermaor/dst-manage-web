import {http} from "../utils/http";

async function getLevelConfigApi(cluster: any) {
    const url = '/api/game/8level/config'
    const response = await http.get(url, {
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function saveLevelConfigApi(cluster: any, data: any) {
    const url = '/api/game/8level/config'
    const response = await http.post(url, data, {
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function getWhitelistApi(cluster: any) {
    const url = '/api/game/8level/whitelist'
    const response = await http.get(url, {
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function saveWhitelistApi(cluster: any, list: any) {
    const url = '/api/game/8level/whitelist'
    const response = await http.post(url, {
        whitelist: list
    }, {
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function getAdminlistApi(cluster: any) {
    const url = '/api/game/8level/adminilist'
    const response = await http.get(url, {
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function saveAdminlistApi(cluster: any, list: any) {
    const url = '/api/game/8level/adminilist'
    const response = await http.post(url, {
        adminlist: list
    }, {
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function getBlacklistApi(cluster: any) {
    const url = '/api/game/8level/blacklist'
    const response = await http.get(url, {
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function saveBlacklistApi(cluster: any, list: any) {
    const url = '/api/game/8level/blacklist'
    const response = await http.post(url, {
        blacklist: list
    }, {
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function getClusterIniApi(cluster: any) {
    const url = '/api/game/8level/clusterIni'
    const response = await http.get(url, {
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function saveClusterIniApi(cluster: any, data: any) {
    const url = '/api/game/8level/clusterIni'
    const response = await http.post(url, data, {
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function getLevelStatusApi(cluster: any) {
    const url = '/api/game/8level/status'
    const response = await http.get(url, {
        params: {_t: Date.now()},
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function startLevelApi(cluster: any,levelName: any,checked: any) {

    let url = ""
    // 启动
    if(checked) {
        url = `/api/game/8level/start?levelName=${encodeURIComponent(levelName)}`
    } else {
        url = `/api/game/8level/stop?levelName=${encodeURIComponent(levelName)}`
    }

    // const url = '/api/dashboard'
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function sendCommandApi(cluster: any, levelName: any, command: any) {

    const url = `/api/game/8level/command`
    const response = await http.post(url, {
        levelName,
        command
    }, {
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function cleanLevelApi(cluster: any,levels: any) {

    const queryString = levels.map((item: any) => `level=${encodeURIComponent(item)}`).join('&');
    const url = `/api/game/clean/level?${queryString}`
    console.log(levels)
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function cleanAllLevelApi(cluster: any,levels: any) {

    const url = `/api/game/clean/level/all`
    console.log(levels)
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function startAllLevelApi(cluster: any,checked: any) {

    let url = ""
    // 启动
    if(checked) {
        url = `/api/game/8level/start/all`
    } else {
        url = `/api/game/8level/stop/all`
    }

    // const url = '/api/dashboard'
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function getFreeUDPPortApi(cluster: any) {
    const url = '/api/game/8level/udp/port'
    const response = await http.get(url, {
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function readLevelServerLogApi(cluster: any, levelName: any, lines: any) {

    const url = `/api/game/level/server/log?levelName=${levelName}&lines=${lines}`
    const response = await http.get(url, {
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function readPanelLogApi(lines: any) {

    const url = `/api/game/dst-admin-go/log?lines=${lines}`
    const response = await http.get(url, {
        headers: {
            'Cluster': "",
        }
    })
    return response.data
}


export {
    getLevelConfigApi,
    saveLevelConfigApi,

    getWhitelistApi,
    saveWhitelistApi,

    getAdminlistApi,
    saveAdminlistApi,

    getBlacklistApi,
    saveBlacklistApi,

    getClusterIniApi,
    saveClusterIniApi,

    getLevelStatusApi,
    startLevelApi,

    sendCommandApi,

    cleanLevelApi,
    cleanAllLevelApi,

    startAllLevelApi,

    getFreeUDPPortApi,

    readLevelServerLogApi,
    readPanelLogApi,

}

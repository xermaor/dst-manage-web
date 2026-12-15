import {http} from "../utils/http";

async function getLevelConfigApi(cluster: string | undefined) {
    const url = '/api/game/8level/config'
    const response = await http.get(url, {
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function saveLevelConfigApi(cluster: string | undefined, data: unknown) {
    const url = '/api/game/8level/config'
    const response = await http.post(url, data, {
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function getWhitelistApi(cluster: string | undefined) {
    const url = '/api/game/8level/whitelist'
    const response = await http.get(url, {
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function saveWhitelistApi(cluster: string | undefined, list: string[]) {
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

async function getAdminlistApi(cluster: string | undefined) {
    const url = '/api/game/8level/adminilist'
    const response = await http.get(url, {
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function saveAdminlistApi(cluster: string | undefined, list: string[]) {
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

async function getBlacklistApi(cluster: string | undefined) {
    const url = '/api/game/8level/blacklist'
    const response = await http.get(url, {
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function saveBlacklistApi(cluster: string | undefined, list: string[]) {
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

async function getClusterIniApi(cluster: string | undefined) {
    const url = '/api/game/8level/clusterIni'
    const response = await http.get(url, {
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function saveClusterIniApi(cluster: string | undefined, data: unknown) {
    const url = '/api/game/8level/clusterIni'
    const response = await http.post(url, data, {
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function getLevelStatusApi(cluster: string | undefined) {
    const url = '/api/game/8level/status'
    const response = await http.get(url, {
        params: {_t: Date.now()},
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function startLevelApi(cluster: string | undefined,levelName: string,checked: boolean) {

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

async function sendCommandApi(cluster: string | undefined, levelName: string, command: string) {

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

async function cleanLevelApi(cluster: string | undefined,levels: string[]) {

    const queryString = levels.map((item: string) => `level=${encodeURIComponent(item)}`).join('&');
    const url = `/api/game/clean/level?${queryString}`
    console.log(levels)
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function cleanAllLevelApi(cluster: string | undefined,levels: string[]) {

    const url = `/api/game/clean/level/all`
    console.log(levels)
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function startAllLevelApi(cluster: string | undefined,checked: boolean) {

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

async function getFreeUDPPortApi(cluster: string | undefined) {
    const url = '/api/game/8level/udp/port'
    const response = await http.get(url, {
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function readLevelServerLogApi(cluster: string | undefined, levelName: string, lines: number) {

    const url = `/api/game/level/server/log?levelName=${levelName}&lines=${lines}`
    const response = await http.get(url, {
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function readPanelLogApi(lines: number | string) {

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

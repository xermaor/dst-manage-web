import { http } from "../utils/http";

export interface PlayerRef {
    kuId: string;
}

async function getPlayerListApi(cluster: string | undefined) {
    const url = '/api/game/player'
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}
async function getAdminPlayerListApi(cluster: string | undefined) {
    const url = '/api/game/player/adminlist'
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}
async function getBlackListPlayerListApi(cluster: string | undefined) {
    const url = '/api/game/player/blacklist'
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function addAdminPlayerListApi(cluster: string | undefined,playerList: string[]) {
    const url = '/api/game/player/adminlist'
    const response = await http.post(url, {
        adminList: playerList
    },{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}
async function addBlackListPlayerListApi(cluster: string | undefined,playerList: string[]) {
    const url = '/api/game/player/blacklist'
    const response = await http.post(url, {
        blacklist: playerList
    },{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function deleteAdminPlayerListApi(cluster: string | undefined,playerList: string[]) {
    const url = '/api/game/player/adminlist'
    const response = await http.delete(url, {
        headers: {
            'Cluster': cluster,
        },
        data:{adminlist: playerList}
    })
    return response.data
}
async function deleteBlackListPlayerListApi(cluster: string | undefined,playerList: string[]) {
    const url = '/api/game/player/blacklist'
    const response = await http.delete(url, {
        headers: {
            'Cluster': cluster,
        },
        data:{blacklist: playerList}
    })
    return response.data
}

async function kickPlayerApi(cluster: string | undefined,player: PlayerRef) {
    const url = '/api/game/kick/player'
    const response = await http.get(url, {
        params: {
            kuId: player.kuId
        },headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function killPlayerApi(cluster: string | undefined,player: PlayerRef) {
    const url = '/api/game/kill/player'
    const response = await http.get(url, {
        params: {
            kuId: player.kuId
        },headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}
async function respawnPlayerApi(cluster: string | undefined,player: PlayerRef) {
    const url = '/api/game/respawn/player'
    const response = await http.get(url, {
        params: {
            kuId: player.kuId
        },headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}


export {
    getPlayerListApi, getAdminPlayerListApi, getBlackListPlayerListApi,kickPlayerApi, killPlayerApi, respawnPlayerApi,
    addAdminPlayerListApi,
    addBlackListPlayerListApi,
    deleteBlackListPlayerListApi,
    deleteAdminPlayerListApi,

}
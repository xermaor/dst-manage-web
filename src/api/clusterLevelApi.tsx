import {http} from "../utils/http";
import type { LevelData } from "../type";

export interface CreateLevelPayload {
    levelName?: string;
    uuid?: string;
    type?: 'forest' | 'cave' | 'porkland';
    leveldataoverride?: string;
    modoverrides?: string;
    server_ini?: Partial<LevelData['server_ini']>;
}

async function getLevelListApi() {
    const url = `/api/cluster/level`

    const response = await http.get(url)
    return response.data
}

async function createLevelApi(level: CreateLevelPayload) {
    const url = `/api/cluster/level`

    const response = await http.post(url,level,{
        timeout: 1000 * 60 * 30
    })
    return response.data
}

async function  deleteLevelApi(levelName: string) {
    const url = `/api/cluster/level?levelName=${levelName}`

    const response = await http.delete(url,{
        timeout: 1000 * 60 * 30
    })
    return response.data
}

async function updateLevelsApi(levels: { levels: unknown[] }) {
    const url = `/api/cluster/level`

    const response = await http.put(url,levels,{
        timeout: 1000 * 60 * 30
    })
    return response.data
}

export {
    getLevelListApi,
    createLevelApi,
    deleteLevelApi,
    updateLevelsApi
}
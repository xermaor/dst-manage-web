import { http } from "../utils/http";

export interface BackupSnapshotSetting {
    enable?: number | boolean;
    isCSave?: number | boolean;
    interval?: number;
    maxSnapshots?: number;
}

async function createBackupApi(cluster: string | undefined) {
    const url = '/api/game/backup'
    const response = await http.post(url,null,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function getBackupApi(cluster: string | undefined) {
    const url = '/api/game/backup'
    const response = await http.get(url,{
        params: { _t: Date.now() },
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function deleteBackupApi(cluster: string | undefined,names: string[]) {
    const url = '/api/game/backup'
    const response = await http.delete(url, {
        data: {
            fileNames: names,
        },
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function renameBackupApi(cluster: string | undefined,data: unknown) {
    const url = '/api/game/backup'
    const response = await http.put(url, data,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function restoreBackupApi(cluster: string | undefined,fileName: string) {
    const response = await http.get('/api/game/backup/restore', {
        params: { backupName: fileName },
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function getBackupSnapshotsSettingApi(cluster: string | undefined) {
    const url = '/api/game/backup/snapshot/setting'
    const response = await http.get(url,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function saveBackupSnapshotsSettingApi(cluster: string | undefined, data: BackupSnapshotSetting) {
    if (data.enable) {
        data.enable = 1
    } else {
        data.enable = 0
    }
    if (data.isCSave) {
        data.isCSave = 1
    } else {
        data.isCSave = 0
    }
    const url = '/api/game/backup/snapshot/setting'
    const response = await http.post(url, data,{
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

async function getBackupSnapshotsList(cluster: string | undefined) {
    const url = '/api/game/backup/snapshot/list'
    const response = await http.get(url,{
        params: { _t: Date.now() },
        headers: {
            'Cluster': cluster,
        }
    })
    return response.data
}

export {
    createBackupApi,
    getBackupApi,
    deleteBackupApi,
    renameBackupApi,
    restoreBackupApi,

    getBackupSnapshotsSettingApi,
    saveBackupSnapshotsSettingApi,
    getBackupSnapshotsList,

}
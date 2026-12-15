import { apiAction, apiRequest } from '../../lib/http';
import {
    backupListSchema,
    backupSnapshotSettingSchema,
    type BackupItem,
    type BackupSnapshotSetting,
} from '../../lib/schemas';

export async function getBackups(): Promise<BackupItem[]> {
    return apiRequest(
        { method: 'GET', url: '/api/game/backup', params: { _t: Date.now() } },
        backupListSchema,
    );
}

export async function createBackup(): Promise<void> {
    await apiAction({ method: 'POST', url: '/api/game/backup' });
}

export async function deleteBackups(fileNames: string[]): Promise<void> {
    await apiAction({
        method: 'DELETE',
        url: '/api/game/backup',
        data: { fileNames },
    });
}

export async function renameBackup(fileName: string, newName: string): Promise<void> {
    await apiAction({
        method: 'PUT',
        url: '/api/game/backup',
        data: { fileName, newName: `${newName}.zip` },
    });
}

export async function restoreBackup(fileName: string): Promise<void> {
    await apiAction({
        method: 'POST',
        url: '/api/game/backup/restore',
        params: { backupName: fileName },
    });
}

export async function uploadBackup(file: File): Promise<void> {
    const body = new FormData();
    body.append('file', file);
    await apiAction({
        method: 'POST',
        url: '/api/game/backup/upload',
        data: body,
        timeout: 120000,
    });
}

export async function getBackupSnapshotSetting(): Promise<BackupSnapshotSetting> {
    return apiRequest(
        { method: 'GET', url: '/api/game/backup/snapshot/setting' },
        backupSnapshotSettingSchema,
    );
}

export async function saveBackupSnapshotSetting(setting: BackupSnapshotSetting): Promise<void> {
    await apiAction({
        method: 'POST',
        url: '/api/game/backup/snapshot/setting',
        data: {
            ...setting,
            enable: setting.enable ? 1 : 0,
            isCSave: setting.isCSave ? 1 : 0,
        },
    });
}

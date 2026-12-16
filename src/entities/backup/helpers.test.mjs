import test from 'node:test';
import assert from 'node:assert/strict';
import {
    backupDownloadPath,
    buildBackupListQuery,
    formatBackupTime,
    formatFileSize,
    isBackupZipName,
    isConfirmRequiredError,
    isGameRunningError,
    isRestoreConfirmValid,
    totalPages,
} from './helpers.ts';

test('formatFileSize formats byte units and handles invalid values', () => {
    assert.equal(formatFileSize(0), '0 B');
    assert.equal(formatFileSize(-10), '0 B');
    assert.equal(formatFileSize(Number.NaN), '0 B');
    assert.equal(formatFileSize(512), '512 B');
    assert.equal(formatFileSize(1024), '1.00 KB');
    assert.equal(formatFileSize(1536), '1.50 KB');
    assert.equal(formatFileSize(10 * 1024 * 1024), '10.0 MB');
    assert.equal(formatFileSize(200 * 1024 * 1024), '200 MB');
});

test('formatBackupTime handles RFC3339, unix seconds and milliseconds', () => {
    const iso = new Date(2026, 0, 2, 3, 4, 5).toISOString();
    assert.equal(formatBackupTime(iso), '2026-01-02 03:04:05');

    const seconds = Math.floor(new Date(2026, 4, 6, 7, 8, 9).getTime() / 1000);
    assert.equal(formatBackupTime(seconds), '2026-05-06 07:08:09');

    const millis = new Date(2026, 4, 6, 7, 8, 9).getTime();
    assert.equal(formatBackupTime(millis), '2026-05-06 07:08:09');

    assert.equal(formatBackupTime(''), '—');
    assert.equal(formatBackupTime(null), '—');
    assert.equal(formatBackupTime('not-a-date'), '—');
    assert.equal(formatBackupTime(0), '—');
});

test('isRestoreConfirmValid requires exact trimmed backup file name', () => {
    assert.equal(isRestoreConfirmValid('backup.zip', 'backup.zip'), true);
    assert.equal(isRestoreConfirmValid('  backup.zip  ', 'backup.zip'), true);
    assert.equal(isRestoreConfirmValid('backup', 'backup.zip'), false);
    assert.equal(isRestoreConfirmValid('', 'backup.zip'), false);
    assert.equal(isRestoreConfirmValid('backup.zip', ''), false);
    assert.equal(isRestoreConfirmValid('Backup.zip', 'backup.zip'), false);
    assert.equal(isRestoreConfirmValid('backup.zip', null), false);
});

test('isBackupZipName accepts only zip file names without path separators', () => {
    assert.equal(isBackupZipName('Cluster_1_20260101.zip'), true);
    assert.equal(isBackupZipName('BACKUP.ZIP'), true);
    assert.equal(isBackupZipName('backup.tar'), false);
    assert.equal(isBackupZipName('../backup.zip'), false);
    assert.equal(isBackupZipName(''), false);
});

test('buildBackupListQuery trims search and keeps pagination bounds', () => {
    assert.deepEqual(buildBackupListQuery({ page: 2, pageSize: 50, q: '  master ' }), {
        page: 2,
        pageSize: 50,
        q: 'master',
    });
    assert.deepEqual(buildBackupListQuery({ page: 0, pageSize: 0, q: '   ' }), {
        page: 1,
        pageSize: 20,
    });
});

test('backupDownloadPath encodes the file name', () => {
    assert.equal(
        backupDownloadPath('Cluster 1/备份.zip'),
        '/api/v2/backups/download?fileName=Cluster%201%2F%E5%A4%87%E4%BB%BD.zip',
    );
});

test('error helpers detect backend error codes', () => {
    assert.equal(isGameRunningError({ status: 409, errorCode: 'ERR_GAME_RUNNING' }), true);
    assert.equal(isGameRunningError({ status: 409, errorCode: 'ERR_LEASE_BUSY' }), false);
    assert.equal(isGameRunningError(null), false);
    assert.equal(isGameRunningError(new Error('boom')), false);
    assert.equal(isConfirmRequiredError({ errorCode: 'ERR_CONFIRM_REQUIRED' }), true);
    assert.equal(isConfirmRequiredError({}), false);
});

test('totalPages computes ceiling and handles invalid input', () => {
    assert.equal(totalPages(41, 20), 3);
    assert.equal(totalPages(40, 20), 2);
    assert.equal(totalPages(0, 20), 0);
    assert.equal(totalPages(10, 0), 0);
});

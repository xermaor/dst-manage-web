import test from 'node:test';
import assert from 'node:assert/strict';
import {
    KV_MAX_VALUE_BYTES,
    agentStatusLabel,
    agentStatusTone,
    containerStateLabel,
    containerStateTone,
    describeContainerError,
    describeSystemError,
    formatBytes,
    formatUptime,
    isDockerUnavailableMessage,
    normalizeAgentList,
    normalizeAgentStatus,
    normalizeAgentStatusValue,
    normalizeContainerStatus,
    normalizeRemoteBackupList,
    validateFleetAgentInput,
    validateKvKey,
    validateKvValue,
    validateWebLinkInput,
} from './helpers.ts';

test('formatBytes renders binary units', () => {
    assert.equal(formatBytes(0), '0 B');
    assert.equal(formatBytes(-10), '0 B');
    assert.equal(formatBytes(Number.NaN), '0 B');
    assert.equal(formatBytes(512), '512 B');
    assert.equal(formatBytes(1024), '1.00 KB');
    assert.equal(formatBytes(1536), '1.50 KB');
    assert.equal(formatBytes(10 * 1024 * 1024), '10.0 MB');
    assert.equal(formatBytes(3 * 1024 ** 3), '3.00 GB');
});

test('formatUptime renders Chinese day/hour/minute/second units', () => {
    assert.equal(formatUptime(0), '0 秒');
    assert.equal(formatUptime(-5), '0 秒');
    assert.equal(formatUptime(Number.NaN), '0 秒');
    assert.equal(formatUptime(59), '59 秒');
    assert.equal(formatUptime(60), '1 分');
    assert.equal(formatUptime(3661), '1 小时 1 分 1 秒');
    assert.equal(formatUptime(90061), '1 天 1 小时 1 分 1 秒');
    assert.equal(formatUptime(172800), '2 天');
});

test('describeSystemError maps error codes and preserves server detail', () => {
    const mapped = describeSystemError({
        message: '无效的 levelName',
        errorCode: 'ERR_INVALID_REQUEST',
        status: 400,
        requestId: 'req-1',
    });
    assert.equal(mapped.message, '请求参数无效（无效的 levelName）');
    assert.equal(mapped.errorCode, 'ERR_INVALID_REQUEST');
    assert.equal(mapped.requestId, 'req-1');

    const plain = describeSystemError(new Error('网络断开'), '请求失败');
    assert.equal(plain.message, '网络断开');

    const unknown = describeSystemError(null, '请求失败');
    assert.equal(unknown.message, '请求失败');

    const notCancelable = describeSystemError({ message: '', errorCode: 'ERR_JOB_NOT_CANCELABLE' });
    assert.equal(notCancelable.message, '任务已结束或不可取消');
});

test('describeContainerError maps docker unavailability and permission errors', () => {
    assert.equal(isDockerUnavailableMessage('Cannot connect to the Docker daemon at unix:///var/run/docker.sock'), true);
    assert.equal(isDockerUnavailableMessage('docker: command not found'), true);
    assert.equal(isDockerUnavailableMessage('some other error'), false);

    const unavailable = describeContainerError({ message: 'docker unavailable: exit status 1' });
    assert.equal(unavailable.message, 'Docker 不可用，请确认已安装 Docker 且守护进程正在运行');

    const runtime = describeContainerError({ message: 'docker ps 失败', errorCode: 'ERR_CONTAINER_RUNTIME' });
    assert.equal(runtime.message, 'Docker 不可用，请确认已安装 Docker 且守护进程正在运行');

    const permission = describeContainerError({ message: 'permission denied while trying to connect' });
    assert.match(permission.message, /无权访问 Docker/);

    const notFound = describeContainerError({ message: '未找到容器', errorCode: 'ERR_NOT_FOUND' });
    assert.equal(notFound.message, '未找到对应的容器或世界');

    const logsFail = describeContainerError({ message: 'docker logs 失败: exit status 1' });
    assert.match(logsFail.message, /容器运行时返回错误/);
});

test('normalizeContainerStatus normalizes containers and defaults', () => {
    const status = normalizeContainerStatus({
        available: true,
        engineVersion: '27.1.1',
        containers: [
            {
                name: 'dst-master',
                image: 'dst:latest',
                state: 'Running',
                status: 'Up 2 hours',
                cluster: 'Cluster_1',
                level: 'Master',
            },
            { name: '', level: 'Caves', state: 'exited' },
            { image: 'orphan' },
            null,
            'bad',
        ],
    });
    assert.equal(status.available, true);
    assert.equal(status.engineVersion, '27.1.1');
    assert.equal(status.reason, '');
    assert.equal(status.containers.length, 2);
    assert.deepEqual(status.containers[0], {
        name: 'dst-master',
        image: 'dst:latest',
        state: 'running',
        status: 'Up 2 hours',
        cluster: 'Cluster_1',
        level: 'Master',
    });
    assert.equal(status.containers[1].state, 'exited');
    assert.equal(status.containers[1].level, 'Caves');

    const fallback = normalizeContainerStatus(null);
    assert.equal(fallback.available, false);
    assert.equal(fallback.containers.length, 0);
    assert.ok(fallback.reason.length > 0);
});

test('container state tone and label cover docker states', () => {
    assert.equal(containerStateTone('running'), 'running');
    assert.equal(containerStateTone('Exited'), 'stopped');
    assert.equal(containerStateTone('restarting'), 'pending');
    assert.equal(containerStateTone('paused'), 'pending');
    assert.equal(containerStateTone('dead'), 'stopped');
    assert.equal(containerStateTone('unhealthy'), 'warning');
    assert.equal(containerStateTone('weird'), 'unknown');
    assert.equal(containerStateLabel('running'), '运行中');
    assert.equal(containerStateLabel('exited'), '已停止');
    assert.equal(containerStateLabel('paused'), '已暂停');
    assert.equal(containerStateLabel(''), '未知');
});

test('agent normalization omits invalid entries and normalizes status values', () => {
    assert.equal(normalizeAgentStatusValue(' ONLINE '), 'online');
    assert.equal(normalizeAgentStatusValue('healthy'), 'online');
    assert.equal(normalizeAgentStatusValue('failed'), 'offline');
    assert.equal(normalizeAgentStatusValue(''), 'unknown');
    assert.equal(agentStatusTone('online'), 'success');
    assert.equal(agentStatusTone('offline'), 'error');
    assert.equal(agentStatusTone(''), 'unknown');
    assert.equal(agentStatusLabel('online'), '在线');
    assert.equal(agentStatusLabel('offline'), '离线');
    assert.equal(agentStatusLabel('unknown'), '未检查');

    const agents = normalizeAgentList({
        items: [
            {
                id: 3,
                name: 'remote-1',
                baseUrl: 'http://10.0.0.2:8082',
                enabled: true,
                hasToken: true,
                lastStatus: 'ONLINE',
                lastError: '',
                lastSeen: '2026-12-16T10:00:00Z',
                createdAt: '2026-12-01T00:00:00Z',
                updatedAt: '2026-12-16T10:00:00Z',
            },
            { id: 0, name: 'invalid' },
            { id: '7', name: 'string-id', lastStatus: 'offline', lastSeen: '0001-01-01T00:00:00Z' },
            null,
        ],
    });
    assert.equal(agents.length, 2);
    assert.equal(agents[0].lastStatus, 'online');
    assert.equal(agents[0].hasToken, true);
    assert.equal(agents[1].id, 7);
    assert.equal(agents[1].lastStatus, 'offline');
    assert.equal(agents[1].lastSeen, null);
    assert.equal(agents[1].hasToken, false);

    assert.deepEqual(normalizeAgentList(null), []);
});

test('normalizeAgentStatus reads cluster levels and capabilities', () => {
    const status = normalizeAgentStatus({
        version: '2.1.0',
        protocolVersion: '2.0',
        capabilities: ['runtime', 'backups', 42],
        clusterName: 'RemoteCluster',
        levels: [
            { uuid: 'Master', name: '森林', isMaster: true, running: true },
            { uuid: 'Caves', name: '洞穴', running: false, error: '未启动' },
            'ignored',
        ],
        time: '2026-12-16T10:00:00Z',
    });
    assert.equal(status.clusterName, 'RemoteCluster');
    assert.deepEqual(status.capabilities, ['runtime', 'backups']);
    assert.equal(status.levels.length, 2);
    assert.equal(status.levels[0].isMaster, true);
    assert.equal(status.levels[1].error, '未启动');
    assert.equal(status.levels[1].running, false);

    const empty = normalizeAgentStatus(undefined);
    assert.equal(empty.levels.length, 0);
    assert.equal(empty.clusterName, '');
});

test('remote backups sort RFC3339 and epoch times on one millisecond timeline', () => {
    const backups = normalizeRemoteBackupList([
        { fileName: 'old.zip', createTime: '2026-01-01T08:00:00+08:00' },
        { fileName: 'bad.zip', createTime: 'unknown' },
        { fileName: 'latest.zip', createTime: 1767225602 },
        { fileName: 'middle.zip', createTime: 1767225601000 },
    ]);
    assert.deepEqual(backups.map(({ createTime }) => createTime), [1767225602000, 1767225601000, 1767225600000, 0]);
});

test('normalizeRemoteBackupList sorts newest first and handles arrays', () => {
    const backups = normalizeRemoteBackupList([
        { fileName: 'old.zip', fileSize: 100, createTime: 1000 },
        { fileName: 'new.zip', fileSize: 300, createTime: 3000 },
        { fileName: '' },
        null,
    ]);
    assert.deepEqual(backups.map((item) => item.fileName), ['new.zip', 'old.zip']);
    assert.equal(backups[0].fileSize, 300);

    const wrapped = normalizeRemoteBackupList({ items: [{ fileName: 'b.zip' }] });
    assert.equal(wrapped.length, 1);
    assert.equal(wrapped[0].createTime, 0);

    assert.deepEqual(normalizeRemoteBackupList('bad'), []);
});

test('validateWebLinkInput enforces title, url scheme and length limits', () => {
    const ok = validateWebLinkInput({
        title: '  社区地图  ',
        url: ' https://example.com/map?x=1 ',
        width: '100%',
        height: '640',
    });
    assert.equal(ok.ok, true);
    if (ok.ok) {
        assert.equal(ok.value.title, '社区地图');
        assert.equal(ok.value.url, 'https://example.com/map?x=1');
        assert.equal(ok.value.width, '100%');
    }

    assert.equal(validateWebLinkInput({ title: '', url: 'https://example.com' }).ok, false);
    assert.equal(validateWebLinkInput({ title: 'a'.repeat(129), url: 'https://example.com' }).ok, false);
    assert.equal(validateWebLinkInput({ title: 'ok', url: 'ftp://example.com' }).ok, false);
    assert.equal(validateWebLinkInput({ title: 'ok', url: 'https://user:pass@example.com' }).ok, false);
    assert.equal(validateWebLinkInput({ title: 'ok', url: 'not-a-url' }).ok, false);
    assert.equal(validateWebLinkInput({ title: 'ok', url: `https://example.com/${'a'.repeat(2040)}` }).ok, false);
    assert.equal(validateWebLinkInput({ title: 'ok', url: 'https://example.com', width: 'x'.repeat(65) }).ok, false);
});

test('validateKvKey and validateKvValue match backend limits', () => {
    assert.equal(validateKvKey('feature_flag'), null);
    assert.equal(validateKvKey('a.b-c_1'), null);
    assert.notEqual(validateKvKey(''), null);
    assert.equal(validateKvKey('1'), null);
    assert.notEqual(validateKvKey('_bad'), null);
    assert.notEqual(validateKvKey('a..b'), null);
    assert.notEqual(validateKvKey('a/b'), null);
    assert.notEqual(validateKvKey('a b'), null);
    assert.notEqual(validateKvKey('k'.repeat(129)), null);
    assert.equal(validateKvKey('k'.repeat(128)), null);

    assert.equal(validateKvValue('hello'), null);
    assert.equal(validateKvValue('a'.repeat(KV_MAX_VALUE_BYTES)), null);
    assert.notEqual(validateKvValue('a'.repeat(KV_MAX_VALUE_BYTES + 1)), null);
    assert.notEqual(validateKvValue('中'.repeat(22000)), null);
});

test('validateFleetAgentInput validates name, baseUrl and token', () => {
    const ok = validateFleetAgentInput(
        { name: ' remote-1 ', baseUrl: 'http://10.0.0.2:8082/', token: ' secret ', enabled: true },
        true,
    );
    assert.equal(ok.ok, true);
    if (ok.ok) {
        assert.equal(ok.value.name, 'remote-1');
        assert.equal(ok.value.baseUrl, 'http://10.0.0.2:8082');
        assert.equal(ok.value.token, 'secret');
    }

    assert.equal(validateFleetAgentInput({ name: '', baseUrl: 'http://a.com', token: 't', enabled: true }, true).ok, false);
    assert.equal(validateFleetAgentInput({ name: 'x', baseUrl: 'http://a.com', token: '', enabled: true }, true).ok, false);
    assert.equal(validateFleetAgentInput({ name: 'x', baseUrl: 'http://a.com', token: '', enabled: true }, false).ok, true);
    assert.equal(validateFleetAgentInput({ name: 'x', baseUrl: 'ftp://a.com', token: 't', enabled: true }, true).ok, false);
    assert.equal(validateFleetAgentInput({ name: 'x', baseUrl: 'http://u:p@a.com', token: 't', enabled: true }, true).ok, false);
    assert.equal(validateFleetAgentInput({ name: 'x', baseUrl: 'http://a.com?q=1', token: 't', enabled: true }, true).ok, false);
    assert.equal(validateFleetAgentInput({ name: 'x', baseUrl: 'http://a.com#f', token: 't', enabled: true }, true).ok, false);
    assert.equal(validateFleetAgentInput({ name: 'x', baseUrl: 'http://a.com', token: 't'.repeat(513), enabled: true }, true).ok, false);
});

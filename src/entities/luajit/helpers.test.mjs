import test from 'node:test';
import assert from 'node:assert/strict';
import {
    SUPPORT_REQUIREMENTS,
    canInstallDirectly,
    channelColor,
    channelLabel,
    compareSemver,
    errorCodeMessage,
    isUpdateAvailable,
    jobStageLabel,
    luajitJobKindLabel,
    needsDownloadFirst,
    normalizeRuntimeMode,
    parseSemver,
    releaseCacheLabel,
    releaseCacheState,
    runtimeModeLabel,
    selectRecommendedRelease,
    shaShort,
} from './helpers.ts';
import {
    luajitCatalogSchema,
    luajitModeResultSchema,
    luajitReleaseSchema,
    luajitStatusSchema,
} from './schemas.ts';

function release(overrides = {}) {
    const sha = overrides.sha256 ?? 'a'.repeat(64);
    return {
        id: overrides.id ?? sha,
        version: '3.4.3',
        revision: 'rev-1',
        os: 'linux',
        arch: 'amd64',
        sha256: sha,
        size: 1024,
        channel: 'compatibility',
        sourceUrl: '',
        ...overrides,
    };
}

test('channel labels and colors map known channels and fall back to imported', () => {
    assert.equal(channelLabel('compatibility'), '内置兼容构建');
    assert.equal(channelLabel('upstream'), '上游原版');
    assert.equal(channelLabel(''), '导入');
    assert.equal(channelLabel('custom'), '导入');
    assert.equal(channelColor('compatibility'), 'green');
    assert.equal(channelColor('upstream'), 'blue');
    assert.equal(channelColor('custom'), 'default');
});

test('semver parsing and comparison', () => {
    assert.deepEqual(parseSemver('3.4.3'), [3, 4, 3]);
    assert.deepEqual(parseSemver('v3.10.2'), [3, 10, 2]);
    assert.equal(parseSemver('3.4'), null);
    assert.equal(parseSemver('abc'), null);
    assert.equal(compareSemver('3.10.0', '3.9.9'), 1);
    assert.equal(compareSemver('3.4.3', '3.4.3'), 0);
    assert.equal(compareSemver('3.4.2', '3.4.3'), -1);
    assert.equal(compareSemver('3.4.3', 'nightly'), 1);
    assert.equal(compareSemver('nightly', '3.4.3'), -1);
    assert.equal(compareSemver('nightly', 'nightly'), 0);
    assert.equal(isUpdateAvailable('3.4.3', '3.4.4'), true);
    assert.equal(isUpdateAvailable('3.4.3', '3.4.3'), false);
    assert.equal(isUpdateAvailable('', '3.4.4'), false);
});

test('recommendation prefers compatibility build with highest semver, independent of order', () => {
    const upstream = release({ id: '1'.repeat(64), sha256: '1'.repeat(64), channel: 'upstream', version: '9.9.9' });
    const compatOld = release({ id: '2'.repeat(64), sha256: '2'.repeat(64), version: '3.4.2' });
    const compatNew = release({ id: '3'.repeat(64), sha256: '3'.repeat(64), version: '3.4.3' });

    const picked = selectRecommendedRelease([upstream, compatOld, compatNew]);
    assert.equal(picked?.id, compatNew.id);

    const marked = selectRecommendedRelease([upstream, compatOld, compatNew], upstream.id);
    assert.equal(marked?.id, upstream.id);

    const upstreamOnly = selectRecommendedRelease([upstream, release({
        id: '4'.repeat(64),
        sha256: '4'.repeat(64),
        channel: 'upstream',
        version: '3.4.1',
    })]);
    assert.equal(upstreamOnly?.id, upstream.id);

    assert.equal(selectRecommendedRelease([]), null);
});

test('release cache state and install flow hints', () => {
    const bundled = release();
    assert.equal(releaseCacheState(bundled), 'bundled');
    assert.equal(releaseCacheLabel('bundled'), '内置可展开');
    assert.equal(canInstallDirectly(bundled), true);
    assert.equal(needsDownloadFirst(bundled), false);

    const remote = release({
        id: '5'.repeat(64),
        sha256: '5'.repeat(64),
        channel: 'upstream',
        sourceUrl: 'https://github.com/fesily/DontStarveLuaJIT2/releases/download/v3.4.3/linux_Mod.zip',
    });
    assert.equal(releaseCacheState(remote), 'download');
    assert.equal(needsDownloadFirst(remote), true);
    assert.equal(canInstallDirectly(remote), false);

    const cachedRemote = { ...remote, cached: true };
    assert.equal(releaseCacheState(cachedRemote), 'cached');
    assert.equal(needsDownloadFirst(cachedRemote), false);

    const imported = release({ id: '6'.repeat(64), sha256: '6'.repeat(64), channel: '' });
    assert.equal(releaseCacheState(imported), 'cached');
    assert.equal(releaseCacheLabel('cached'), '已缓存');
});

test('sha shortener keeps both ends and leaves short strings untouched', () => {
    const sha = '18db56f41410ee7be86cd03e2e175aa6e95c5c795c0052346961ee42500167a5';
    assert.equal(shaShort(sha), '18db56f41410…0167a5');
    assert.equal(shaShort('abcdef'), 'abcdef');
    assert.equal(shaShort(''), '');
});

test('job stage and kind mapping', () => {
    assert.equal(jobStageLabel('prepare'), '准备');
    assert.equal(jobStageLabel('download'), '下载');
    assert.equal(jobStageLabel('verify'), '校验 SHA / 归档 / ELF');
    assert.equal(jobStageLabel('install'), '备份事务与安装');
    assert.equal(jobStageLabel('inspect'), '安装后状态确认');
    assert.equal(jobStageLabel('DONE'), '完成');
    assert.equal(jobStageLabel('custom-stage'), 'custom-stage');
    assert.equal(jobStageLabel(null), '处理中');
    assert.equal(luajitJobKindLabel('luajit.install'), '安装 LuaJIT2');
    assert.equal(luajitJobKindLabel(''), 'LuaJIT 任务');
});

test('error code mapping covers LuaJIT error codes', () => {
    assert.match(errorCodeMessage('ERR_LUAJIT_UNSUPPORTED') ?? '', /Linux x64/);
    assert.match(errorCodeMessage('ERR_LUAJIT_UNSUPPORTED') ?? '', new RegExp(SUPPORT_REQUIREMENTS.slice(0, 6)));
    assert.match(errorCodeMessage('ERR_GAME_RUNNING') ?? '', /停止/);
    assert.match(errorCodeMessage('ERR_LEASE_BUSY') ?? '', /进行中/);
    assert.match(errorCodeMessage('ERR_INVALID_PACKAGE') ?? '', /校验失败/);
    assert.equal(errorCodeMessage('ERR_SOMETHING_ELSE'), null);
    assert.equal(errorCodeMessage(undefined), null);
});

test('runtime mode labels and normalization', () => {
    assert.equal(normalizeRuntimeMode('arena-gc'), 'arena-gc');
    assert.equal(normalizeRuntimeMode('unknown'), 'game');
    assert.equal(normalizeRuntimeMode(null), 'game');
    assert.equal(runtimeModeLabel('game'), '原版 Game Lua');
    assert.equal(runtimeModeLabel('luajit'), 'LuaJIT');
    assert.equal(runtimeModeLabel('arena-gc'), '实验性分代 GC (arena-gc)');
});

test('permissive schemas tolerate missing fields and preserve known data', () => {
    const releaseParsed = luajitReleaseSchema.parse({ id: 'x', version: '3.4.3' });
    assert.equal(releaseParsed.version, '3.4.3');
    assert.equal(releaseParsed.size, 0);
    assert.equal(releaseParsed.channel, '');

    const catalog = luajitCatalogSchema.parse({
        installations: [{ id: 'default', name: '默认安装', supported: true, canInstall: true }],
        releases: [{ id: 'a'.repeat(64), version: '3.4.3', channel: 'compatibility', size: '123' }],
        recommendedId: 'a'.repeat(64),
    });
    assert.equal(catalog.installations.length, 1);
    assert.equal(catalog.releases.length, 1);
    assert.equal(catalog.releases[0].size, 123);
    assert.equal(catalog.warning, '');

    const status = luajitStatusSchema.parse({
        supported: true,
        installed: true,
        issues: ['a', 42, null],
        gameRunning: true,
    });
    assert.deepEqual(status.issues, ['a']);
    assert.equal(status.gameRunning, true);
    assert.equal(status.needsRepair, false);

    const mode = luajitModeResultSchema.parse({
        worldUuid: 'Master',
        mode: 'luajit',
        actualMode: null,
        restartRequired: true,
    });
    assert.equal(mode.actualMode, null);
    assert.equal(mode.restartRequired, true);

    const statusFromGarbage = luajitStatusSchema.parse(null);
    assert.equal(statusFromGarbage.supported, false);
    assert.deepEqual(statusFromGarbage.issues, []);
});

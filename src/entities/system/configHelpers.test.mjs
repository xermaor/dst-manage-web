import test from 'node:test';
import assert from 'node:assert/strict';
import {
    DST_CONFIG_BIN_OPTIONS,
    buildDstConfigPatch,
    normalizeDstConfig,
    validateDstConfigDraft,
} from './configHelpers.ts';

function baseConfig(overrides = {}) {
    return {
        steamcmd: '/opt/steamcmd',
        forceInstallDir: '/opt/dst',
        doNotStarveServerDirectory: '/opt/dst/data',
        cluster: 'Cluster_1',
        backup: '/opt/backup',
        modDownloadPath: '/opt/mods',
        bin: 32,
        beta: 0,
        ugcDirectory: '/opt/ugc',
        persistentStorageRoot: '/opt/data',
        confDir: 'DoNotStarveTogether',
        containerMode: false,
        flPatchSupported: true,
        ...overrides,
    };
}

test('normalizeDstConfig reads camelCase DTO and tolerates legacy snake_case', () => {
    const camel = normalizeDstConfig({
        steamcmd: '/opt/steamcmd',
        forceInstallDir: '/opt/dst',
        doNotStarveServerDirectory: '/opt/dst/data',
        cluster: 'Cluster_1',
        backup: '/opt/backup',
        modDownloadPath: '/opt/mods',
        bin: 64,
        beta: 1,
        ugcDirectory: '/opt/ugc',
        persistentStorageRoot: '/opt/data',
        confDir: 'DoNotStarveTogether',
        containerMode: true,
        flPatchSupported: true,
    });
    assert.equal(camel.forceInstallDir, '/opt/dst');
    assert.equal(camel.modDownloadPath, '/opt/mods');
    assert.equal(camel.bin, 64);
    assert.equal(camel.beta, 1);
    assert.equal(camel.containerMode, true);
    assert.equal(camel.flPatchSupported, true);

    const legacy = normalizeDstConfig({
        force_install_dir: '/legacy/dst',
        mod_download_path: '/legacy/mods',
        ugc_directory: '/legacy/ugc',
        persistent_storage_root: '/legacy/data',
        conf_dir: 'LegacyConf',
        container_mode: true,
        fl_patch_supported: false,
        bin: 999,
        beta: 9,
    });
    assert.equal(legacy.forceInstallDir, '/legacy/dst');
    assert.equal(legacy.modDownloadPath, '/legacy/mods');
    assert.equal(legacy.ugcDirectory, '/legacy/ugc');
    assert.equal(legacy.persistentStorageRoot, '/legacy/data');
    assert.equal(legacy.confDir, 'LegacyConf');
    assert.equal(legacy.containerMode, true);
    assert.equal(legacy.flPatchSupported, false);
    assert.equal(legacy.bin, 32);
    assert.equal(legacy.beta, 0);

    const empty = normalizeDstConfig(null);
    assert.equal(empty.steamcmd, '');
    assert.equal(empty.bin, 32);
    assert.equal(empty.beta, 0);
});

test('DST_CONFIG_BIN_OPTIONS covers 32/64/100/164/200 with descriptions', () => {
    assert.deepEqual(
        DST_CONFIG_BIN_OPTIONS.map((option) => option.value),
        [32, 64, 100, 164, 200],
    );
    for (const option of DST_CONFIG_BIN_OPTIONS) {
        assert.ok(option.description.length > 0);
    }
});

test('validateDstConfigDraft reports required, path and range errors', () => {
    assert.deepEqual(validateDstConfigDraft(baseConfig()), {});

    const missing = validateDstConfigDraft(baseConfig({ steamcmd: '  ', backup: '' }));
    assert.ok(missing.steamcmd);
    assert.ok(missing.backup);

    const badCluster = validateDstConfigDraft(baseConfig({ cluster: '../evil' }));
    assert.ok(badCluster.cluster);
    assert.ok(validateDstConfigDraft(baseConfig({ cluster: 'bad/cluster' })).cluster);
    assert.ok(validateDstConfigDraft(baseConfig({ cluster: 'bad\\cluster' })).cluster);

    assert.ok(validateDstConfigDraft(baseConfig({ bin: 77 })).bin);
    assert.ok(validateDstConfigDraft(baseConfig({ beta: 2 })).beta);
    assert.ok(validateDstConfigDraft(baseConfig({ backup: '/opt/a\nb' })).backup);
    assert.ok(validateDstConfigDraft(baseConfig({ modDownloadPath: '/opt/a\rb' })).modDownloadPath);
});

test('validateDstConfigDraft enforces FL patch support and container mode lock', () => {
    assert.deepEqual(
        validateDstConfigDraft(baseConfig({ bin: 164 }), { flPatchSupported: true }),
        {},
    );
    assert.ok(
        validateDstConfigDraft(baseConfig({ bin: 164 }), { flPatchSupported: false }).bin,
    );
    assert.ok(
        validateDstConfigDraft(baseConfig({ bin: 200 }), { flPatchSupported: false }).bin,
    );

    const locked = validateDstConfigDraft(
        baseConfig({ containerMode: true, steamcmd: '', forceInstallDir: '', cluster: '' }),
        { containerMode: true },
    );
    assert.equal(locked.steamcmd, undefined);
    assert.equal(locked.forceInstallDir, undefined);
    assert.equal(locked.cluster, undefined);
    assert.equal(locked.backup, undefined);

    const editable = validateDstConfigDraft(
        baseConfig({ steamcmd: '' }),
        { containerMode: false },
    );
    assert.ok(editable.steamcmd);
});

test('buildDstConfigPatch returns only changed writable fields', () => {
    const original = baseConfig();
    assert.deepEqual(buildDstConfigPatch(original, baseConfig()), {});

    const patch = buildDstConfigPatch(
        original,
        baseConfig({
            cluster: 'Cluster_2',
            bin: 100,
            beta: 1,
            ugcDirectory: '/opt/ugc2',
            containerMode: true,
            flPatchSupported: false,
        }),
    );
    assert.deepEqual(patch, {
        cluster: 'Cluster_2',
        bin: 100,
        beta: 1,
        ugcDirectory: '/opt/ugc2',
    });
    assert.equal('containerMode' in patch, false);
    assert.equal('flPatchSupported' in patch, false);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { saveHealthReportSchema } from '../../lib/schemas/saveHealth.ts';

test('saveHealthReportSchema parses a healthy backend report', () => {
    const payload = {
        clusterName: 'MyCluster',
        clusterDir: '/opt/dst/MyCluster',
        healthy: true,
        checkedAt: '2026-12-16T10:20:30.123456789+08:00',
        hasClusterIni: true,
        hasToken: true,
        hasLevelJSON: true,
        hasModSetup: true,
        levels: [
            {
                uuid: 'Master',
                name: 'Master',
                dirExists: true,
                serverIni: true,
                modoverrides: true,
                leveldataoverride: true,
                sessionDir: true,
            },
            {
                uuid: 'Caves',
                name: 'Caves',
                dirExists: true,
                serverIni: true,
                modoverrides: false,
                leveldataoverride: false,
                sessionDir: false,
            },
        ],
        issues: [],
        warnings: ['世界缺少 modoverrides.lua: Caves'],
    };

    const parsed = saveHealthReportSchema.parse(payload);

    assert.equal(parsed.clusterName, 'MyCluster');
    assert.equal(parsed.healthy, true);
    assert.equal(parsed.hasLevelJSON, true);
    assert.equal(parsed.checkedAt, '2026-12-16T10:20:30.123456789+08:00');
    assert.equal(parsed.levels.length, 2);
    assert.equal(parsed.levels[1].modoverrides, false);
    assert.deepEqual(parsed.issues, []);
    assert.deepEqual(parsed.warnings, ['世界缺少 modoverrides.lua: Caves']);
});

test('saveHealthReportSchema parses an unhealthy early-return report', () => {
    const payload = {
        clusterName: 'NewCluster',
        clusterDir: '',
        healthy: false,
        checkedAt: '2026-12-16T00:00:00Z',
        hasClusterIni: false,
        hasToken: false,
        hasLevelJSON: false,
        hasModSetup: false,
        levels: [],
        issues: ['集群目录不存在'],
        warnings: [],
    };

    const parsed = saveHealthReportSchema.parse(payload);

    assert.equal(parsed.healthy, false);
    assert.deepEqual(parsed.levels, []);
    assert.deepEqual(parsed.issues, ['集群目录不存在']);
});

test('saveHealthReportSchema rejects malformed reports', () => {
    const base = {
        clusterName: 'MyCluster',
        clusterDir: '/opt/dst/MyCluster',
        healthy: true,
        checkedAt: '2026-12-16T00:00:00Z',
        hasClusterIni: true,
        hasToken: true,
        hasLevelJSON: true,
        hasModSetup: true,
        levels: [],
        issues: [],
        warnings: [],
    };

    assert.throws(() => saveHealthReportSchema.parse({ ...base, healthy: 'yes' }));
    assert.throws(() => saveHealthReportSchema.parse({ ...base, checkedAt: 123 }));
    assert.throws(() => saveHealthReportSchema.parse({ ...base, issues: 'none' }));
    assert.throws(() => saveHealthReportSchema.parse({ ...base, levels: [{ uuid: 'Master' }] }));
    const { clusterName: _clusterName, ...missingCluster } = base;
    assert.throws(() => saveHealthReportSchema.parse(missingCluster));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
    connectSchema,
    consoleRecordSchema,
    spawnSchema,
    worldOverviewSchema,
} from '../../lib/schemas/world.ts';

const gorm = {
    ID: 42,
    CreatedAt: '2026-12-16T09:00:00+08:00',
    UpdatedAt: '2026-12-16T09:05:00+08:00',
    DeletedAt: null,
};

test('consoleRecordSchema parses GORM fields and explicit JSON tags', () => {
    const parsed = consoleRecordSchema.parse({
        ...gorm,
        clusterName: 'MyCluster',
        levelName: 'Master',
        command: 'c_announce("hello")',
        operator: 'admin',
        success: true,
        message: 'ok',
    });

    assert.equal(parsed.ID, 42);
    assert.equal(parsed.DeletedAt, null);
    assert.equal(parsed.clusterName, 'MyCluster');
    assert.equal(parsed.command, 'c_announce("hello")');
    assert.equal(parsed.success, true);
});

test('spawnSchema and connectSchema parse untagged Go field names', () => {
    const spawn = spawnSchema.parse({
        ...gorm,
        ID: 7,
        Name: 'Wilson',
        Role: 'wilson',
        Time: '2026-12-16 09:01:00',
        ClusterName: 'MyCluster',
    });
    assert.equal(spawn.ID, 7);
    assert.equal(spawn.Name, 'Wilson');
    assert.equal(spawn.Role, 'wilson');

    const connect = connectSchema.parse({
        ...gorm,
        ID: 8,
        Ip: '192.168.1.10',
        Name: 'Wilson',
        KuId: 'KU_abc123',
        SteamId: '76561198000000000',
        Time: '2026-12-16 09:02:00',
        ClusterName: 'MyCluster',
        SessionFile: 'session/ABC',
    });
    assert.equal(connect.ID, 8);
    assert.equal(connect.Ip, '192.168.1.10');
    assert.equal(connect.KuId, 'KU_abc123');
    assert.equal(connect.SteamId, '76561198000000000');
    assert.equal(connect.SessionFile, 'session/ABC');
});

test('worldOverviewSchema parses levels with process stats and recent event lists', () => {
    const payload = {
        clusterName: 'MyCluster',
        levels: [
            {
                uuid: 'Master',
                name: 'Master',
                isMaster: true,
                running: true,
                ps: { cpuUage: '1.2', memUage: '3.4', VSZ: '102400', RSS: '5120' },
            },
            {
                uuid: 'Caves',
                name: 'Caves',
                isMaster: false,
                running: false,
                ps: { cpuUage: '', memUage: '', VSZ: '', RSS: '' },
                error: '未运行',
            },
        ],
        recentConsole: [
            {
                ...gorm,
                clusterName: 'MyCluster',
                levelName: 'Master',
                command: 'save',
                operator: 'admin',
                success: false,
                message: 'timeout',
            },
        ],
        recentSpawns: [
            {
                ...gorm,
                Name: 'Willow',
                Role: 'willow',
                Time: '2026-12-16 09:03:00',
                ClusterName: 'MyCluster',
            },
        ],
        recentConnects: [],
    };

    const parsed = worldOverviewSchema.parse(payload);

    assert.equal(parsed.clusterName, 'MyCluster');
    assert.equal(parsed.levels.length, 2);
    assert.equal(parsed.levels[0].ps.cpuUage, '1.2');
    assert.equal(parsed.levels[1].error, '未运行');
    assert.equal(parsed.recentConsole[0].ID, 42);
    assert.equal(parsed.recentConsole[0].success, false);
    assert.equal(parsed.recentSpawns[0].Name, 'Willow');
    assert.deepEqual(parsed.recentConnects, []);
});

test('worldOverviewSchema applies defaults for omitted ps fields and error', () => {
    const parsed = worldOverviewSchema.parse({
        clusterName: 'MyCluster',
        levels: [
            {
                uuid: 'Master',
                name: 'Master',
                isMaster: true,
                running: false,
                ps: { RSS: '2048' },
            },
        ],
        recentConsole: [],
        recentSpawns: [],
        recentConnects: [],
    });

    assert.deepEqual(parsed.levels[0].ps, {
        cpuUage: '',
        memUage: '',
        VSZ: '',
        RSS: '2048',
    });
    assert.equal(parsed.levels[0].error, undefined);
});

test('world schemas reject malformed payloads', () => {
    assert.throws(() => consoleRecordSchema.parse({
        ...gorm,
        clusterName: 'MyCluster',
        levelName: 'Master',
        command: 'save',
        operator: 'admin',
        success: 'true',
        message: 'ok',
    }));
    assert.throws(() => consoleRecordSchema.parse({
        clusterName: 'MyCluster',
        levelName: 'Master',
        command: 'save',
        operator: 'admin',
        success: true,
        message: 'ok',
    }));
    assert.throws(() => spawnSchema.parse({
        ...gorm,
        Name: 'Wilson',
        Role: 'wilson',
        Time: 123,
        ClusterName: 'MyCluster',
    }));
    assert.throws(() => connectSchema.parse({
        ...gorm,
        Ip: '127.0.0.1',
        Name: 'Wilson',
        Time: 'now',
        ClusterName: 'MyCluster',
    }));
    assert.throws(() => worldOverviewSchema.parse({
        clusterName: 'MyCluster',
        levels: [{ uuid: 'Master', name: 'Master', isMaster: 'yes', running: false }],
        recentConsole: [],
        recentSpawns: [],
        recentConnects: [],
    }));
});

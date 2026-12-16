import test from 'node:test';
import assert from 'node:assert/strict';
import {
    buildJoinInfo,
    draftFromConfig,
    extractConfigUpdate,
    formatIfMatch,
    healthStatusTone,
    normalizeEtag,
    parseEtagHeader,
    validateAccessListText,
    worldStatusTone,
} from './helpers.ts';

function baseConfig(overrides = {}) {
    return {
        clusterName: 'Cluster_1',
        clusterDescription: '',
        clusterIntention: '',
        clusterPassword: '',
        clusterLanguage: '',
        maxPlayers: 6,
        gameMode: 'endless',
        pvp: false,
        pauseWhenNoPlayers: false,
        voteEnabled: false,
        voteKickEnabled: false,
        lanOnlyCluster: false,
        offlineCluster: false,
        whitelistSlots: 0,
        tickRate: 15,
        consoleEnabled: false,
        maxSnapshots: 6,
        shardEnabled: true,
        bindIp: '',
        masterIp: '',
        masterPort: 10888,
        clusterKey: '',
        steamGroupId: '',
        steamGroupOnly: false,
        steamGroupAdmins: false,
        clusterToken: '',
        tokenSet: false,
        etag: 'abc123',
        ...overrides,
    };
}

test('normalizeEtag and parseEtagHeader strip quotes and weak prefix', () => {
    assert.equal(normalizeEtag('"abc123"'), 'abc123');
    assert.equal(normalizeEtag('W/"abc123"'), 'abc123');
    assert.equal(normalizeEtag('W/abc123'), 'abc123');
    assert.equal(normalizeEtag('  abc123  '), 'abc123');
    assert.equal(normalizeEtag(''), '');
    assert.equal(normalizeEtag(null), '');
    assert.equal(normalizeEtag(undefined), '');
    assert.equal(parseEtagHeader('"deadbeef"'), 'deadbeef');
    assert.equal(parseEtagHeader('W/"deadbeef"'), 'deadbeef');
    assert.equal(parseEtagHeader(null), '');
    assert.equal(formatIfMatch('abc123'), '"abc123"');
    assert.equal(formatIfMatch('W/"abc123"'), '"abc123"');
    assert.equal(formatIfMatch(''), '');
});

test('extractConfigUpdate returns empty update when draft equals baseline', () => {
    const base = draftFromConfig(baseConfig());
    const result = extractConfigUpdate(base, { ...base });
    assert.deepEqual(result.update, {});
    assert.deepEqual(result.changedFields, []);
});

test('extractConfigUpdate includes only changed fields', () => {
    const base = draftFromConfig(baseConfig());
    const draft = {
        ...base,
        clusterName: 'MyRoom',
        maxPlayers: 12,
        pvp: true,
        gameMode: 'survival',
    };
    const result = extractConfigUpdate(base, draft);
    assert.deepEqual(result.update, {
        clusterName: 'MyRoom',
        maxPlayers: 12,
        pvp: true,
        gameMode: 'survival',
    });
    assert.deepEqual(result.changedFields.sort(), ['clusterName', 'gameMode', 'maxPlayers', 'pvp']);
});

test('extractConfigUpdate handles token replacement and clearing', () => {
    const base = draftFromConfig(baseConfig());
    const replaced = extractConfigUpdate(base, { ...base }, { clusterToken: '  new-token  ' });
    assert.deepEqual(replaced.update, { clusterToken: 'new-token' });
    assert.deepEqual(replaced.changedFields, ['clusterToken']);

    const blank = extractConfigUpdate(base, { ...base }, { clusterToken: '   ' });
    assert.deepEqual(blank.update, {});
    assert.deepEqual(blank.changedFields, []);

    const cleared = extractConfigUpdate(base, { ...base }, { clearToken: true, clusterToken: 'ignored' });
    assert.deepEqual(cleared.update, { clearToken: true });
    assert.deepEqual(cleared.changedFields, ['clusterToken']);

    const combined = extractConfigUpdate(base, { ...base, maxPlayers: 8 }, { clearToken: true });
    assert.deepEqual(combined.update, { maxPlayers: 8, clearToken: true });
    assert.deepEqual(combined.changedFields.sort(), ['clusterToken', 'maxPlayers']);
});

test('validateAccessListText trims, drops blanks and reports duplicates', () => {
    const result = validateAccessListText('  KU_1 \n\nKU_2\r\nKU_1\n');
    assert.deepEqual(result.items, ['KU_1', 'KU_2']);
    assert.equal(result.emptyLines, 2);
    assert.equal(result.duplicates.length, 1);
    assert.equal(result.duplicates[0].line, 4);
    assert.equal(result.duplicates[0].value, 'KU_1');
    assert.equal(result.errors.length, 0);
    assert.equal(result.canSave, true);
});

test('validateAccessListText rejects control characters and overlong entries', () => {
    const longEntry = 'a'.repeat(65);
    const result = validateAccessListText(`BAD\u0007ENTRY\n${longEntry}\nGOOD`);
    assert.equal(result.canSave, false);
    assert.equal(result.errors.length, 2);
    assert.deepEqual(result.items, ['GOOD']);
    assert.match(result.errors[0].message, /控制字符/);
    assert.match(result.errors[1].message, /64/);
});

test('validateAccessListText treats empty input as clearable empty list', () => {
    const result = validateAccessListText('   \n\n');
    assert.deepEqual(result.items, []);
    assert.equal(result.canSave, true);
    assert.equal(result.emptyLines, 3);
});

test('healthStatusTone and worldStatusTone map backend states to pill tones', () => {
    assert.equal(healthStatusTone('ok'), 'success');
    assert.equal(healthStatusTone('warn'), 'warning');
    assert.equal(healthStatusTone('error'), 'error');
    assert.equal(healthStatusTone('weird'), 'unknown');
    assert.equal(worldStatusTone({ running: true, status: 'running' }), 'running');
    assert.equal(worldStatusTone({ running: false, status: 'starting' }), 'pending');
    assert.equal(worldStatusTone({ running: false, status: 'error' }), 'error');
    assert.equal(worldStatusTone({ running: false, status: 'stopped' }), 'stopped');
});

test('buildJoinInfo derives ports, ip and secret flags without exposing secrets', () => {
    const info = buildJoinInfo(
        {
            clusterName: 'Cluster_1',
            worlds: [
                { uuid: 'Master', name: 'Master', isMaster: true, running: true, status: 'running', port: 10999 },
                { uuid: 'Caves', name: 'Caves', isMaster: false, running: false, status: 'stopped', port: 11000 },
            ],
            runningWorlds: 1,
            totalWorlds: 2,
            generatedAt: '2026-12-16T00:00:00Z',
        },
        baseConfig({ clusterName: 'MyRoom', masterPort: 10888, clusterPassword: 'secret', tokenSet: true, bindIp: '' }),
    );
    assert.equal(info.roomName, 'MyRoom');
    assert.deepEqual(info.ports, [10888, 10999, 11000]);
    assert.equal(info.publicIp, null);
    assert.equal(info.passwordSet, true);
    assert.equal(info.tokenSet, true);
    assert.equal(info.hasWorlds, true);
    assert.equal(info.totalWorlds, 2);
    assert.equal(info.runningWorlds, 1);
    assert.equal('clusterPassword' in info, false);
    assert.equal('clusterToken' in info, false);

    const empty = buildJoinInfo(undefined, undefined);
    assert.equal(empty.roomName, '');
    assert.deepEqual(empty.ports, []);
    assert.equal(empty.publicIp, null);
    assert.equal(empty.hasWorlds, false);
});

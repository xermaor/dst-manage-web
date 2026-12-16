import test from 'node:test';
import assert from 'node:assert/strict';
import {
    buildOperationHistoryQuery,
    buildPlayerHistoryQuery,
    buildPlayerListQuery,
    collectActionParams,
    defaultActionParams,
    filterActions,
    flattenOnlinePlayers,
    formatBytes,
    formatDateTime,
    formatDuration,
    formatJson,
    formatRelativeTime,
    getBatchableActions,
    getQuickActions,
    isConfirmTextSatisfied,
    isValidKuId,
    normalizeOnlineResult,
    operationStatusTone,
    playerBadges,
    summarizeResults,
    validateActionParam,
    validateActionParams,
    validateReason,
    vitalPercent,
    vitalTone,
} from './helpers.ts';

const numberParam = {
    name: 'value',
    type: 'number',
    min: 0,
    max: 1,
    required: true,
    description: '比例',
};

const confirmMeta = {
    requiresConfirmText: true,
    confirmText: 'kill',
};

function action(overrides) {
    return {
        id: 'restore_vitals',
        group: 'vitals',
        labelKey: '',
        descriptionKey: '',
        params: [],
        risk: 'medium',
        requiresConfirm: true,
        requiresConfirmText: false,
        requiresReason: false,
        onlineOnly: true,
        batchable: true,
        idempotent: true,
        confirmText: '',
        verify: 'snapshot',
        enabled: true,
        verificationNote: '',
        ...overrides,
    };
}

test('vital thresholds use <25 danger, <50 warning, else normal', () => {
    assert.equal(vitalTone(0), 'danger');
    assert.equal(vitalTone(24.99), 'danger');
    assert.equal(vitalTone(25), 'warning');
    assert.equal(vitalTone(49.9), 'warning');
    assert.equal(vitalTone(50), 'normal');
    assert.equal(vitalTone(100), 'normal');
    assert.equal(vitalTone(Number.NaN), 'danger');
});

test('vitalPercent prefers server percent and falls back to current/max', () => {
    assert.equal(vitalPercent({ current: 50, max: 150, percent: 33.3 }), 33.3);
    assert.equal(vitalPercent({ current: 50, max: 100, percent: 0 }), 50);
    assert.equal(vitalPercent({ current: 0, max: 150, percent: 0 }), 0);
    assert.equal(vitalPercent({ current: 200, max: 100, percent: 0 }), 100);
    assert.equal(vitalPercent({ current: -5, max: 100, percent: 0 }), 0);
    assert.equal(vitalPercent(null), 0);
});

test('defaultActionParams extracts defaults, bool false, and empty arrays', () => {
    const defaults = defaultActionParams([
        { name: 'value', type: 'number', required: true, min: null, max: null, enum: [], pattern: '', description: '' },
        { name: 'amount', type: 'number', default: 1, required: false, min: 1, max: 100, enum: [], pattern: '', description: '' },
        { name: 'enabled', type: 'bool', required: true, min: null, max: null, enum: [], pattern: '', description: '' },
        { name: 'items', type: 'array', required: true, min: null, max: null, enum: [], pattern: '', description: '' },
        { name: 'poi', type: 'string', required: true, min: null, max: null, enum: ['pigking'], pattern: '', description: '' },
    ]);
    assert.deepEqual(defaults, { amount: 1, enabled: false, items: [] });
});

test('validateActionParam validates required, number min/max, enum, pattern, bool and array', () => {
    assert.equal(validateActionParam(numberParam, undefined), '请填写 value');
    assert.equal(validateActionParam(numberParam, 0.5), null);
    assert.equal(validateActionParam(numberParam, '0.5'), null);
    assert.equal(validateActionParam(numberParam, -0.1), 'value 不能小于 0');
    assert.equal(validateActionParam(numberParam, 2), 'value 不能大于 1');
    assert.equal(validateActionParam(numberParam, 'abc'), 'value 必须是数字');
    assert.equal(validateActionParam({ ...numberParam, name: 'amount', min: 1, max: 10 }, 2.5), 'amount 必须是整数');

    const optional = { ...numberParam, required: false };
    assert.equal(validateActionParam(optional, ''), null);
    assert.equal(validateActionParam(optional, null), null);

    const boolParam = { ...numberParam, name: 'enabled', type: 'bool', min: null, max: null };
    assert.equal(validateActionParam(boolParam, true), null);
    assert.equal(validateActionParam(boolParam, false), null);
    assert.equal(validateActionParam(boolParam, 'true'), 'enabled 必须是布尔值');

    const enumParam = {
        ...numberParam,
        name: 'poi',
        type: 'string',
        enum: ['pigking', 'oasislake'],
        min: null,
        max: null,
    };
    assert.equal(validateActionParam(enumParam, 'pigking'), null);
    assert.equal(validateActionParam(enumParam, 'unknown'), 'poi 不在允许的选项中');

    const patternParam = {
        ...numberParam,
        name: 'prefab',
        type: 'string',
        pattern: '^[a-z0-9_]{1,64}$',
        min: null,
        max: null,
    };
    assert.equal(validateActionParam(patternParam, 'twigs'), null);
    assert.equal(validateActionParam(patternParam, 'Twigs!'), 'prefab 格式不合法');

    const itemsParam = {
        ...numberParam,
        name: 'items',
        type: 'array',
        min: null,
        max: null,
    };
    assert.equal(validateActionParam(itemsParam, []), 'items 至少包含 1 项');
    assert.equal(validateActionParam(itemsParam, [{ prefab: 'twigs', amount: 3 }]), null);
    assert.equal(validateActionParam(itemsParam, [{ prefab: 'twigs', amount: 0 }]), '第 1 项数量需为 1-100 的整数');
    assert.equal(validateActionParam(itemsParam, [{ prefab: 'Bad Prefab', amount: 1 }]), '第 1 项 prefab 格式不合法');
    assert.equal(
        validateActionParam(
            itemsParam,
            Array.from({ length: 11 }, () => ({ prefab: 'twigs', amount: 1 })),
        ),
        'items 最多包含 10 项',
    );
});

test('validateActionParams reports all field errors at once', () => {
    const errors = validateActionParams(
        [
            numberParam,
            { ...numberParam, name: 'prefab', type: 'string', min: null, max: null },
        ],
        { value: 5 },
    );
    assert.deepEqual(Object.keys(errors).sort(), ['prefab', 'value']);
});

test('collectActionParams normalizes numbers, booleans, strings, and arrays', () => {
    const params = [
        { name: 'value', type: 'number', required: true, min: null, max: null, enum: [], pattern: '', description: '' },
        { name: 'enabled', type: 'bool', required: true, min: null, max: null, enum: [], pattern: '', description: '' },
        { name: 'prefab', type: 'string', required: false, min: null, max: null, enum: [], pattern: '', description: '' },
        { name: 'items', type: 'array', required: true, min: null, max: null, enum: [], pattern: '', description: '' },
        { name: 'optional', type: 'number', required: false, min: null, max: null, enum: [], pattern: '', description: '' },
    ];
    const out = collectActionParams(params, {
        value: '0.5',
        enabled: false,
        prefab: ' twigs ',
        items: [{ prefab: ' twigs ', amount: '3' }, { prefab: '', amount: 1 }],
    });
    assert.deepEqual(out, {
        value: 0.5,
        enabled: false,
        prefab: 'twigs',
        items: [{ prefab: 'twigs', amount: 3 }],
    });
});

test('confirm text must match meta.confirmText exactly', () => {
    assert.equal(isConfirmTextSatisfied(confirmMeta, 'kill'), true);
    assert.equal(isConfirmTextSatisfied(confirmMeta, ' kill'), false);
    assert.equal(isConfirmTextSatisfied(confirmMeta, 'kill '), false);
    assert.equal(isConfirmTextSatisfied(confirmMeta, ''), false);
    assert.equal(isConfirmTextSatisfied({ requiresConfirmText: false, confirmText: 'kill' }, ''), true);
    assert.equal(isConfirmTextSatisfied({ requiresConfirmText: true, confirmText: '' }, ''), false);
});

test('validateReason requires trimmed reason and enforces 200 char max', () => {
    assert.equal(validateReason({ requiresReason: true }, ''), '请填写操作原因');
    assert.equal(validateReason({ requiresReason: true }, '   '), '请填写操作原因');
    assert.equal(validateReason({ requiresReason: true }, '作弊行为'), null);
    assert.equal(validateReason({ requiresReason: false }, ''), null);
    assert.equal(validateReason({ requiresReason: false }, 'a'.repeat(200)), null);
    assert.equal(validateReason({ requiresReason: false }, 'a'.repeat(201)), '操作原因不能超过 200 个字符');
    assert.equal(validateReason({ requiresReason: false }, '字'.repeat(201)), '操作原因不能超过 200 个字符');
});

test('getBatchableActions filters batchable, enabled, and online-only world mismatch', () => {
    const actions = [
        action({ id: 'restore_vitals', batchable: true, enabled: true, onlineOnly: true }),
        action({ id: 'ban', batchable: true, enabled: true, onlineOnly: false, group: 'moderation' }),
        action({ id: 'set_moisture', batchable: true, enabled: false, onlineOnly: true }),
        action({ id: 'teleport_to_player', batchable: false, enabled: true, onlineOnly: true }),
    ];
    assert.deepEqual(
        getBatchableActions(actions, true).map((item) => item.id),
        ['restore_vitals', 'ban'],
    );
    assert.deepEqual(
        getBatchableActions(actions, false).map((item) => item.id),
        ['ban'],
    );
});

test('getQuickActions returns preferred actions in stable order and skips disabled/missing', () => {
    const actions = [
        action({ id: 'respawn' }),
        action({ id: 'kick' }),
        action({ id: 'restore_vitals' }),
        action({ id: 'set_godmode', enabled: false }),
        action({ id: 'ban', enabled: true }),
    ];
    assert.deepEqual(
        getQuickActions(actions).map((item) => item.id),
        ['restore_vitals', 'kick', 'respawn'],
    );
});

test('filterActions filters by group and keyword', () => {
    const actions = [
        action({ id: 'restore_vitals', group: 'vitals' }),
        action({ id: 'set_godmode', group: 'vitals' }),
        action({ id: 'ban', group: 'moderation' }),
    ];
    assert.equal(filterActions(actions, 'vitals').length, 2);
    assert.equal(filterActions(actions, 'moderation').length, 1);
    assert.equal(filterActions(actions, 'all', '无敌').length, 1);
    assert.equal(filterActions(actions, null, 'ban').length, 1);
});

test('summarizeResults counts confirmed, submitted, failed and partial failures', () => {
    const summary = summarizeResults([
        { kuId: 'KU_1', status: 'confirmed', ok: true, message: '', errorCode: '', before: null, after: null },
        { kuId: 'KU_2', status: 'submitted', ok: true, message: '', errorCode: '', before: null, after: null },
        { kuId: 'KU_3', status: 'failed', ok: false, message: 'x', errorCode: 'ERR', before: null, after: null },
    ]);
    assert.equal(summary.total, 3);
    assert.equal(summary.confirmed, 1);
    assert.equal(summary.submitted, 1);
    assert.equal(summary.failed, 1);
    assert.equal(summary.other, 0);
    assert.equal(summary.ok, 2);
    assert.equal(summary.partialFailure, true);

    const singleFail = summarizeResults([
        { kuId: 'KU_1', status: 'failed', ok: false, message: 'x', errorCode: 'ERR', before: null, after: null },
    ]);
    assert.equal(singleFail.failed, 1);
    assert.equal(singleFail.partialFailure, false);

    const empty = summarizeResults(null);
    assert.equal(empty.total, 0);
    assert.equal(empty.partialFailure, false);
});

test('buildOperationHistoryQuery maps filters and trims/omits empty values', () => {
    assert.deepEqual(
        buildOperationHistoryQuery({
            page: 2,
            pageSize: 50,
            operator: ' alice ',
            action: 'set_health',
            kuId: ' KU_1 ',
            status: 'failed',
            from: '2026-01-01',
            to: '2026-01-02',
        }),
        {
            page: 2,
            pageSize: 50,
            operator: 'alice',
            action: 'set_health',
            kuId: 'KU_1',
            status: 'failed',
            from: '2026-01-01',
            to: '2026-01-02',
        },
    );
    assert.deepEqual(buildOperationHistoryQuery({}), { page: 1, pageSize: 20 });
    assert.deepEqual(buildOperationHistoryQuery({ page: 0, pageSize: 500, operator: ' ', world: 'all' }), {
        page: 1,
        pageSize: 100,
    });
});

test('buildPlayerListQuery and buildPlayerHistoryQuery map filters', () => {
    assert.deepEqual(
        buildPlayerListQuery({ page: 1, pageSize: 20, q: ' wil ', status: 'online', role: 'admin', world: 'Master' }),
        { page: 1, pageSize: 20, q: 'wil', status: 'online', role: 'admin', world: 'Master' },
    );
    assert.deepEqual(buildPlayerListQuery({ world: 'all' }), { page: 1, pageSize: 20 });
    assert.deepEqual(
        buildPlayerHistoryQuery({ page: 3, pageSize: 10, types: ['log', ' operation ', ''], from: '2026-01-01' }),
        { page: 3, pageSize: 10, types: 'log,operation', from: '2026-01-01' },
    );
});

test('formatDateTime, formatRelativeTime, formatDuration, formatBytes and formatJson', () => {
    assert.equal(formatDateTime(''), '—');
    assert.equal(formatDateTime('not-a-date'), 'not-a-date');
    assert.equal(formatDateTime(new Date(2026, 0, 2, 3, 4, 5)), '2026-01-02 03:04:05');
    const now = new Date(2026, 0, 2, 12, 0, 0).getTime();
    assert.equal(formatRelativeTime(new Date(now - 30_000).toISOString(), now), '刚刚');
    assert.equal(formatRelativeTime(new Date(now - 5 * 60_000).toISOString(), now), '5 分钟前');
    assert.equal(formatRelativeTime(new Date(now - 3 * 3600_000).toISOString(), now), '3 小时前');
    assert.equal(formatRelativeTime(new Date(now - 2 * 86400_000).toISOString(), now), '2 天前');
    assert.equal(formatRelativeTime('', now), '—');
    assert.equal(formatDuration(250), '250 ms');
    assert.equal(formatDuration(1500), '1.5 s');
    assert.equal(formatDuration(65_000), '1 分 5 秒');
    assert.equal(formatDuration(-1), '—');
    assert.equal(formatBytes(0), '0 B');
    assert.equal(formatBytes(1024), '1.00 KB');
    assert.equal(formatBytes(1536), '1.50 KB');
    assert.equal(formatBytes(10 * 1024 * 1024), '10.0 MB');
    assert.equal(formatJson('{"a":1}'), '{\n  "a": 1\n}');
    assert.equal(formatJson('plain text'), 'plain text');
    assert.equal(formatJson(null), '—');
});

test('normalizeOnlineResult accepts aggregate and single-world shapes defensively', () => {
    const aggregate = normalizeOnlineResult({
        worlds: [
            {
                worldUuid: 'Master',
                requestedAt: '2026-12-16T00:00:00Z',
                players: [
                    {
                        kuId: 'KU_1',
                        name: 'Wilson',
                        prefab: 'wilson',
                        worldUuid: '',
                        health: { current: 100, max: 150, percent: 66.6 },
                        roles: ['admin'],
                    },
                ],
            },
        ],
        errors: [{ worldUuid: 'Caves', errorCode: 'ERR_WORLD_NOT_RUNNING', message: '世界未运行' }],
        requestedAt: '2026-12-16T00:00:00Z',
    });
    assert.equal(aggregate.worlds.length, 1);
    assert.equal(aggregate.worlds[0].players[0].worldUuid, 'Master');
    assert.equal(aggregate.worlds[0].players[0].health.current, 100);
    assert.deepEqual(aggregate.worlds[0].players[0].roles, ['admin']);
    assert.equal(aggregate.errors.length, 1);
    assert.equal(aggregate.errors[0].worldUuid, 'Caves');
    const flat = flattenOnlinePlayers(aggregate);
    assert.equal(flat.length, 1);
    assert.equal(flat[0].worldUuid, 'Master');

    const single = normalizeOnlineResult({
        worldUuid: 'Caves',
        requestedAt: '2026-12-16T00:00:00Z',
        players: [{ kuId: 'KU_2', name: 'Willow' }],
    });
    assert.equal(single.worlds.length, 1);
    assert.equal(single.worlds[0].worldUuid, 'Caves');
    assert.equal(single.worlds[0].players[0].worldUuid, 'Caves');
    assert.equal(flattenOnlinePlayers(single)[0].name, 'Willow');

    const malformed = normalizeOnlineResult('nope');
    assert.deepEqual(malformed, { worlds: [], errors: [], requestedAt: '' });
});

test('isValidKuId mirrors server KuID rules', () => {
    assert.equal(isValidKuId('KU_1'), true);
    assert.equal(isValidKuId(' KU_Alice_01 '), true);
    assert.equal(isValidKuId('KU_' + 'a'.repeat(61)), true);
    assert.equal(isValidKuId('KU_' + 'a'.repeat(62)), false);
    assert.equal(isValidKuId(''), false);
    assert.equal(isValidKuId('   '), false);
    assert.equal(isValidKuId('KU_'), false);
    assert.equal(isValidKuId('ku_1'), false);
    assert.equal(isValidKuId('KU_1-2'), false);
    assert.equal(isValidKuId('76561198000000000'), false);
    assert.equal(isValidKuId('Alice'), false);
    assert.equal(isValidKuId(null), false);
    assert.equal(isValidKuId(undefined), false);
    assert.equal(isValidKuId(123), false);
});

test('operationStatusTone maps statuses and playerBadges derives roles/status flags', () => {
    assert.equal(operationStatusTone('confirmed'), 'success');
    assert.equal(operationStatusTone('submitted'), 'running');
    assert.equal(operationStatusTone('failed'), 'error');
    assert.equal(operationStatusTone('unconfirmed'), 'warning');
    assert.equal(operationStatusTone('weird'), 'unknown');

    const badges = playerBadges(
        {
            kuId: 'KU_1',
            steamId: '',
            name: '',
            prefab: '',
            worldUuid: 'Master',
            day: 1,
            health: { current: 0, max: 0, percent: 0 },
            hunger: { current: 0, max: 0, percent: 0 },
            sanity: { current: 0, max: 0, percent: 0 },
            temperature: 0,
            moisture: 0,
            isGhost: true,
            isInvincible: true,
            position: { x: 0, z: 0 },
            equipment: { hand: '', head: '', body: '' },
            inventorySummary: { items: 0, backpackItems: 0 },
            roles: ['admin', 'banned'],
            sessionStartedAt: null,
        },
        ['whitelisted'],
    );
    assert.equal(badges.online, true);
    assert.equal(badges.ghost, true);
    assert.equal(badges.invincible, true);
    assert.equal(badges.admin, true);
    assert.equal(badges.whitelisted, true);
    assert.equal(badges.banned, true);
    assert.equal(playerBadges(null, []).online, false);
});

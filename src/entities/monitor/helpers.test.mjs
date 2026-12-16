import test from 'node:test';
import assert from 'node:assert/strict';
import {
    applySseEventToSnapshot,
    emptyMonitorSnapshot,
    extractSparklinePoints,
    filterMonitorPlayers,
    filterSparklineWindow,
    flattenSnapshotPlayers,
    formatBytes,
    formatDuration,
    healthTone,
    hungerTone,
    isAlertingPlayer,
    isLowHealth,
    isLowHunger,
    isLowSanity,
    normalizeOnlinePlayers,
    parseLuaJitSummary,
    playerOnlineDurationSec,
    sanityTone,
    sortAlertsNewestFirst,
    sortEventsNewestFirst,
    sortMonitorPlayers,
    vitalPercent,
} from './helpers.ts';
import { monitorSnapshotSchema } from './schemas.ts';

function envelope(payload, extra = {}) {
    return { epoch: 'e1', seq: 2, ts: '2026-12-16T10:00:00Z', payload, ...extra };
}

function baseSnapshot() {
    return monitorSnapshotSchema.parse({
        epoch: 'e1',
        seq: 1,
        ts: '2026-12-16T09:00:00Z',
        worlds: [
            {
                uuid: 'Master',
                name: 'Master',
                isMaster: true,
                running: true,
                cpuPercent: 10,
                rssBytes: 1024,
                playersOnline: 0,
            },
        ],
    });
}

test('applySseEventToSnapshot merges world state by uuid and appends history', () => {
    const base = baseSnapshot();
    const next = applySseEventToSnapshot(
        base,
        'world',
        envelope({ uuid: 'Master', name: 'Master', isMaster: true, running: false, cpuPercent: 55 }),
    );
    assert.equal(next.worlds.length, 1);
    assert.equal(next.worlds[0].running, false);
    assert.equal(next.worlds[0].cpuPercent, 55);
    assert.equal(next.worlds[0].name, 'Master');
    assert.equal(next.worldsHistory.Master.length, 1);
    assert.equal(base.worlds[0].running, true);
    assert.equal(next.seq, 2);
});

test('applySseEventToSnapshot adds a new world and keeps master ordering source data', () => {
    const base = baseSnapshot();
    const next = applySseEventToSnapshot(
        base,
        'world',
        envelope({ uuid: 'Caves', name: 'Caves', isMaster: false, running: true }),
    );
    assert.equal(next.worlds.length, 2);
    assert.equal(next.worlds[1].uuid, 'Caves');
});

test('applySseEventToSnapshot merges players snapshot and updates world online count', () => {
    const base = baseSnapshot();
    const next = applySseEventToSnapshot(
        base,
        'players',
        envelope({
            worldUuid: 'Master',
            ts: '2026-12-16T10:00:00Z',
            players: [
                {
                    kuId: 'KU_1',
                    name: 'Wilson',
                    worldUuid: 'Master',
                    health: { current: 100, max: 150, percent: 66.6 },
                },
            ],
        }),
    );
    assert.equal(next.players.length, 1);
    assert.equal(next.players[0].worldUuid, 'Master');
    assert.equal(next.players[0].players.length, 1);
    assert.equal(next.worlds[0].playersOnline, 1);
    assert.equal(flattenSnapshotPlayers(next).length, 1);
});

test('snapshot tolerates null nested player lists as empty world groups', () => {
    const snapshot = monitorSnapshotSchema.parse({
        epoch: 'e1',
        seq: 1,
        players: [{ worldUuid: 'Master', ts: '2026-12-16T10:00:00Z', players: null }],
    });
    assert.equal(snapshot.players.length, 1);
    assert.equal(snapshot.players[0].worldUuid, 'Master');
    assert.deepEqual(snapshot.players[0].players, []);
    assert.equal(flattenSnapshotPlayers(snapshot).length, 0);
});

test('applySseEventToSnapshot updates single player and creates missing world group', () => {
    const base = baseSnapshot();
    const first = applySseEventToSnapshot(
        base,
        'player',
        envelope({
            worldUuid: 'Master',
            ts: '2026-12-16T10:00:00Z',
            player: { kuId: 'KU_1', name: 'Wilson', worldUuid: 'Master', health: { current: 100, max: 150, percent: 66 } },
        }),
    );
    const second = applySseEventToSnapshot(
        first,
        'player',
        envelope({
            worldUuid: 'Master',
            ts: '2026-12-16T10:01:00Z',
            player: { kuId: 'KU_1', name: 'Wilson', worldUuid: 'Master', health: { current: 30, max: 150, percent: 20 } },
        }, { seq: 3 }),
    );
    assert.equal(second.players.length, 1);
    assert.equal(second.players[0].players.length, 1);
    assert.equal(second.players[0].players[0].health.percent, 20);
    assert.equal(second.worlds[0].playersOnline, 1);

    const otherWorld = applySseEventToSnapshot(
        second,
        'player',
        envelope({
            worldUuid: 'Caves',
            ts: '2026-12-16T10:02:00Z',
            player: { kuId: 'KU_2', name: 'Willow', worldUuid: 'Caves' },
        }, { seq: 4 }),
    );
    assert.equal(otherWorld.players.length, 2);
});

test('applySseEventToSnapshot prepends events, dedupes and caps timeline', () => {
    const base = baseSnapshot();
    const event = {
        type: 'join',
        time: '2026-12-16T10:00:00Z',
        worldUuid: 'Master',
        name: 'Wilson',
        kuId: 'KU_1',
        detail: 'joined',
    };
    const first = applySseEventToSnapshot(base, 'event', envelope(event));
    assert.equal(first.events.length, 1);
    const duplicate = applySseEventToSnapshot(first, 'event', envelope({ ...event, detail: 'other detail' }));
    assert.equal(duplicate.events.length, 1);
    assert.equal(duplicate.events[0].detail, 'joined');
    const newer = applySseEventToSnapshot(
        duplicate,
        'event',
        envelope({ ...event, time: '2026-12-16T10:01:00Z', type: 'death' }, { seq: 3 }),
    );
    assert.equal(newer.events.length, 2);
    assert.equal(newer.events[0].type, 'death');
});

test('applySseEventToSnapshot merges single alerts, replaces alert lists and caps at 100', () => {
    const base = baseSnapshot();
    const single = applySseEventToSnapshot(
        base,
        'alerts',
        envelope({ id: 'a1', rule: 'low_health', severity: 'warning', target: { kuId: 'KU_1' }, message: 'low', ts: '2026-12-16T10:00:00Z' }),
    );
    assert.equal(single.alerts.length, 1);
    const dup = applySseEventToSnapshot(
        single,
        'alerts',
        envelope({ id: 'a1', rule: 'low_health', severity: 'error', message: 'updated' }, { seq: 3 }),
    );
    assert.equal(dup.alerts.length, 1);
    assert.equal(dup.alerts[0].severity, 'error');
    assert.equal(dup.alerts[0].message, 'updated');

    const list = Array.from({ length: 105 }, (_, index) => ({
        id: `a-${index}`,
        rule: 'low_hunger',
        severity: 'warning',
        message: `m-${index}`,
    }));
    const replaced = applySseEventToSnapshot(single, 'alerts', envelope(list, { seq: 4 }));
    assert.equal(replaced.alerts.length, 100);
    assert.equal(replaced.alerts[0].id, 'a-5');
    assert.equal(replaced.alerts[99].id, 'a-104');
});

test('applySseEventToSnapshot updates jobs, system, luajit and snapshot', () => {
    let snapshot = baseSnapshot();
    snapshot = applySseEventToSnapshot(snapshot, 'job', envelope({ id: 1, kind: 'world.start', status: 'running' }));
    assert.equal(snapshot.jobs.length, 1);
    snapshot = applySseEventToSnapshot(snapshot, 'job', envelope({ id: 1, kind: 'world.start', status: 'failed' }, { seq: 3 }));
    assert.equal(snapshot.jobs.length, 1);
    assert.equal(snapshot.jobs[0].status, 'failed');
    snapshot = applySseEventToSnapshot(snapshot, 'job', envelope({ id: 2, kind: 'world.stop', status: 'running' }, { seq: 4 }));
    assert.equal(snapshot.jobs.length, 2);
    assert.equal(snapshot.jobs[0].id, 2);

    snapshot = applySseEventToSnapshot(
        snapshot,
        'system',
        envelope({ cpuPercent: 42, memPercent: 60, memUsed: 100, memTotal: 200, goRoutines: 10 }, { seq: 5 }),
    );
    assert.equal(snapshot.system.cpuPercent, 42);
    assert.equal(snapshot.system.memPercent, 60);

    snapshot = applySseEventToSnapshot(snapshot, 'luajit', envelope({ installed: true, version: '2.1.0' }, { seq: 6 }));
    assert.deepEqual(snapshot.luajit, { installed: true, version: '2.1.0' });

    const reset = applySseEventToSnapshot(snapshot, 'snapshot', envelope({
        epoch: 'e2',
        seq: 7,
        ts: '2026-12-16T11:00:00Z',
        worlds: [{ uuid: 'Caves', name: 'Caves' }],
    }));
    assert.equal(reset.epoch, 'e2');
    assert.equal(reset.seq, 7);
    assert.equal(reset.worlds[0].uuid, 'Caves');

    const ignored = applySseEventToSnapshot(snapshot, 'reset', envelope({ reason: 'reset' }));
    assert.equal(ignored, snapshot);
});

test('applySseEventToSnapshot ignores stale replay frames and keeps sequence monotonic', () => {
    const base = baseSnapshot();
    const stale = applySseEventToSnapshot(
        base,
        'world',
        envelope({ uuid: 'Master', name: 'Master', isMaster: true, running: false, cpuPercent: 99 }, { seq: 1 }),
    );
    assert.equal(stale, base);
    assert.equal(stale.seq, 1);

    const fresh = applySseEventToSnapshot(
        base,
        'world',
        envelope({ uuid: 'Master', name: 'Master', isMaster: true, running: false, cpuPercent: 50 }, { seq: 2 }),
    );
    assert.equal(fresh.seq, 2);
    assert.equal(fresh.worlds[0].cpuPercent, 50);
    assert.equal(fresh.worldsHistory.Master.length, 1);

    // A replay of the same sequence must not roll state or history back.
    const replay = applySseEventToSnapshot(
        fresh,
        'world',
        envelope({ uuid: 'Master', name: 'Master', isMaster: true, running: true, cpuPercent: 10 }, { seq: 2 }),
    );
    assert.equal(replay, fresh);
    assert.equal(replay.worldsHistory.Master.length, 1);

    // The first event without an existing snapshot is still applied.
    const firstEvent = applySseEventToSnapshot(
        undefined,
        'world',
        envelope({ uuid: 'Master', name: 'Master', isMaster: true, running: true }, { seq: 1 }),
    );
    assert.equal(firstEvent.seq, 1);
    assert.equal(firstEvent.worlds.length, 1);

    // An older snapshot cannot replace a newer baseline.
    const staleSnapshot = applySseEventToSnapshot(
        fresh,
        'snapshot',
        envelope({ epoch: 'e1', seq: 1, worlds: [{ uuid: 'Caves', name: 'Caves' }] }, { seq: 1 }),
    );
    assert.equal(staleSnapshot, fresh);

    // Same watermark snapshot refresh is allowed (it does not regress).
    const refreshed = applySseEventToSnapshot(
        fresh,
        'snapshot',
        envelope({ epoch: 'e1', seq: 2, worlds: [{ uuid: 'Caves', name: 'Caves' }] }, { seq: 2 }),
    );
    assert.equal(refreshed.seq, 2);
    assert.equal(refreshed.worlds[0].uuid, 'Caves');

    // Old-epoch data events are ignored after a new epoch snapshot.
    const newEpoch = applySseEventToSnapshot(
        fresh,
        'snapshot',
        envelope({ epoch: 'e2', seq: 1, worlds: [{ uuid: 'Master', name: 'Master' }] }, { epoch: 'e2', seq: 1 }),
    );
    const oldEpochEvent = applySseEventToSnapshot(
        newEpoch,
        'world',
        envelope({ uuid: 'Master', name: 'Master', isMaster: true, running: false }, { epoch: 'e1', seq: 99 }),
    );
    assert.equal(oldEpochEvent, newEpoch);
});

test('applySseEventToSnapshot handles flat snapshot player lists and unknown topics', () => {
    const snapshot = monitorSnapshotSchema.parse({
        epoch: 'e1',
        seq: 1,
        players: [{ kuId: 'KU_1', name: 'Wilson', worldUuid: 'Master' }],
    });
    const flat = flattenSnapshotPlayers(snapshot);
    assert.equal(flat.length, 1);
    assert.equal(flat[0].name, 'Wilson');
    const unchanged = applySseEventToSnapshot(snapshot, 'unknown', envelope({}));
    assert.equal(unchanged.seq, 2);
});

test('vital thresholds and tones follow health<25 hunger<15 sanity<15', () => {
    assert.equal(vitalPercent({ current: 50, max: 100, percent: 0 }), 50);
    assert.equal(vitalPercent({ percent: 130 }), 100);
    assert.equal(isLowHealth(24.9), true);
    assert.equal(isLowHealth(25), false);
    assert.equal(isLowHunger(14.9), true);
    assert.equal(isLowHunger(15), false);
    assert.equal(isLowSanity(14.9), true);
    assert.equal(isLowSanity(15), false);
    assert.equal(healthTone(14), 'critical');
    assert.equal(healthTone(20), 'danger');
    assert.equal(healthTone(30), 'normal');
    assert.equal(hungerTone(14), 'critical');
    assert.equal(hungerTone(20), 'normal');
    assert.equal(sanityTone(10), 'critical');
    assert.equal(isAlertingPlayer({ isGhost: false, health: { max: 150, percent: 20 }, hunger: { max: 150, percent: 80 }, sanity: { max: 200, percent: 80 } }), true);
    assert.equal(isAlertingPlayer({ isGhost: true, health: { max: 150, percent: 20 }, hunger: { max: 150, percent: 80 }, sanity: { max: 200, percent: 80 } }), false);
});

test('player sorting, filtering, duration and online fallback parsing', () => {
    const players = [
        { kuId: 'KU_1', name: 'Wilson', worldUuid: 'Master', health: { percent: 80, max: 100 }, hunger: { percent: 10, max: 100 }, sanity: { percent: 60, max: 100 }, isGhost: false, sessionStartedAt: '2026-12-16T09:00:00Z', updatedAt: '2026-12-16T10:00:00Z' },
        { kuId: 'KU_2', name: 'Willow', worldUuid: 'Master', health: { percent: 20, max: 100 }, hunger: { percent: 70, max: 100 }, sanity: { percent: 50, max: 100 }, isGhost: false },
        { kuId: 'KU_3', name: 'Wendy', worldUuid: 'Caves', health: { percent: 50, max: 100 }, hunger: { percent: 50, max: 100 }, sanity: { percent: 12, max: 100 }, isGhost: false },
    ];
    const parsed = monitorSnapshotSchema.parse({ epoch: 'e', seq: 1, players }).players;
    const flat = flattenSnapshotPlayers(monitorSnapshotSchema.parse({ epoch: 'e', seq: 1, players: parsed }));
    assert.equal(flat.length, 3);
    assert.deepEqual(sortMonitorPlayers(flat, 'health').map((p) => p.kuId), ['KU_2', 'KU_3', 'KU_1']);
    assert.deepEqual(sortMonitorPlayers(flat, 'hunger').map((p) => p.kuId), ['KU_1', 'KU_3', 'KU_2']);
    assert.deepEqual(sortMonitorPlayers(flat, 'sanity').map((p) => p.kuId), ['KU_3', 'KU_2', 'KU_1']);
    assert.deepEqual(sortMonitorPlayers(flat, 'name').map((p) => p.name), ['Wendy', 'Willow', 'Wilson']);
    assert.deepEqual(filterMonitorPlayers(flat, { onlyAlert: true }).map((p) => p.kuId), ['KU_1', 'KU_2', 'KU_3']);
    assert.equal(playerOnlineDurationSec(players[0], '2026-12-16T10:00:00Z'), 3600);
    assert.equal(playerOnlineDurationSec({ sessionStartedAt: null }), null);

    const online = normalizeOnlinePlayers({
        requestedAt: '2026-12-16T10:00:00Z',
        worlds: [
            { worldUuid: 'Master', players: [{ kuId: 'KU_1', name: 'Wilson' }] },
            { worldUuid: 'Caves', players: [{ kuId: 'KU_2', name: 'Willow', worldUuid: 'Caves' }] },
        ],
    });
    assert.equal(online.length, 2);
    assert.equal(online[0].worldUuid, 'Master');
    assert.equal(online[0].updatedAt, '2026-12-16T10:00:00Z');
    assert.equal(online[1].worldUuid, 'Caves');
});

test('sparkline extraction uses history and falls back to current world point', () => {
    const withHistory = monitorSnapshotSchema.parse({
        epoch: 'e',
        seq: 1,
        ts: '2026-12-16T10:00:10Z',
        worlds: [{ uuid: 'Master', name: 'Master', cpuPercent: 30, rssBytes: 4096, playersOnline: 2 }],
        worldsHistory: {
            Master: [
                { ts: '2026-12-16T09:55:00Z', cpuPercent: 10, rssBytes: 2048, playersOnline: 0 },
                { ts: '2026-12-16T09:58:00Z', cpuPercent: 20, rssBytes: 3072, playersOnline: 1 },
                { ts: '2026-12-16T10:00:00Z', cpuPercent: 30, rssBytes: 4096, playersOnline: 2 },
            ],
        },
    });
    const cpu = extractSparklinePoints(withHistory, 'Master', 'cpu');
    assert.deepEqual(cpu.map((p) => p.value), [10, 20, 30]);
    const windowed = filterSparklineWindow(cpu, 180);
    assert.deepEqual(windowed.map((p) => p.value), [20, 30]);
    assert.deepEqual(extractSparklinePoints(withHistory, 'Master', 'players').map((p) => p.value), [0, 1, 2]);

    const withoutHistory = monitorSnapshotSchema.parse({
        epoch: 'e',
        seq: 1,
        worlds: [{ uuid: 'Master', cpuPercent: 30, rssBytes: 4096, playersOnline: 2 }],
    });
    assert.deepEqual(extractSparklinePoints(withoutHistory, 'Master', 'rss').map((p) => p.value), [4096]);
    assert.deepEqual(extractSparklinePoints(withoutHistory, 'Missing', 'cpu'), []);
});

test('alert/event sorting, luajit summary parsing and formatters', () => {
    const alerts = [
        { id: 'old', ts: '2026-12-16T09:00:00Z', rule: 'r', severity: 'info', target: {}, message: '', read: false },
        { id: 'new', ts: '2026-12-16T10:00:00Z', rule: 'r', severity: 'info', target: {}, message: '', read: false },
    ];
    assert.deepEqual(sortAlertsNewestFirst(alerts).map((a) => a.id), ['new', 'old']);
    const events = [
        { type: 'a', time: '2026-12-16T09:00:00Z', worldUuid: '', name: '', kuId: '', role: '', detail: '' },
        { type: 'b', time: '2026-12-16T10:00:00Z', worldUuid: '', name: '', kuId: '', role: '', detail: '' },
    ];
    assert.deepEqual(sortEventsNewestFirst(events).map((e) => e.type), ['b', 'a']);

    assert.deepEqual(parseLuaJitSummary({ installed: true, version: '2.1.0' }), {
        installed: true,
        version: '2.1.0',
    });
    assert.equal(parseLuaJitSummary('nope'), null);
    assert.equal(parseLuaJitSummary([{ installed: true, version: '2.1.0' }]).version, '2.1.0');

    assert.equal(formatBytes(0), '0 B');
    assert.equal(formatBytes(1536), '1.50 KB');
    assert.equal(formatDuration(0), '0秒');
    assert.equal(formatDuration(59), '59秒');
    assert.equal(formatDuration(90), '1分30秒');
    assert.equal(formatDuration(3660), '1小时1分');
    assert.equal(formatDuration(90000), '1天1小时');
    assert.equal(emptyMonitorSnapshot('e', 3).seq, 3);
});

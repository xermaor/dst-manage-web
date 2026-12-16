import test from 'node:test';
import assert from 'node:assert/strict';
import {
    actionDisplayText,
    buildDeleteLogsPayload,
    buildPlayerLogQuery,
    buildStatQuery,
    clampPage,
    formatAxisBucket,
    formatLogTime,
    totalPages,
} from './helpers.ts';

test('buildPlayerLogQuery trims filters and omits blank fields', () => {
    assert.deepEqual(
        buildPlayerLogQuery(
            {
                name: ' Wilson ',
                kuId: ' KU_1 ',
                steamId: '',
                role: '  ',
                action: 'Join',
                ip: '1.2.3.4',
            },
            2,
            50,
        ),
        {
            page: 2,
            pageSize: 50,
            name: 'Wilson',
            kuId: 'KU_1',
            action: 'Join',
            ip: '1.2.3.4',
        },
    );
});

test('buildPlayerLogQuery normalizes invalid pagination', () => {
    assert.deepEqual(buildPlayerLogQuery(null, 0, 0), { page: 1, pageSize: 20 });
    assert.deepEqual(buildPlayerLogQuery({}, -3, 12.9), { page: 1, pageSize: 12 });
});

test('totalPages and clampPage keep page within bounds', () => {
    assert.equal(totalPages(0, 20), 0);
    assert.equal(totalPages(101, 20), 6);
    assert.equal(clampPage(8, 101, 20), 6);
    assert.equal(clampPage(2, 101, 20), 2);
    assert.equal(clampPage(5, 0, 20), 1);
    assert.equal(clampPage(0, 50, 20), 1);
});

test('buildDeleteLogsPayload validates ids/all combinations', () => {
    assert.deepEqual(buildDeleteLogsPayload([3, 1, 3, -1, 2.5], false), {
        ok: true,
        payload: { ids: [3, 1] },
    });
    assert.deepEqual(buildDeleteLogsPayload([], true), { ok: true, payload: { all: true } });
    assert.equal(buildDeleteLogsPayload([], false).ok, false);
    assert.equal(buildDeleteLogsPayload([1], true).ok, false);
});

test('buildStatQuery trims values and uppercases unit', () => {
    assert.deepEqual(
        buildStatQuery({ startDate: ' 2026-01-01T00:00:00Z ', endDate: '', N: 15.7, unit: 'day' }),
        { startDate: '2026-01-01T00:00:00Z', N: 15, unit: 'DAY' },
    );
    assert.deepEqual(buildStatQuery({ N: 0 }), {});
});

test('formatLogTime and actionDisplayText provide display fallbacks', () => {
    assert.equal(formatLogTime('2026-01-02T03:04:05'), formatLogTime(new Date(2026, 0, 2, 3, 4, 5)));
    assert.equal(formatLogTime(''), '—');
    assert.equal(actionDisplayText('[JoinAnnouncement]', ''), 'JoinAnnouncement');
    assert.equal(actionDisplayText('[JoinAnnouncement]', '加入游戏'), '加入游戏');
    assert.equal(actionDisplayText('', ''), '—');
});

test('formatAxisBucket formats day and month buckets', () => {
    const stamp = new Date(2026, 2, 15, 8, 0, 0).getTime();
    assert.equal(formatAxisBucket(stamp, 'DAY'), '2026-03-15');
    assert.equal(formatAxisBucket(stamp, 'MONTH'), '2026-03');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
    LogRingBuffer,
    appendCappedLines,
    appendConsoleHistory,
    appendLogLine,
    changedConfigFields,
    configFieldLabel,
    diffConfigFields,
    filterLogLines,
    formatBytes,
    formatDateTime,
    formatRelativeTime,
    hasConfigChanges,
    hasEtagChanged,
    isValidConfirmName,
    normalizeEtag,
    parseConsoleHistory,
    parseLogEventData,
    parseLogSnapshotData,
    parseStreamErrorMessage,
    worldStatusTone,
    worldTypeOf,
} from './helpers.ts';

test('normalizeEtag strips weak markers, quotes and whitespace', () => {
    assert.equal(normalizeEtag('  "abc123" '), 'abc123');
    assert.equal(normalizeEtag('W/"abc123"'), 'abc123');
    assert.equal(normalizeEtag('w/ "abc"'), 'abc');
    assert.equal(normalizeEtag('abc'), 'abc');
    assert.equal(normalizeEtag(''), '');
    assert.equal(normalizeEtag(null), '');
    assert.equal(normalizeEtag(undefined), '');
});

test('hasEtagChanged compares normalized etags and ignores empty server etag', () => {
    assert.equal(hasEtagChanged('abc', 'abc'), false);
    assert.equal(hasEtagChanged('"abc"', 'W/abc'), false);
    assert.equal(hasEtagChanged('abc', 'def'), true);
    assert.equal(hasEtagChanged('', 'abc'), true);
    assert.equal(hasEtagChanged('abc', ''), false);
    assert.equal(hasEtagChanged('abc', null), false);
    assert.equal(hasEtagChanged(null, null), false);
});

test('diffConfigFields returns only changed fields', () => {
    const base = {
        serverIni: '[network]\nserver_port = 10999',
        levelDataOverride: 'return {}',
        modOverrides: 'return {}',
    };
    assert.deepEqual(diffConfigFields(base, { ...base }), {});
    assert.equal(hasConfigChanges(base, { ...base }), false);

    const draft = {
        serverIni: '[network]\nserver_port = 11000',
        levelDataOverride: 'return {}',
        modOverrides: 'return { ["1"] = { enabled = true } }',
    };
    const diff = diffConfigFields(base, draft);
    assert.deepEqual(diff, {
        serverIni: draft.serverIni,
        modOverrides: draft.modOverrides,
    });
    assert.equal('levelDataOverride' in diff, false);
    assert.equal(hasConfigChanges(base, draft), true);
    assert.deepEqual(changedConfigFields(base, draft), ['serverIni', 'modOverrides']);
    assert.deepEqual(changedConfigFields(base, { ...base }), []);

    assert.deepEqual(diffConfigFields(null, { serverIni: 'x' }), { serverIni: 'x' });
    assert.equal(configFieldLabel('levelDataOverride'), 'leveldataoverride.lua');
    assert.equal(configFieldLabel('unknownField'), 'unknownField');
});

test('isValidConfirmName accepts trimmed world name or uuid only', () => {
    assert.equal(isValidConfirmName('Master', 'Master', 'Master-uuid'), true);
    assert.equal(isValidConfirmName('  Master  ', 'Master', 'Master-uuid'), true);
    assert.equal(isValidConfirmName('Master-uuid', 'Master', 'Master-uuid'), true);
    assert.equal(isValidConfirmName('master', 'Master', 'Master-uuid'), false);
    assert.equal(isValidConfirmName('', 'Master', 'Master-uuid'), false);
    assert.equal(isValidConfirmName('   ', 'Master', 'Master-uuid'), false);
    assert.equal(isValidConfirmName('Other', 'Master', 'Master-uuid'), false);
    assert.equal(isValidConfirmName(null, 'Master', 'Master-uuid'), false);
    assert.equal(isValidConfirmName('Master', '', ''), false);
});

test('log line append caps the ring buffer at the requested size', () => {
    assert.deepEqual(appendCappedLines([], ['a', 'b'], 5), ['a', 'b']);
    assert.deepEqual(appendCappedLines(['a', 'b'], ['c', 'd'], 3), ['b', 'c', 'd']);
    assert.deepEqual(appendCappedLines(['a', 'b'], ['c'], 2), ['b', 'c']);
    assert.deepEqual(appendCappedLines(['a'], ['b'], 0), []);
    assert.deepEqual(appendLogLine(['1', '2'], '3', 2), ['2', '3']);
    assert.deepEqual(appendCappedLines(['a'], ['b'], Number.NaN), ['a', 'b']);
    assert.deepEqual(appendCappedLines(['a'], ['b'], 1.9), ['b']);

    const input = ['a', 'b'];
    const output = appendCappedLines(input, ['c'], 10);
    assert.deepEqual(input, ['a', 'b']);
    assert.deepEqual(output, ['a', 'b', 'c']);

    const buffer = new LogRingBuffer(3);
    buffer.append('l1');
    buffer.appendMany(['l2', 'l3', 'l4']);
    assert.equal(buffer.size, 3);
    assert.deepEqual(buffer.toArray(), ['l2', 'l3', 'l4']);
    buffer.clear();
    assert.deepEqual(buffer.toArray(), []);
    assert.equal(buffer.size, 0);

    const zeroBuffer = new LogRingBuffer(0);
    zeroBuffer.append('ignored');
    assert.deepEqual(zeroBuffer.toArray(), []);
});

test('log snapshot and event parsing', () => {
    assert.deepEqual(parseLogSnapshotData('{"worldUuid":"Master","path":"/tmp/log.txt","lines":["a","b"],"totalBytes":42,"updatedAt":"2026-12-16T10:00:00Z"}'), {
        lines: ['a', 'b'],
        path: '/tmp/log.txt',
        totalBytes: 42,
        updatedAt: '2026-12-16T10:00:00Z',
    });
    assert.deepEqual(parseLogSnapshotData({ lines: ['x', 3] }), {
        lines: ['x'],
        path: '',
        totalBytes: 0,
        updatedAt: null,
    });
    assert.equal(parseLogSnapshotData('not json'), null);
    assert.equal(parseLogSnapshotData('{}'), null);
    assert.equal(parseLogSnapshotData({ lines: 'nope' }), null);
    assert.equal(parseLogSnapshotData(null), null);

    assert.equal(parseLogEventData('{"line":"hello"}'), 'hello');
    assert.equal(parseLogEventData('{"line":""}'), '');
    assert.equal(parseLogEventData('not json'), null);
    assert.equal(parseLogEventData('{}'), null);
    assert.equal(parseLogEventData({ line: 'direct' }), 'direct');
    assert.equal(parseLogEventData(null), null);

    assert.equal(parseStreamErrorMessage('{"message":"boom"}'), 'boom');
    assert.equal(parseStreamErrorMessage('plain error'), 'plain error');
    assert.equal(parseStreamErrorMessage('{}'), null);

    const lines = ['Server starting', 'Player joined: Wilson', 'ERROR: lua failure'];
    assert.deepEqual(filterLogLines(lines, 'player'), ['Player joined: Wilson']);
    assert.deepEqual(filterLogLines(lines, '  error '), ['ERROR: lua failure']);
    assert.deepEqual(filterLogLines(lines, ''), lines);
    assert.notEqual(filterLogLines(lines, ''), lines);
});

test('formatBytes formats binary units', () => {
    assert.equal(formatBytes(0), '0 B');
    assert.equal(formatBytes(-5), '0 B');
    assert.equal(formatBytes(512), '512 B');
    assert.equal(formatBytes(1024), '1.00 KB');
    assert.equal(formatBytes(10 * 1024 * 1024), '10.0 MB');
    assert.equal(formatBytes(3 * 1024 * 1024 * 1024), '3.00 GB');
    assert.equal(formatBytes(Number.NaN), '0 B');
});

test('formatDateTime and formatRelativeTime format and parse timestamps', () => {
    const local = new Date(2026, 11, 16, 9, 5, 7);
    assert.equal(formatDateTime(local), '2026-12-16 09:05:07');
    assert.equal(formatDateTime(null), '—');
    assert.equal(formatDateTime('not-a-date'), '—');

    const now = new Date(2026, 11, 16, 12, 0, 0);
    assert.equal(formatRelativeTime(new Date(now.getTime() - 10_000), now), '刚刚');
    assert.equal(formatRelativeTime(new Date(now.getTime() - 5 * 60_000), now), '5 分钟前');
    assert.equal(formatRelativeTime(new Date(now.getTime() - 3 * 3_600_000), now), '3 小时前');
    assert.equal(formatRelativeTime(new Date(now.getTime() - 2 * 86_400_000), now), '2 天前');
    assert.equal(formatRelativeTime(new Date(now.getTime() + 60_000), now), '刚刚');
    assert.equal(formatRelativeTime(new Date(2026, 0, 1, 8, 30, 0), now), '2026-01-01 08:30:00');
    assert.equal(formatRelativeTime(null, now), '—');
});

test('world classification and status tone', () => {
    assert.equal(worldTypeOf({ isMaster: true, name: 'Master', uuid: 'Master' }), 'master');
    assert.equal(worldTypeOf({ isMaster: false, name: 'Master', uuid: 'Master' }), 'master');
    assert.equal(worldTypeOf({ isMaster: false, name: 'Caves', uuid: 'Caves' }), 'caves');
    assert.equal(worldTypeOf({ isMaster: false, name: 'Cave_2', uuid: 'x' }), 'caves');
    assert.equal(worldTypeOf({ isMaster: false, name: 'Custom', uuid: 'uuid-1' }), 'custom');

    assert.equal(worldStatusTone({ running: true, status: 'stopped' }), 'running');
    assert.equal(worldStatusTone({ running: false, status: 'running' }), 'running');
    assert.equal(worldStatusTone({ running: false, status: 'stopped' }), 'stopped');
    assert.equal(worldStatusTone({ running: false, status: 'failed' }), 'error');
    assert.equal(worldStatusTone({ running: false, status: 'starting' }), 'pending');
    assert.equal(worldStatusTone({ running: false, status: 'mystery' }), 'stopped');
});

test('console history helpers cap and tolerate corrupt storage', () => {
    const history = appendConsoleHistory([], { command: 'c_announce("hi")', at: 100 }, 3);
    assert.equal(history.length, 1);
    const next = appendConsoleHistory(history, { command: 'c_save()', at: 200, success: true }, 2);
    assert.deepEqual(next.map((entry) => entry.command), ['c_save()', 'c_announce("hi")']);
    assert.equal(appendConsoleHistory(history, { command: 'x', at: 1 }, 0).length, 0);

    const parsed = parseConsoleHistory(JSON.stringify([
        { command: 'c_save()', at: 200, success: true, message: 'ok' },
        { command: '', at: 1 },
        null,
        { command: 'c_respawn()', at: 'bad' },
    ]));
    assert.equal(parsed.length, 2);
    assert.equal(parsed[0].command, 'c_save()');
    assert.equal(parsed[0].success, true);
    assert.equal(parsed[1].command, 'c_respawn()');
    assert.equal(typeof parsed[1].at, 'number');
    assert.deepEqual(parseConsoleHistory('not json'), []);
    assert.deepEqual(parseConsoleHistory(null), []);
});

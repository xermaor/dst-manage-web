import test from 'node:test';
import assert from 'node:assert/strict';
import { buildStreamUrl, isStaleCursor, nextBackoff, parseCursor } from './sse.ts';

test('parseCursor parses epoch:seq and rejects invalid cursors', () => {
    assert.deepEqual(parseCursor('e1:123'), { epoch: 'e1', seq: 123 });
    assert.deepEqual(parseCursor('  epoch-2:0  '), { epoch: 'epoch-2', seq: 0 });

    assert.equal(parseCursor(''), null);
    assert.equal(parseCursor(null), null);
    assert.equal(parseCursor(undefined), null);
    assert.equal(parseCursor('e1'), null);
    assert.equal(parseCursor('e1:abc'), null);
    assert.equal(parseCursor('e1:-1'), null);
    assert.equal(parseCursor(':12'), null);
    assert.equal(parseCursor('e1:'), null);
});

test('isStaleCursor rejects replayed/monotonic regressions but allows control refreshes', () => {
    assert.equal(isStaleCursor('e1:5', 'e1:4'), true);
    assert.equal(isStaleCursor('e1:5', 'e1:5'), true);
    assert.equal(isStaleCursor('e1:5', 'e1:6'), false);
    assert.equal(isStaleCursor('e1:5', 'e2:1'), false);
    assert.equal(isStaleCursor(null, 'e1:1'), false);
    assert.equal(isStaleCursor('e1:5', 'bad'), false);
    // Control frames may repeat the current sequence, but never move backwards.
    assert.equal(isStaleCursor('e1:5', 'e1:5', true), false);
    assert.equal(isStaleCursor('e1:5', 'e1:4', true), true);
});

test('nextBackoff grows exponentially, caps at 15s, and is deterministic with injected random', () => {
    const max = () => 1;
    assert.equal(nextBackoff(0, max), 1000);
    assert.equal(nextBackoff(1, max), 2000);
    assert.equal(nextBackoff(2, max), 4000);
    assert.equal(nextBackoff(3, max), 8000);
    assert.equal(nextBackoff(4, max), 15000);
    assert.equal(nextBackoff(10, max), 15000);

    const min = () => 0;
    assert.equal(nextBackoff(0, min), 500);
    assert.equal(nextBackoff(1, min), 1000);
    assert.equal(nextBackoff(4, min), 7500);
    assert.equal(nextBackoff(10, min), 7500);

    assert.equal(nextBackoff(-5, max), 1000);
    for (let attempt = 0; attempt < 12; attempt += 1) {
        for (const sample of [0, 0.25, 0.5, 0.75, 1]) {
            const delay = nextBackoff(attempt, () => sample);
            assert.ok(delay >= 500);
            assert.ok(delay <= 15000);
        }
    }
});

test('buildStreamUrl encodes topics, world and cursor', () => {
    assert.equal(
        buildStreamUrl('/api/v2/monitor/stream', {
            topics: ['world', 'players'],
            world: 'Master',
            cursor: 'e1:123',
        }),
        '/api/v2/monitor/stream?topics=world,players&world=Master&cursor=e1%3A123',
    );

    assert.equal(buildStreamUrl('/api/v2/monitor/stream'), '/api/v2/monitor/stream');
    assert.equal(
        buildStreamUrl('/api/v2/monitor/stream', { world: 'Master World/A' }),
        '/api/v2/monitor/stream?world=Master%20World%2FA',
    );
    assert.equal(
        buildStreamUrl('/api/v2/monitor/stream?x=1', { cursor: 'epoch:42' }),
        '/api/v2/monitor/stream?x=1&cursor=epoch%3A42',
    );
    assert.equal(
        buildStreamUrl('/api/v2/monitor/stream', { topics: ['', ' ', 'world'] }),
        '/api/v2/monitor/stream?topics=world',
    );
    assert.equal(
        buildStreamUrl('/api/v2/monitor/stream', { topics: ['a b', 'c/d'] }),
        '/api/v2/monitor/stream?topics=a%20b,c%2Fd',
    );
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { monitorSnapshotSchema, sseEnvelopeSchema } from './schemas.ts';

test('monitorSnapshotSchema parses minimal and full snapshots', () => {
    const minimal = monitorSnapshotSchema.parse({ epoch: 'e1', seq: 1 });
    assert.equal(minimal.epoch, 'e1');
    assert.equal(minimal.seq, 1);

    const full = monitorSnapshotSchema.parse({
        epoch: 'e1',
        seq: 120,
        ts: '2026-12-16T09:00:00Z',
        worlds: [{ uuid: 'Master', running: true }],
        players: [{ kuId: 'KU_1' }],
        events: [{ type: 'death' }],
        alerts: [{ rule: 'low_health', severity: 'warning' }],
        jobs: [{ id: 42, status: 'running' }],
        luajit: [{ installed: true }],
        system: { cpu: 12.5 },
    });
    assert.equal(full.worlds?.length, 1);
    assert.equal(full.players?.length, 1);
    assert.equal(full.jobs?.length, 1);
    assert.deepEqual(full.system, { cpu: 12.5 });
});

test('monitorSnapshotSchema rejects missing or mistyped epoch/seq', () => {
    assert.equal(monitorSnapshotSchema.safeParse({ epoch: 'e1' }).success, false);
    assert.equal(monitorSnapshotSchema.safeParse({ seq: 1 }).success, false);
    assert.equal(monitorSnapshotSchema.safeParse({ epoch: 'e1', seq: '1' }).success, false);
    assert.equal(monitorSnapshotSchema.safeParse({ epoch: 1, seq: 1 }).success, false);
    assert.equal(
        monitorSnapshotSchema.safeParse({ epoch: 'e1', seq: 1, worlds: 'Master' }).success,
        false,
    );
});

test('sseEnvelopeSchema parses envelopes with any payload', () => {
    const parsed = sseEnvelopeSchema.parse({
        epoch: 'e1',
        seq: 123,
        ts: '2026-12-16T09:00:00Z',
        payload: { worldUuid: 'Master', players: [] },
    });
    assert.equal(parsed.epoch, 'e1');
    assert.equal(parsed.seq, 123);
    assert.deepEqual(parsed.payload, { worldUuid: 'Master', players: [] });

    assert.equal(sseEnvelopeSchema.parse({ payload: null }).payload, null);
});

test('sseEnvelopeSchema rejects invalid metadata and missing payload', () => {
    assert.equal(sseEnvelopeSchema.safeParse({ epoch: 1, payload: null }).success, false);
    assert.equal(sseEnvelopeSchema.safeParse({ seq: '5', payload: null }).success, false);
    assert.equal(sseEnvelopeSchema.safeParse({ epoch: 'e1', seq: 1 }).success, false);
});

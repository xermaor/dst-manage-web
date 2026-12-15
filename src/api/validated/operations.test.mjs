import test from 'node:test';
import assert from 'node:assert/strict';
import { operationJobSchema } from '../../lib/schemas/operations.ts';

test('operationJobSchema parses GORM fields with uppercase keys', () => {
    const parsed = operationJobSchema.parse({
        ID: 42,
        CreatedAt: '2026-12-16T01:00:00Z',
        UpdatedAt: '2026-12-16T01:05:00Z',
        DeletedAt: null,
        kind: 'backup',
        clusterName: 'Cluster_1',
        target: 'Master',
        status: 'running',
        progress: 50,
        message: 'working',
        error: '',
        result: '{}',
        startedAt: '2026-12-16T01:01:00Z',
        finishedAt: null,
        extraField: 'kept out of the normalized shape',
    });

    assert.deepEqual(parsed, {
        id: '42',
        createdAt: '2026-12-16T01:00:00Z',
        updatedAt: '2026-12-16T01:05:00Z',
        deletedAt: null,
        kind: 'backup',
        clusterName: 'Cluster_1',
        target: 'Master',
        status: 'running',
        progress: 50,
        message: 'working',
        error: '',
        result: '{}',
        startedAt: '2026-12-16T01:01:00Z',
        finishedAt: null,
    });
});

test('operationJobSchema parses lowercase keys, string IDs and defaults', () => {
    const parsed = operationJobSchema.parse({
        id: '7',
        status: 'succeeded',
    });

    assert.equal(parsed.id, '7');
    assert.equal(parsed.status, 'succeeded');
    assert.equal(parsed.progress, 0);
    assert.equal(parsed.kind, '');
    assert.equal(parsed.clusterName, '');
    assert.equal(parsed.target, '');
    assert.equal(parsed.message, '');
    assert.equal(parsed.error, '');
    assert.equal(parsed.result, '');
    assert.equal(parsed.createdAt, null);
    assert.equal(parsed.updatedAt, null);
    assert.equal(parsed.deletedAt, null);
    assert.equal(parsed.startedAt, null);
    assert.equal(parsed.finishedAt, null);
});

test('operationJobSchema accepts numeric string ID and progress, and pending status default', () => {
    const parsed = operationJobSchema.parse({
        ID: '15',
        progress: '75',
    });

    assert.equal(parsed.id, '15');
    assert.equal(parsed.progress, 75);
    assert.equal(parsed.status, 'pending');

    assert.equal(operationJobSchema.parse({ id: 0 }).id, '0');
    assert.equal(operationJobSchema.parse({ progress: null }).progress, 0);
});

test('operationJobSchema rejects invalid progress and invalid IDs', () => {
    assert.throws(() => operationJobSchema.parse({ ID: true }));
    assert.throws(() => operationJobSchema.parse({ progress: 'not-a-number' }));
});

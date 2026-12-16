import test from 'node:test';
import assert from 'node:assert/strict';
import { jobSchema, jobStatusSchema } from './schemas.ts';

function validJob(overrides = {}) {
    return {
        id: 42,
        kind: 'luajit.update',
        clusterName: 'Cluster_1',
        target: 'Master',
        targetId: 'local',
        installationId: 'default',
        operator: 'admin',
        status: 'running',
        progress: 55,
        message: 'verifying sha256',
        error: '',
        errorCode: '',
        stage: 'download',
        detail: { file: 'luajit.zip' },
        currentBytes: 1024,
        totalBytes: 4096,
        cancelable: true,
        result: null,
        startedAt: '2026-12-16T09:00:00Z',
        finishedAt: null,
        createdAt: '2026-12-16T08:59:59Z',
        ...overrides,
    };
}

test('jobSchema parses a v2 job DTO', () => {
    const parsed = jobSchema.parse(validJob());
    assert.equal(parsed.id, 42);
    assert.equal(parsed.status, 'running');
    assert.equal(parsed.progress, 55);
    assert.equal(parsed.currentBytes, 1024);
    assert.equal(parsed.cancelable, true);
    assert.equal(parsed.finishedAt, null);
    assert.equal(parsed.kind, 'luajit.update');
});

test('jobSchema allows optional nullable metadata and null timestamps', () => {
    const parsed = jobSchema.parse(
        validJob({
            clusterName: undefined,
            target: undefined,
            targetId: null,
            operator: undefined,
            message: null,
            error: null,
            errorCode: null,
            stage: null,
            detail: undefined,
            result: { jobId: 42 },
            status: 'succeeded',
            progress: 100,
            cancelable: false,
            startedAt: null,
            finishedAt: '2026-12-16T09:05:00Z',
            createdAt: undefined,
        }),
    );
    assert.equal(parsed.status, 'succeeded');
    assert.equal(parsed.target, undefined);
    assert.equal(parsed.finishedAt, '2026-12-16T09:05:00Z');
});

test('jobSchema rejects invalid status and missing required fields', () => {
    assert.equal(jobSchema.safeParse(validJob({ status: 'done' })).success, false);
    assert.equal(jobSchema.safeParse(validJob({ id: '42' })).success, false);
    assert.equal(jobSchema.safeParse(validJob({ cancelable: undefined })).success, false);
    assert.equal(jobSchema.safeParse(validJob({ currentBytes: undefined })).success, false);
    assert.equal(jobSchema.safeParse(validJob({ startedAt: undefined })).success, false);
    assert.equal(jobSchema.safeParse(validJob({ progress: '55' })).success, false);
});

test('jobStatusSchema accepts the documented terminal and active states only', () => {
    for (const status of ['pending', 'running', 'cancelling', 'succeeded', 'failed', 'cancelled', 'interrupted']) {
        assert.equal(jobStatusSchema.safeParse(status).success, true);
    }
    assert.equal(jobStatusSchema.safeParse('queued').success, false);
    assert.equal(jobSchema.safeParse(validJob({ status: 'cancelling', cancelable: false })).success, true);
});

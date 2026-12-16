import test from 'node:test';
import assert from 'node:assert/strict';
import {
    clampProgress,
    countActiveJobs,
    formatBytes,
    isActiveJob,
    jobStatusTone,
    parseJob,
    parseJobList,
} from './helpers.ts';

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

test('countActiveJobs counts pending, running and cancelling jobs only', () => {
    const jobs = [
        { status: 'pending' },
        { status: 'running' },
        { status: 'cancelling' },
        { status: 'succeeded' },
        { status: 'failed' },
        { status: 'cancelled' },
        { status: 'interrupted' },
    ];
    assert.equal(countActiveJobs(jobs), 3);
    assert.equal(countActiveJobs([]), 0);
    assert.equal(isActiveJob('pending'), true);
    assert.equal(isActiveJob('running'), true);
    assert.equal(isActiveJob('cancelling'), true);
    assert.equal(isActiveJob('succeeded'), false);
    assert.equal(isActiveJob('unknown'), false);
});

test('jobStatusTone maps each job status to a pill tone', () => {
    assert.equal(jobStatusTone('pending'), 'pending');
    assert.equal(jobStatusTone('running'), 'running');
    assert.equal(jobStatusTone('cancelling'), 'pending');
    assert.equal(jobStatusTone('succeeded'), 'success');
    assert.equal(jobStatusTone('failed'), 'error');
    assert.equal(jobStatusTone('cancelled'), 'cancelled');
    assert.equal(jobStatusTone('interrupted'), 'stopped');
    assert.equal(jobStatusTone('unexpected'), 'stopped');
});

test('clampProgress normalizes out-of-range and non-finite values', () => {
    assert.equal(clampProgress(55.4), 55);
    assert.equal(clampProgress(-10), 0);
    assert.equal(clampProgress(130), 100);
    assert.equal(clampProgress(Number.NaN), 0);
    assert.equal(clampProgress(Number.POSITIVE_INFINITY), 0);
});

test('formatBytes formats byte counts with binary units', () => {
    assert.equal(formatBytes(0), '0 B');
    assert.equal(formatBytes(-1), '0 B');
    assert.equal(formatBytes(512), '512 B');
    assert.equal(formatBytes(1024), '1.00 KB');
    assert.equal(formatBytes(1536), '1.50 KB');
    assert.equal(formatBytes(10 * 1024 * 1024), '10.0 MB');
});

test('parseJob parses valid DTOs and falls back to raw fields', () => {
    const parsed = parseJob(validJob());
    assert.ok(parsed);
    assert.equal(parsed.id, 42);
    assert.equal(parsed.status, 'running');

    const fallback = parseJob({
        id: '7',
        kind: 'backup',
        status: 'mystery',
        progress: 'bad',
        cancelable: true,
        totalBytes: 2048,
        unknownField: 'kept out',
    });
    assert.ok(fallback);
    assert.equal(fallback.id, 7);
    assert.equal(fallback.kind, 'backup');
    assert.equal(fallback.status, 'pending');
    assert.equal(fallback.progress, 0);
    assert.equal(fallback.cancelable, true);
    assert.equal(fallback.totalBytes, 2048);

    assert.equal(parseJob(null), null);
    assert.equal(parseJob('not-a-job'), null);
});

test('parseJobList drops non-object entries and keeps order', () => {
    const jobs = parseJobList([validJob({ id: 1 }), null, validJob({ id: 2, status: 'failed' })]);
    assert.deepEqual(jobs.map((job) => job.id), [1, 2]);
    assert.deepEqual(parseJobList(null), []);
});

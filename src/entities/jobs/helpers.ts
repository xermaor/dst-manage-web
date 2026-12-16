import { isRecord } from '../../shared/lib/guards.ts';
import { jobSchema, jobStatusSchema, type Job, type JobStatus } from './schemas.ts';

export const ACTIVE_JOB_STATUSES: readonly JobStatus[] = ['pending', 'running', 'cancelling'];

export type JobStatusTone =
    | 'pending'
    | 'running'
    | 'success'
    | 'error'
    | 'cancelled'
    | 'stopped';

export function isActiveJob(status: string): boolean {
    return status === 'pending' || status === 'running' || status === 'cancelling';
}

export function countActiveJobs(jobs: readonly { status: string }[]): number {
    let count = 0;
    for (const job of jobs) {
        if (isActiveJob(job.status)) count += 1;
    }
    return count;
}

export function jobStatusTone(status: JobStatus | string): JobStatusTone {
    switch (status) {
        case 'pending':
            return 'pending';
        case 'running':
            return 'running';
        case 'cancelling':
            return 'pending';
        case 'succeeded':
            return 'success';
        case 'failed':
            return 'error';
        case 'cancelled':
            return 'cancelled';
        case 'interrupted':
            return 'stopped';
        default:
            return 'stopped';
    }
}

export function clampProgress(value: number): number {
    if (!Number.isFinite(value)) return 0;
    return Math.min(100, Math.max(0, Math.round(value)));
}

export function formatBytes(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let value = bytes;
    let unitIndex = 0;
    while (value >= 1024 && unitIndex < units.length - 1) {
        value /= 1024;
        unitIndex += 1;
    }
    const precision = unitIndex === 0 || value >= 100 ? 0 : value >= 10 ? 1 : 2;
    return `${value.toFixed(precision)} ${units[unitIndex]}`;
}

function stringOrNull(value: unknown): string | null {
    return typeof value === 'string' ? value : null;
}

function finiteNumber(value: unknown): number | null {
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function fallbackJob(raw: Record<string, unknown>): Job {
    const parsedStatus = jobStatusSchema.safeParse(raw.status);
    const status: JobStatus = parsedStatus.success ? parsedStatus.data : 'pending';
    const rawId = finiteNumber(raw.id) ?? Number(raw.id);
    const id = Number.isFinite(rawId) ? rawId : 0;
    return {
        id,
        kind: typeof raw.kind === 'string' ? raw.kind : '',
        clusterName: stringOrNull(raw.clusterName),
        target: stringOrNull(raw.target),
        targetId: stringOrNull(raw.targetId),
        installationId: stringOrNull(raw.installationId),
        operator: stringOrNull(raw.operator),
        status,
        progress: finiteNumber(raw.progress) ?? 0,
        message: stringOrNull(raw.message),
        error: stringOrNull(raw.error),
        errorCode: stringOrNull(raw.errorCode),
        stage: stringOrNull(raw.stage),
        detail: raw.detail,
        currentBytes: finiteNumber(raw.currentBytes) ?? 0,
        totalBytes: finiteNumber(raw.totalBytes) ?? 0,
        cancelable: typeof raw.cancelable === 'boolean' ? raw.cancelable : false,
        result: raw.result ?? null,
        startedAt: stringOrNull(raw.startedAt),
        finishedAt: stringOrNull(raw.finishedAt),
        createdAt: stringOrNull(raw.createdAt),
    };
}

export function parseJob(raw: unknown): Job | null {
    const parsed = jobSchema.safeParse(raw);
    if (parsed.success) return parsed.data;
    if (!isRecord(raw)) return null;
    return fallbackJob(raw);
}

export function parseJobList(rawItems: unknown): Job[] {
    if (!Array.isArray(rawItems)) return [];
    const jobs: Job[] = [];
    for (const item of rawItems) {
        const job = parseJob(item);
        if (job) jobs.push(job);
    }
    return jobs;
}

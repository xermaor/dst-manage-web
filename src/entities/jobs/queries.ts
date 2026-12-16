import { useQuery } from '@tanstack/react-query';
import { api } from '../../shared/api/http';
import { isRecord } from '../../shared/lib/guards';
import { parseJobList } from './helpers';
import type { Job } from './schemas';

export interface JobListResult {
    items: Job[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
}

export const jobsQueryKey = ['v2', 'jobs'] as const;

export async function fetchJobList(): Promise<JobListResult> {
    const raw = await api.get<unknown>('/api/v2/jobs', {
        query: { page: 1, pageSize: 100 },
    });
    const record = isRecord(raw) ? raw : {};
    const items = parseJobList(record.items);
    const page = typeof record.page === 'number' ? record.page : 1;
    const pageSize = typeof record.pageSize === 'number' ? record.pageSize : items.length;
    const total = typeof record.total === 'number' ? record.total : items.length;
    const totalPages = typeof record.totalPages === 'number'
        ? record.totalPages
        : pageSize > 0 ? Math.ceil(total / pageSize) : 0;
    return { items, total, page, pageSize, totalPages };
}

export function useJobsQuery(
    options: { enabled?: boolean; refetchInterval?: number | false } = {},
) {
    return useQuery({
        queryKey: jobsQueryKey,
        queryFn: fetchJobList,
        staleTime: 0,
        refetchInterval: options.refetchInterval ?? false,
        enabled: options.enabled ?? true,
    });
}

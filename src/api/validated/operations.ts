import { apiRequest } from '../../lib/http';
import { operationJobSchema, type OperationJob } from '../../lib/schemas/operations';

export async function getOperationJobs(limit?: number): Promise<OperationJob[]> {
    return apiRequest(
        { method: 'GET', url: '/api/operations/jobs', params: { limit } },
        operationJobSchema.array(),
    );
}

export async function getOperationJob(id: string | number): Promise<OperationJob> {
    return apiRequest(
        { method: 'GET', url: `/api/operations/jobs/${encodeURIComponent(String(id))}` },
        operationJobSchema,
    );
}

import { api } from '../../shared/api/http.ts';
import { jobAcceptedSchema, type JobAccepted } from './schemas.ts';

/** Builds a stable, trimmed template apply payload for API calls. */
export function buildApplyTemplatePayload(name: string): { name: string } {
    return { name: name.trim() };
}

/** Applies a preinstall template to the active cluster (destructive, job-backed). */
export async function applyPreinstallTemplate(name: string): Promise<JobAccepted> {
    const payload = buildApplyTemplatePayload(name);
    if (!payload.name) {
        throw new Error('template name is required');
    }
    const raw = await api.post<unknown>('/api/v2/preinstall', payload);
    return jobAcceptedSchema.parse(raw);
}

import { api } from '../../shared/api/http';
import { tr } from '../../shared/i18n/tr.ts';
import { parseJob } from '../jobs/helpers';
import type { Job } from '../jobs/schemas';
import {
    mapRenderAcceptedSchema,
    mapStatusSchema,
    type MapRenderAccepted,
    type MapStatus,
} from './schemas';

export const mapKeys = {
    // Keep the world map status under the world query prefix so job
    // invalidation refreshes the preview when a render job finishes.
    status: (uuid: string) => ['v2', 'worlds', 'map', uuid] as const,
    job: (jobId: number) => ['v2', 'map', 'job', jobId] as const,
};

export async function fetchWorldMapStatus(uuid: string): Promise<MapStatus> {
    const raw = await api.get<unknown>(`/api/v2/worlds/${encodeURIComponent(uuid)}/map`);
    return mapStatusSchema.parse(raw);
}

export async function renderWorldMap(uuid: string, force = false): Promise<MapRenderAccepted> {
    const raw = await api.post<unknown>(`/api/v2/worlds/${encodeURIComponent(uuid)}/map/render`, { force });
    return mapRenderAcceptedSchema.parse(raw);
}

export async function fetchMapJob(jobId: number): Promise<Job> {
    const raw = await api.get<unknown>(`/api/v2/jobs/${jobId}`);
    const job = parseJob(raw);
    if (!job) {
        throw new Error(tr("地图渲染任务响应格式错误"));
    }
    return job;
}

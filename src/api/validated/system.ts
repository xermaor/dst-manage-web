import { z } from 'zod';
import { apiAction, apiRequest, rawRequest } from '../../lib/http';
import { systemInfoSchema, type SystemInfo } from '../../lib/schemas';

export const dstConfigSchema = z.object({
    steamcmd: z.string().optional(),
    force_install_dir: z.string().optional(),
    donot_starve_server_directory: z.string().optional(),
    cluster: z.string().optional(),
    backup: z.string().optional(),
    mod_download_path: z.string().optional(),
    bin: z.number().optional(),
    beta: z.number().optional(),
    ugc_directory: z.string().optional(),
    persistent_storage_root: z.string().optional(),
    conf_dir: z.string().optional(),
    container_mode: z.boolean().optional(),
    fl_patch_supported: z.boolean().optional(),
}).loose();

export type DstConfig = z.infer<typeof dstConfigSchema>;

export async function getDstConfig(): Promise<DstConfig> {
    return apiRequest({ method: 'GET', url: '/api/dst/config' }, dstConfigSchema);
}

export async function saveDstConfig(config: DstConfig): Promise<void> {
    await apiAction({ method: 'POST', url: '/api/dst/config', data: config });
}

export const autoCheckItemSchema = z.object({
    levelName: z.string().optional(),
    uuid: z.string().optional(),
    enable: z.union([z.boolean(), z.number()]).optional().transform((value) => (value === undefined ? undefined : Boolean(value))),
    interval: z.number().optional(),
    announcement: z.string().optional(),
    sleep: z.number().optional(),
    times: z.number().optional(),
}).loose();

export type AutoCheckItem = z.infer<typeof autoCheckItemSchema>;

export async function getAutoCheck2(checkType: string): Promise<AutoCheckItem[]> {
    return apiRequest(
        { method: 'GET', url: '/api/auto/check2', params: { checkType } },
        z.array(autoCheckItemSchema),
    );
}

export async function saveAutoCheck2(
    data: Record<string, unknown> & { enable?: unknown },
): Promise<AutoCheckItem> {
    const payload = { ...data, enable: data.enable ? 1 : 0 };
    return apiRequest(
        { method: 'POST', url: '/api/auto/check2', data: payload },
        autoCheckItemSchema,
    );
}

export const jobTaskSchema = z.object({
    jobId: z.union([z.string(), z.number()]).transform(String),
    clusterName: z.string().optional(),
    levelName: z.string().default(''),
    uuid: z.string().optional(),
    cron: z.string().default(''),
    category: z.string().default(''),
    comment: z.string().optional(),
    announcement: z.string().nullable().optional(),
    sleep: z.number().optional(),
    times: z.number().optional(),
    valid: z.boolean().default(true),
    prev: z.string().optional(),
    next: z.string().optional(),
}).loose();

export type JobTaskItem = z.infer<typeof jobTaskSchema>;

export interface JobTaskPayload {
    date?: string;
    cron?: string;
    category: string;
    levelName: string;
    uuid?: string;
    comment?: string;
    announcement?: string;
    sleep?: number;
    times?: number;
}

export async function getJobTasks(): Promise<JobTaskItem[]> {
    return apiRequest({ method: 'GET', url: '/api/task' }, z.array(jobTaskSchema));
}

export async function addJobTask(payload: JobTaskPayload): Promise<void> {
    await apiAction({ method: 'POST', url: '/api/task', data: payload });
}

export async function deleteJobTask(jobId: string | number): Promise<void> {
    await apiAction({ method: 'DELETE', url: '/api/task', params: { jobId } });
}

export async function getTaskServerTime(signal?: AbortSignal): Promise<number> {
    const data = await rawRequest(
        { method: 'GET', url: '/api/task/time', signal, timeout: 5000 },
        z.object({ unixMs: z.number().int() }),
    );
    return data.unixMs;
}

export async function getSystemInfo(): Promise<SystemInfo> {
    return apiRequest({ method: 'GET', url: '/api/game/system/info' }, systemInfoSchema);
}

const gameDashboardSchema = z.object({
    host: z.object({
        os: z.string().default(''),
        hostname: z.string().default(''),
        kernelArch: z.string().default(''),
        platform: z.string().default(''),
    }).loose(),
}).loose();

export type GameDashboard = z.infer<typeof gameDashboardSchema>;

export async function getGameDashboard(): Promise<GameDashboard> {
    return apiRequest({ method: 'GET', url: '/api/game/dashboard' }, gameDashboardSchema);
}

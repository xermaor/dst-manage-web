import { apiAction, apiRequest } from '../../lib/http';
import { patchStatusSchema, type PatchStatus } from '../../lib/schemas';

export async function getFlPatchStatus(): Promise<PatchStatus> {
    return apiRequest(
        { method: 'GET', url: '/api/fl-patch', params: { _t: Date.now() } },
        patchStatusSchema,
    );
}

export async function setFlPatchEnabled(enabled: boolean): Promise<void> {
    await apiAction({ method: 'PUT', url: '/api/fl-patch/enabled', data: { enabled } });
}

export async function saveFlPatchConfig(config: string, cpuConfig: string): Promise<void> {
    await apiAction({
        method: 'PUT',
        url: '/api/fl-patch/config',
        data: { config, cpu_config: cpuConfig },
    });
}

export async function installFlPatch(file: File): Promise<void> {
    const body = new FormData();
    body.append('file', file);
    await apiAction({ method: 'POST', url: '/api/fl-patch/install', data: body, timeout: 120000 });
}

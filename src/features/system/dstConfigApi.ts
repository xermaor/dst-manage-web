import { api } from '../../shared/api/http';
import { normalizeDstConfig, type DstConfig } from '../../entities/system/configHelpers';

export const dstConfigKeys = {
    all: ['v2', 'dst-config'] as const,
};

export async function fetchDstConfig(signal?: AbortSignal): Promise<DstConfig> {
    const raw = await api.get<unknown>('/api/v2/dst-config', { signal });
    return normalizeDstConfig(raw);
}

/** Sends a partial update; the HTTP helper attaches a fresh Idempotency-Key. */
export async function saveDstConfig(patch: Partial<DstConfig>): Promise<DstConfig> {
    const raw = await api.put<unknown>('/api/v2/dst-config', patch);
    return normalizeDstConfig(raw);
}

import { api, request } from '../../shared/api/http';
import {
    luajitCatalogSchema,
    luajitJobAcceptedSchema,
    luajitModeResultSchema,
    luajitReleaseSchema,
    luajitReleasesSchema,
    luajitStatusSchema,
    type LuaJitCatalog,
    type LuaJitJobAccepted,
    type LuaJitModeResult,
    type LuaJitRelease,
    type LuaJitReleases,
    type LuaJitStatus,
} from '../../entities/luajit/schemas';

export const luajitKeys = {
    all: ['v2', 'luajit'] as const,
    catalog: ['v2', 'luajit', 'catalog'] as const,
    status: ['v2', 'luajit', 'status'] as const,
    releases: ['v2', 'luajit', 'releases'] as const,
};

const BASE = '/api/v2/luajit';

export async function fetchLuaJitCatalog(refreshUpstream = false): Promise<LuaJitCatalog> {
    const raw = await api.get<unknown>(`${BASE}/catalog`, {
        query: refreshUpstream ? { refreshUpstream: true } : undefined,
    });
    return luajitCatalogSchema.parse(raw);
}

export async function fetchLuaJitStatus(refreshUpstream = false): Promise<LuaJitStatus> {
    const raw = await api.get<unknown>(`${BASE}/status`, {
        query: refreshUpstream ? { refreshUpstream: true } : undefined,
    });
    return luajitStatusSchema.parse(raw);
}

export async function fetchLuaJitReleases(refresh = false): Promise<LuaJitReleases> {
    const raw = await api.get<unknown>(`${BASE}/releases`, {
        query: refresh ? { refresh: true } : undefined,
    });
    return luajitReleasesSchema.parse(raw);
}

export async function uploadLuaJitPackage(file: File): Promise<LuaJitRelease> {
    const form = new FormData();
    form.append('file', file, file.name);
    const raw = await request<unknown>(`${BASE}/packages`, {
        method: 'POST',
        body: form,
    });
    return luajitReleaseSchema.parse(raw);
}

export async function downloadLuaJitRelease(url: string, sha256: string): Promise<LuaJitJobAccepted> {
    const raw = await api.post<unknown>(`${BASE}/actions/download`, { url, sha256 });
    return luajitJobAcceptedSchema.parse(raw);
}

export async function installLuaJitRelease(
    releaseId: string,
    source: 'runtime' | 'controller' = 'runtime',
): Promise<LuaJitJobAccepted> {
    const raw = await api.post<unknown>(`${BASE}/actions/install`, { releaseId, source });
    return luajitJobAcceptedSchema.parse(raw);
}

export async function uninstallLuaJit(): Promise<LuaJitJobAccepted> {
    const raw = await api.post<unknown>(`${BASE}/actions/uninstall`, {});
    return luajitJobAcceptedSchema.parse(raw);
}

export async function rollbackLuaJit(): Promise<LuaJitJobAccepted> {
    const raw = await api.post<unknown>(`${BASE}/actions/rollback`, {});
    return luajitJobAcceptedSchema.parse(raw);
}

export async function saveLuaJitWorldMode(
    worldUuid: string,
    mode: string,
): Promise<LuaJitModeResult> {
    const raw = await api.put<unknown>(`${BASE}/mode`, { worldUuid, mode });
    return luajitModeResultSchema.parse(raw);
}

export async function stopAllWorlds(): Promise<LuaJitJobAccepted> {
    const raw = await api.post<unknown>('/api/v2/room/actions', { action: 'stop' });
    return luajitJobAcceptedSchema.parse(raw);
}

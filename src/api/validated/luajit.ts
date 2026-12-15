import { apiRequest } from '../../lib/http';
import {
    luaJitReleaseListSchema,
    luaJitStatusSchema,
    type LuaJitRelease,
    type LuaJitStatus,
} from '../../lib/schemas/luajit';

export async function getLuaJitStatus(): Promise<LuaJitStatus> {
    return apiRequest({ method: 'GET', url: '/api/luajit/status' }, luaJitStatusSchema);
}

export async function getLuaJitReleases(refresh = false): Promise<LuaJitRelease[]> {
    return apiRequest(
        {
            method: 'GET',
            url: '/api/luajit/releases',
            params: refresh ? { refresh: 'true' } : undefined,
        },
        luaJitReleaseListSchema,
    );
}

export async function uploadLuaJit(file: File): Promise<LuaJitStatus> {
    const body = new FormData();
    body.append('file', file);
    return apiRequest(
        { method: 'POST', url: '/api/luajit/install', data: body, timeout: 300000 },
        luaJitStatusSchema,
    );
}

export async function installLuaJitFromUrl(url: string, sha256: string): Promise<LuaJitStatus> {
    return apiRequest(
        { method: 'POST', url: '/api/luajit/install-url', data: { url, sha256 }, timeout: 300000 },
        luaJitStatusSchema,
    );
}

export async function installLuaJitFromCatalog(id: string): Promise<LuaJitStatus> {
    return apiRequest(
        {
            method: 'POST',
            url: `/api/luajit/releases/${encodeURIComponent(id)}/install`,
            timeout: 300000,
        },
        luaJitStatusSchema,
    );
}

export async function setLuaJitMode(mode: 'game' | 'luajit'): Promise<LuaJitStatus> {
    return apiRequest(
        { method: 'PUT', url: '/api/luajit/mode', data: { mode } },
        luaJitStatusSchema,
    );
}

export async function uninstallLuaJit(): Promise<LuaJitStatus> {
    return apiRequest({ method: 'DELETE', url: '/api/luajit' }, luaJitStatusSchema);
}

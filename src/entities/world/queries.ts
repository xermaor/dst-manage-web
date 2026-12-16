import { api } from '../../shared/api/http';
import {
    consoleResultSchema,
    jobAcceptedSchema,
    logTailSchema,
    preflightSchema,
    saveSummarySchema,
    templateListSchema,
    worldConfigSchema,
    worldConfigUpdateResponseSchema,
    worldListSchema,
    worldSchema,
    type ConsoleResult,
    type JobAccepted,
    type LogTail,
    type Preflight,
    type SaveSummary,
    type Template,
    type World,
    type WorldConfig,
    type WorldConfigUpdateResponse,
} from './schemas';

export type WorldAction = 'start' | 'stop' | 'restart' | 'clean';
export type PreflightAction = 'start' | 'stop' | 'restart' | 'clean' | 'delete' | 'update_config';

export const worldKeys = {
    all: ['v2', 'worlds'] as const,
    list: () => [...worldKeys.all, 'list'] as const,
    detail: (uuid: string) => [...worldKeys.all, 'detail', uuid] as const,
    config: (uuid: string) => [...worldKeys.all, 'config', uuid] as const,
    saveSummary: (uuid: string) => [...worldKeys.all, 'save-summary', uuid] as const,
    preflight: (uuid: string, action: PreflightAction) =>
        [...worldKeys.all, 'preflight', uuid, action] as const,
    logs: (uuid: string, lines: number) => [...worldKeys.all, 'logs', uuid, lines] as const,
    preinstall: ['v2', 'preinstall'] as const,
};

function worldPath(uuid: string): string {
    return `/api/v2/worlds/${encodeURIComponent(uuid)}`;
}

export async function fetchWorlds(): Promise<World[]> {
    const raw = await api.get<unknown>('/api/v2/worlds');
    return worldListSchema.parse(raw).items;
}

export async function fetchWorld(uuid: string): Promise<World> {
    const raw = await api.get<unknown>(worldPath(uuid));
    return worldSchema.parse(raw);
}

export async function fetchWorldConfig(uuid: string): Promise<WorldConfig> {
    const raw = await api.get<unknown>(`${worldPath(uuid)}/config`);
    return worldConfigSchema.parse(raw);
}

export interface WorldConfigSaveInput {
    etag: string;
    payload: Partial<Pick<WorldConfig, 'serverIni' | 'levelDataOverride' | 'modOverrides'>>;
}

export async function saveWorldConfig(
    uuid: string,
    input: WorldConfigSaveInput,
): Promise<WorldConfigUpdateResponse> {
    const raw = await api.put<unknown>(worldPath(uuid), input.payload, {
        headers: { 'If-Match': input.etag },
    });
    return worldConfigUpdateResponseSchema.parse(raw);
}

export async function fetchSaveSummary(uuid: string): Promise<SaveSummary> {
    const raw = await api.get<unknown>(`${worldPath(uuid)}/save-summary`);
    return saveSummarySchema.parse(raw);
}

export async function fetchPreflight(uuid: string, action: PreflightAction): Promise<Preflight> {
    const raw = await api.get<unknown>(`${worldPath(uuid)}/preflight`, {
        query: { action },
    });
    return preflightSchema.parse(raw);
}

export async function submitWorldAction(uuid: string, action: WorldAction): Promise<JobAccepted> {
    const raw = await api.post<unknown>(`${worldPath(uuid)}/actions`, { action });
    return jobAcceptedSchema.parse(raw);
}

export async function createWorld(input: {
    name: string;
    isMaster: boolean;
    port?: number;
    template?: string;
}): Promise<JobAccepted> {
    const raw = await api.post<unknown>('/api/v2/worlds', input);
    return jobAcceptedSchema.parse(raw);
}

export async function deleteWorld(uuid: string, confirmName: string): Promise<JobAccepted> {
    const raw = await api.del<unknown>(worldPath(uuid), { body: { confirmName } });
    return jobAcceptedSchema.parse(raw);
}

export async function fetchTemplates(): Promise<Template[]> {
    const raw = await api.get<unknown>('/api/v2/preinstall');
    return templateListSchema.parse(raw).items;
}

export async function fetchWorldLogs(uuid: string, lines = 500): Promise<LogTail> {
    const raw = await api.get<unknown>(`${worldPath(uuid)}/logs`, {
        query: { lines },
    });
    return logTailSchema.parse(raw);
}

export async function sendConsoleCommand(uuid: string, command: string): Promise<ConsoleResult> {
    const raw = await api.post<unknown>(`${worldPath(uuid)}/console`, {
        command,
        confirm: true,
    });
    return consoleResultSchema.parse(raw);
}

export function worldLogStreamUrl(uuid: string, lines = 200): string {
    return `/api/v2/worlds/${encodeURIComponent(uuid)}/logs/stream?lines=${encodeURIComponent(String(lines))}`;
}

export function worldLogDownloadUrl(uuid: string): string {
    return `/api/v2/worlds/${encodeURIComponent(uuid)}/logs/download`;
}

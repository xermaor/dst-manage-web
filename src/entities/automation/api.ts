import { api } from '../../shared/api/http';
import { isRecord } from '../../shared/lib/guards';
import {
    normalizeAutoCheckEnable,
    buildAutoCheckQuery,
    type AutoCheckInput,
    type AutoCheckRule,
    type FLPatchField,
    type FLPatchOption,
    type FLPatchProcess,
    type FLPatchStatus,
    type ScheduledTask,
    type TaskInput,
    type TaskInstruct,
} from './helpers';

const V2 = '/api/v2';

function asString(value: unknown, fallback = ''): string {
    return typeof value === 'string' ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asBoolean(value: unknown, fallback = false): boolean {
    return typeof value === 'boolean' ? value : fallback;
}

function asRecord(value: unknown): Record<string, unknown> {
    return isRecord(value) ? value : {};
}

function nullableDate(value: unknown): string | null {
    if (typeof value !== 'string' || !value) return null;
    if (value.startsWith('0001-01-01')) return null;
    return value;
}

function normalizeTask(raw: unknown): ScheduledTask | null {
    if (!isRecord(raw)) return null;
    const jobId = asNumber(raw.jobId);
    if (jobId <= 0) return null;
    return {
        jobId,
        clusterName: asString(raw.clusterName),
        levelName: asString(raw.levelName),
        uuid: asString(raw.uuid),
        cron: asString(raw.cron),
        category: asString(raw.category),
        comment: asString(raw.comment),
        announcement: asString(raw.announcement),
        next: nullableDate(raw.next),
        prev: nullableDate(raw.prev),
        valid: asBoolean(raw.valid, true),
    };
}

function normalizeAutoCheck(raw: unknown): AutoCheckRule | null {
    if (!isRecord(raw)) return null;
    return {
        id: asNumber(raw.id),
        name: asString(raw.name),
        clusterName: asString(raw.clusterName),
        levelName: asString(raw.levelName),
        uuid: asString(raw.uuid),
        enable: normalizeAutoCheckEnable(raw.enable),
        announcement: asString(raw.announcement),
        times: asNumber(raw.times),
        sleep: asNumber(raw.sleep),
        interval: asNumber(raw.interval),
        checkType: asString(raw.checkType),
    };
}

function normalizeOption(raw: unknown): FLPatchOption | null {
    if (!isRecord(raw)) return null;
    const value = asString(raw.value);
    if (!value) return null;
    return { value, label: asString(raw.label, value) };
}

function normalizeFLPatchField(raw: unknown): FLPatchField | null {
    if (!isRecord(raw)) return null;
    const key = asString(raw.key);
    if (!key) return null;
    const options: FLPatchOption[] = [];
    if (Array.isArray(raw.options)) {
        for (const item of raw.options) {
            const option = normalizeOption(item);
            if (option) options.push(option);
        }
    }
    return {
        key,
        group: asString(raw.group),
        type: asString(raw.type),
        label: asString(raw.label, key),
        default: asString(raw.default),
        description: asString(raw.description),
        category: asString(raw.category),
        recommended: typeof raw.recommended === 'boolean' ? raw.recommended : undefined,
        placement: asString(raw.placement),
        min: typeof raw.min === 'number' ? raw.min : undefined,
        max: typeof raw.max === 'number' ? raw.max : undefined,
        options,
        readonly: asBoolean(raw.readonly),
        secret: asBoolean(raw.secret),
        omitIfEmpty: asBoolean(raw.omitIfEmpty),
    };
}

function normalizeProcess(raw: unknown): FLPatchProcess | null {
    if (!isRecord(raw)) return null;
    return {
        pid: asNumber(raw.pid),
        shard: asString(raw.shard),
        loaded: asBoolean(raw.loaded),
    };
}

function normalizeAliases(raw: unknown): Record<string, string> {
    const out: Record<string, string> = {};
    if (!isRecord(raw)) return out;
    for (const [key, value] of Object.entries(raw)) {
        if (typeof value === 'string') out[key] = value;
    }
    return out;
}

export const automationKeys = {
    tasks: ['v2', 'automation', 'tasks'] as const,
    time: ['v2', 'automation', 'time'] as const,
    instruct: ['v2', 'automation', 'instruct'] as const,
    autoCheck: (checkType: string) => ['v2', 'automation', 'auto-check', checkType] as const,
    flPatch: ['v2', 'automation', 'fl-patch'] as const,
};

export async function fetchTasks(): Promise<ScheduledTask[]> {
    const raw = asRecord(await api.get<unknown>(`${V2}/tasks`));
    const source = Array.isArray(raw.items) ? raw.items : [];
    const tasks: ScheduledTask[] = [];
    for (const item of source) {
        const task = normalizeTask(item);
        if (task) tasks.push(task);
    }
    return tasks;
}

export async function fetchTaskInstructs(): Promise<TaskInstruct[]> {
    const raw = asRecord(await api.get<unknown>(`${V2}/tasks/instruct`));
    const source = Array.isArray(raw.items) ? raw.items : [];
    const items: TaskInstruct[] = [];
    for (const item of source) {
        if (!isRecord(item)) continue;
        const key = asString(item.key);
        if (!key) continue;
        items.push({ key, label: asString(item.label, key) });
    }
    return items;
}

export async function fetchTaskServerTime(): Promise<number> {
    const raw = asRecord(await api.get<unknown>(`${V2}/tasks/time`));
    return asNumber(raw.unixMs, Date.now());
}

export async function createTask(input: TaskInput): Promise<{ jobId: number; job: ScheduledTask | null }> {
    const raw = asRecord(await api.post<unknown>(`${V2}/tasks`, input));
    return { jobId: asNumber(raw.jobId), job: normalizeTask(raw.job) };
}

export async function deleteTask(jobId: number): Promise<void> {
    await api.del(`${V2}/tasks/${jobId}`);
}

export async function fetchAutoCheck(checkType: string): Promise<AutoCheckRule[]> {
    const raw = asRecord(await api.get<unknown>(`${V2}/auto-check`, {
        query: buildAutoCheckQuery(checkType),
    }));
    const source = Array.isArray(raw.items) ? raw.items : [];
    const rules: AutoCheckRule[] = [];
    for (const item of source) {
        const rule = normalizeAutoCheck(item);
        if (rule) rules.push(rule);
    }
    return rules;
}

export async function saveAutoCheck(input: AutoCheckInput): Promise<AutoCheckRule | null> {
    const payload = { ...input, enable: input.enable ? 1 : 0 };
    return normalizeAutoCheck(await api.post<unknown>(`${V2}/auto-check`, payload));
}

export async function disableAutoCheck(uuid: string, checkType?: string): Promise<void> {
    await api.del(`${V2}/auto-check`, {
        query: { uuid, checkType: checkType?.trim() || undefined },
    });
}

export async function fetchFLPatchStatus(): Promise<FLPatchStatus> {
    const raw = asRecord(await api.get<unknown>(`${V2}/fl-patch`));
    const schema: FLPatchField[] = [];
    if (Array.isArray(raw.schema)) {
        for (const item of raw.schema) {
            const field = normalizeFLPatchField(item);
            if (field) schema.push(field);
        }
    }
    const processes: FLPatchProcess[] = [];
    if (Array.isArray(raw.processes)) {
        for (const item of raw.processes) {
            const process = normalizeProcess(item);
            if (process) processes.push(process);
        }
    }
    return {
        supported: asBoolean(raw.supported),
        reason: asString(raw.reason),
        installed: asBoolean(raw.installed),
        enabled: asBoolean(raw.enabled),
        managed: asBoolean(raw.managed),
        version: asString(raw.version),
        directory: asString(raw.directory),
        arch: asNumber(raw.arch) || 32,
        bin: asNumber(raw.bin),
        config: asString(raw.config),
        defaultConfig: asString(raw.defaultConfig),
        defaultVersion: asString(raw.defaultVersion),
        metadataSource: asString(raw.metadataSource),
        aliases: normalizeAliases(raw.aliases),
        cpuConfig: asString(raw.cpuConfig),
        configError: asString(raw.configError),
        schema,
        processes,
        processError: asString(raw.processError),
        configExists: asBoolean(raw.configExists),
    };
}

export async function setFLPatchEnabled(enabled: boolean): Promise<void> {
    await api.put(`${V2}/fl-patch/enabled`, { enabled });
}

export async function saveFLPatchConfig(config: string, cpuConfig: string): Promise<void> {
    await api.put(`${V2}/fl-patch/config`, { config, cpuConfig });
}

export async function installFLPatch(file: File): Promise<{ version: string }> {
    const form = new FormData();
    form.append('file', file, file.name);
    const raw = asRecord(await api.post<unknown>(`${V2}/fl-patch/install`, form, {
        timeoutMs: 120_000,
    }));
    return { version: asString(raw.version) };
}

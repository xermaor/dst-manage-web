import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { parseBackupDate } from '../backup/helpers.ts';
export type ContainerStateTone = 'running' | 'pending' | 'stopped' | 'error' | 'warning' | 'unknown';
export type AgentStatusTone = 'success' | 'error' | 'stopped' | 'unknown';
export interface SystemErrorInfo {
    message: string;
    errorCode?: string;
    status?: number;
    requestId?: string;
}
export interface ContainerInfo {
    name: string;
    image: string;
    state: string;
    status: string;
    cluster: string;
    level: string;
}
export interface ContainerStatus {
    available: boolean;
    reason: string;
    engineVersion: string;
    containers: ContainerInfo[];
}
export interface FleetAgent {
    id: number;
    name: string;
    baseUrl: string;
    enabled: boolean;
    hasToken: boolean;
    lastStatus: string;
    lastError: string;
    lastSeen: string | null;
    createdAt: string;
    updatedAt: string;
}
export interface FleetLevelStatus {
    uuid: string;
    name: string;
    isMaster: boolean;
    running: boolean;
    error: string;
}
export interface FleetClusterStatus {
    version: string;
    protocolVersion: string;
    capabilities: string[];
    clusterName: string;
    levels: FleetLevelStatus[];
    time: string;
}
export interface RemoteBackup {
    fileName: string;
    fileSize: number;
    createTime: number;
}
export interface WebLinkInput {
    title: string;
    url: string;
    width?: string;
    height?: string;
}
export type ValidationResult<T> = {
    ok: true;
    value: T;
} | {
    ok: false;
    field: string;
    message: string;
};
const SYSTEM_ERROR_MESSAGES: Record<string, string> = {
    ERR_INVALID_REQUEST: tr("\u8BF7\u6C42\u53C2\u6570\u65E0\u6548"),
    ERR_INVALID_PARAMS: tr("\u8BF7\u6C42\u53C2\u6570\u65E0\u6548"),
    ERR_INVALID_ACTION: tr("\u4E0D\u652F\u6301\u7684\u64CD\u4F5C"),
    ERR_NOT_FOUND: tr("\u8BF7\u6C42\u7684\u8D44\u6E90\u4E0D\u5B58\u5728"),
    ERR_INTERNAL: tr("\u670D\u52A1\u5668\u5185\u90E8\u9519\u8BEF"),
    ERR_CONFIRM_REQUIRED: tr("\u8BE5\u64CD\u4F5C\u9700\u8981\u786E\u8BA4\u540E\u6267\u884C"),
    ERR_CONTAINER_RUNTIME: tr("\u5BB9\u5668\u8FD0\u884C\u65F6\u4E0D\u53EF\u7528"),
    ERR_AGENT_REQUEST_FAILED: tr("\u8FDC\u7A0B Agent \u8BF7\u6C42\u5931\u8D25"),
    ERR_JOB_NOT_CANCELABLE: tr("\u4EFB\u52A1\u5DF2\u7ED3\u675F\u6216\u4E0D\u53EF\u53D6\u6D88"),
    ERR_LEASE_BUSY: tr("\u5DF2\u6709\u64CD\u4F5C\u6B63\u5728\u6267\u884C\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5"),
    ERR_TIMEOUT: tr("\u8BF7\u6C42\u8D85\u65F6\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5"),
    ERR_HTTP_502: tr("\u7F51\u5173\u9519\u8BEF\uFF0C\u76EE\u6807\u670D\u52A1\u4E0D\u53EF\u7528"),
    ERR_HTTP_503: tr("\u670D\u52A1\u6682\u4E0D\u53EF\u7528"),
    ERR_HTTP_504: tr("\u7F51\u5173\u8D85\u65F6"),
};
const DOCKER_UNAVAILABLE_PATTERNS = [
    'docker unavailable',
    'docker daemon',
    'cannot connect to the docker daemon',
    'is the docker daemon running',
    'docker: command not found',
    'exec: "docker": executable file not found',
    tr("\u672A\u627E\u5230 docker"),
    tr("\u627E\u4E0D\u5230 docker"),
    tr("docker \u672A\u5B89\u88C5"),
    tr("\u5BB9\u5668\u8FD0\u884C\u65F6\u672A\u521D\u59CB\u5316"),
    tr("\u5BB9\u5668\u8FD0\u884C\u65F6\u4E0D\u53EF\u7528"),
    tr("docker \u4E0D\u53EF\u7528"),
];
function isObjectRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function stringField(record: Record<string, unknown>, key: string): string {
    const value = record[key];
    return typeof value === 'string' ? value : '';
}
function numberField(record: Record<string, unknown>, key: string): number {
    const value = record[key];
    if (typeof value === 'number' && Number.isFinite(value))
        return value;
    if (typeof value === 'string' && value.trim() !== '') {
        const parsed = Number(value);
        if (Number.isFinite(parsed))
            return parsed;
    }
    return 0;
}
function booleanField(record: Record<string, unknown>, key: string, fallback = false): boolean {
    const value = record[key];
    return typeof value === 'boolean' ? value : fallback;
}
export function formatBytes(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes <= 0)
        return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let value = bytes;
    let unitIndex = 0;
    while (value >= 1024 && unitIndex < units.length - 1) {
        value /= 1024;
        unitIndex += 1;
    }
    const precision = unitIndex === 0 || value >= 100 ? 0 : value >= 10 ? 1 : 2;
    return `${value.toFixed(precision)} ${units[unitIndex]}`;
}
export function formatUptime(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds <= 0)
        return tr("0 \u79D2");
    let remaining = Math.floor(seconds);
    const days = Math.floor(remaining / 86400);
    remaining -= days * 86400;
    const hours = Math.floor(remaining / 3600);
    remaining -= hours * 3600;
    const minutes = Math.floor(remaining / 60);
    const secs = remaining - minutes * 60;
    const parts: string[] = [];
    if (days > 0)
        parts.push(trTpl("{0} \u5929", days));
    if (hours > 0)
        parts.push(trTpl("{0} \u5C0F\u65F6", hours));
    if (minutes > 0)
        parts.push(trTpl("{0} \u5206", minutes));
    if (secs > 0 || parts.length === 0)
        parts.push(trTpl("{0} \u79D2", secs));
    return parts.join(' ');
}
export function formatDateTime(value: string | null | undefined, fallback = '—'): string {
    if (!value)
        return fallback;
    const date = new Date(value);
    if (Number.isNaN(date.getTime()))
        return value;
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}
export function describeSystemError(error: unknown, fallback = tr("\u8BF7\u6C42\u5931\u8D25")): SystemErrorInfo {
    if (isObjectRecord(error)) {
        const rawMessage = typeof error.message === 'string' ? error.message.trim() : '';
        const errorCode = typeof error.errorCode === 'string' && error.errorCode
            ? error.errorCode
            : undefined;
        const status = typeof error.status === 'number' ? error.status : undefined;
        const requestId = typeof error.requestId === 'string' ? error.requestId : undefined;
        const mapped = errorCode ? SYSTEM_ERROR_MESSAGES[errorCode] : undefined;
        if (mapped) {
            const suffix = rawMessage && rawMessage !== mapped ? `（${rawMessage}）` : '';
            return { message: `${mapped}${suffix}`, errorCode, status, requestId };
        }
        if (rawMessage)
            return { message: rawMessage, errorCode, status, requestId };
        if (errorCode)
            return { message: fallback, errorCode, status, requestId };
    }
    if (typeof error === 'string' && error.trim())
        return { message: error.trim() };
    return { message: fallback };
}
export function isDockerUnavailableMessage(message: string): boolean {
    const text = message.toLowerCase();
    return DOCKER_UNAVAILABLE_PATTERNS.some((pattern) => text.includes(pattern));
}
export function describeContainerError(error: unknown, fallback = tr("\u5BB9\u5668\u64CD\u4F5C\u5931\u8D25")): SystemErrorInfo {
    const base = describeSystemError(error, fallback);
    const lowered = base.message.toLowerCase();
    if (isDockerUnavailableMessage(base.message)) {
        return {
            ...base,
            message: tr("Docker \u4E0D\u53EF\u7528\uFF0C\u8BF7\u786E\u8BA4\u5DF2\u5B89\u88C5 Docker \u4E14\u5B88\u62A4\u8FDB\u7A0B\u6B63\u5728\u8FD0\u884C"),
        };
    }
    if (lowered.includes('permission denied') || lowered.includes(tr("\u6743\u9650\u4E0D\u8DB3"))) {
        return { ...base, message: tr("\u5F53\u524D\u7528\u6237\u65E0\u6743\u8BBF\u95EE Docker\uFF0C\u8BF7\u68C0\u67E5\u6743\u9650\u6216\u4F7F\u7528\u6709\u6743\u9650\u7684\u7528\u6237\u8FD0\u884C\u9762\u677F") };
    }
    if (base.errorCode === 'ERR_NOT_FOUND' || base.message.includes(tr("\u672A\u627E\u5230"))) {
        return { ...base, message: tr("\u672A\u627E\u5230\u5BF9\u5E94\u7684\u5BB9\u5668\u6216\u4E16\u754C") };
    }
    if (base.errorCode === 'ERR_HTTP_502' || lowered.includes(tr("docker logs \u5931\u8D25")) || lowered.includes(tr("docker inspect \u5931\u8D25"))) {
        return { ...base, message: trTpl("\u5BB9\u5668\u8FD0\u884C\u65F6\u8FD4\u56DE\u9519\u8BEF\uFF1A{0}", base.message) };
    }
    return base;
}
function normalizeStateValue(raw: unknown): string {
    return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}
export function containerStateTone(state: string): ContainerStateTone {
    const normalized = normalizeStateValue(state);
    if (normalized === 'running')
        return 'running';
    if (normalized === 'restarting' || normalized === 'paused')
        return 'pending';
    if (normalized === 'exited' || normalized === 'dead' || normalized === 'created' || normalized === 'removing') {
        return 'stopped';
    }
    if (normalized === 'error' || normalized === 'oomkilled')
        return 'error';
    if (normalized === 'unhealthy')
        return 'warning';
    return 'unknown';
}
export function containerStateLabel(state: string): string {
    switch (containerStateTone(state)) {
        case 'running':
            return tr("\u8FD0\u884C\u4E2D");
        case 'pending':
            return normalizeStateValue(state) === 'paused' ? tr("\u5DF2\u6682\u505C") : tr("\u542F\u52A8\u4E2D");
        case 'stopped':
            return tr("\u5DF2\u505C\u6B62");
        case 'error':
            return tr("\u5F02\u5E38");
        case 'warning':
            return tr("\u4E0D\u5065\u5EB7");
        default:
            return state.trim() || tr("\u672A\u77E5");
    }
}
export function normalizeContainerStatus(raw: unknown): ContainerStatus {
    if (!isObjectRecord(raw)) {
        return { available: false, reason: tr("\u54CD\u5E94\u683C\u5F0F\u65E0\u6548"), engineVersion: '', containers: [] };
    }
    const rawContainers = Array.isArray(raw.containers) ? raw.containers : [];
    const containers: ContainerInfo[] = [];
    for (const item of rawContainers) {
        if (!isObjectRecord(item))
            continue;
        const name = stringField(item, 'name');
        const image = stringField(item, 'image');
        const state = normalizeStateValue(item.state);
        const status = stringField(item, 'status');
        const cluster = stringField(item, 'cluster');
        const level = stringField(item, 'level');
        if (!name && !level)
            continue;
        containers.push({ name, image, state, status, cluster, level });
    }
    return {
        available: booleanField(raw, 'available'),
        reason: stringField(raw, 'reason'),
        engineVersion: stringField(raw, 'engineVersion'),
        containers,
    };
}
export function normalizeAgentStatusValue(raw: unknown): string {
    const text = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
    if (text === 'online' || text === 'ok' || text === 'healthy')
        return 'online';
    if (text === 'offline' || text === 'error' || text === 'failed' || text === 'unreachable')
        return 'offline';
    return text || 'unknown';
}
export function agentStatusTone(status: string): AgentStatusTone {
    const normalized = normalizeAgentStatusValue(status);
    if (normalized === 'online')
        return 'success';
    if (normalized === 'offline')
        return 'error';
    if (normalized === 'unknown')
        return 'unknown';
    return 'stopped';
}
export function agentStatusLabel(status: string): string {
    const normalized = normalizeAgentStatusValue(status);
    if (normalized === 'online')
        return tr("\u5728\u7EBF");
    if (normalized === 'offline')
        return tr("\u79BB\u7EBF");
    if (normalized === 'unknown')
        return tr("\u672A\u68C0\u67E5");
    return status;
}
function nullableString(value: unknown): string | null {
    if (typeof value !== 'string' || !value)
        return null;
    if (value.startsWith('0001-01-01'))
        return null;
    return value;
}
export function normalizeAgent(raw: unknown): FleetAgent | null {
    if (!isObjectRecord(raw))
        return null;
    const id = numberField(raw, 'id');
    if (id <= 0)
        return null;
    return {
        id,
        name: stringField(raw, 'name'),
        baseUrl: stringField(raw, 'baseUrl'),
        enabled: booleanField(raw, 'enabled'),
        hasToken: booleanField(raw, 'hasToken'),
        lastStatus: normalizeAgentStatusValue(raw.lastStatus),
        lastError: stringField(raw, 'lastError'),
        lastSeen: nullableString(raw.lastSeen),
        createdAt: stringField(raw, 'createdAt'),
        updatedAt: stringField(raw, 'updatedAt'),
    };
}
export function normalizeAgentList(raw: unknown): FleetAgent[] {
    const source = Array.isArray(raw)
        ? raw
        : isObjectRecord(raw) && Array.isArray(raw.items)
            ? raw.items
            : [];
    const agents: FleetAgent[] = [];
    for (const item of source) {
        const agent = normalizeAgent(item);
        if (agent)
            agents.push(agent);
    }
    return agents;
}
export function normalizeAgentStatus(raw: unknown): FleetClusterStatus {
    if (!isObjectRecord(raw)) {
        return {
            version: '',
            protocolVersion: '',
            capabilities: [],
            clusterName: '',
            levels: [],
            time: '',
        };
    }
    const rawLevels = Array.isArray(raw.levels) ? raw.levels : [];
    const levels: FleetLevelStatus[] = [];
    for (const item of rawLevels) {
        if (!isObjectRecord(item))
            continue;
        levels.push({
            uuid: stringField(item, 'uuid'),
            name: stringField(item, 'name'),
            isMaster: booleanField(item, 'isMaster'),
            running: booleanField(item, 'running'),
            error: stringField(item, 'error'),
        });
    }
    return {
        version: stringField(raw, 'version'),
        protocolVersion: stringField(raw, 'protocolVersion'),
        capabilities: Array.isArray(raw.capabilities)
            ? raw.capabilities.filter((item): item is string => typeof item === 'string')
            : [],
        clusterName: stringField(raw, 'clusterName'),
        levels,
        time: stringField(raw, 'time'),
    };
}
export function normalizeRemoteBackupList(raw: unknown): RemoteBackup[] {
    const source = Array.isArray(raw)
        ? raw
        : isObjectRecord(raw) && Array.isArray(raw.items)
            ? raw.items
            : [];
    const backups: RemoteBackup[] = [];
    for (const item of source) {
        if (!isObjectRecord(item))
            continue;
        const fileName = stringField(item, 'fileName');
        if (!fileName)
            continue;
        backups.push({
            fileName,
            fileSize: numberField(item, 'fileSize'),
            createTime: typeof item.createTime === 'string' || typeof item.createTime === 'number'
                ? parseBackupDate(item.createTime)?.getTime() ?? 0 : 0,
        });
    }
    return backups.sort((a, b) => b.createTime - a.createTime);
}
export function runeCount(value: string): number {
    return Array.from(value).length;
}
export function containsControlChars(value: string): boolean {
    return value.includes('\u0000') || value.includes('\r') || value.includes('\n');
}
export function validateWebLinkInput(input: WebLinkInput): ValidationResult<Required<WebLinkInput>> {
    const title = input.title.trim();
    if (!title || runeCount(title) > 128 || containsControlChars(title)) {
        return { ok: false, field: 'title', message: tr("\u6807\u9898\u4E0D\u80FD\u4E3A\u7A7A\uFF0C\u4E14\u957F\u5EA6\u4E0D\u80FD\u8D85\u8FC7 128 \u4E2A\u5B57\u7B26") };
    }
    const url = input.url.trim();
    if (!url || utf8ByteLength(url) > 2048 || containsControlChars(url)) {
        return { ok: false, field: 'url', message: tr("\u94FE\u63A5\u4E0D\u80FD\u4E3A\u7A7A\uFF0C\u4E14\u957F\u5EA6\u4E0D\u80FD\u8D85\u8FC7 2048 \u4E2A\u5B57\u7B26") };
    }
    let parsed: URL;
    try {
        parsed = new URL(url);
    }
    catch {
        return { ok: false, field: 'url', message: tr("\u94FE\u63A5\u5FC5\u987B\u662F\u6709\u6548\u7684 http/https \u5730\u5740") };
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return { ok: false, field: 'url', message: tr("\u94FE\u63A5\u4EC5\u652F\u6301 http \u6216 https \u534F\u8BAE") };
    }
    if (!parsed.hostname) {
        return { ok: false, field: 'url', message: tr("\u94FE\u63A5\u5FC5\u987B\u5305\u542B\u6709\u6548\u7684\u4E3B\u673A\u540D") };
    }
    if (parsed.username || parsed.password) {
        return { ok: false, field: 'url', message: tr("\u94FE\u63A5\u4E0D\u80FD\u5305\u542B\u7528\u6237\u540D\u6216\u5BC6\u7801") };
    }
    const width = (input.width ?? '').trim();
    const height = (input.height ?? '').trim();
    if (runeCount(width) > 64) {
        return { ok: false, field: 'width', message: tr("\u5BBD\u5EA6\u957F\u5EA6\u4E0D\u80FD\u8D85\u8FC7 64 \u4E2A\u5B57\u7B26") };
    }
    if (runeCount(height) > 64) {
        return { ok: false, field: 'height', message: tr("\u9AD8\u5EA6\u957F\u5EA6\u4E0D\u80FD\u8D85\u8FC7 64 \u4E2A\u5B57\u7B26") };
    }
    return { ok: true, value: { title, url, width, height } };
}
const SAFE_KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/;
export function isValidSafeName(value: string): boolean {
    return value !== '' && value !== '.' && value !== '..' && !value.includes('..')
        && !value.includes('/') && !value.includes('\\')
        && SAFE_KEY_PATTERN.test(value);
}
export function validateKvKey(key: string): string | null {
    const trimmed = key.trim();
    if (!trimmed)
        return tr("\u8BF7\u8F93\u5165 Key");
    if (trimmed.length > 128)
        return tr("Key \u957F\u5EA6\u4E0D\u80FD\u8D85\u8FC7 128 \u4E2A\u5B57\u7B26");
    if (!isValidSafeName(trimmed)) {
        return tr("Key \u4EC5\u5141\u8BB8\u5B57\u6BCD\u3001\u6570\u5B57\u3001\u4E0B\u5212\u7EBF\u3001\u70B9\u548C\u8FDE\u5B57\u7B26\uFF0C\u4E14\u5FC5\u987B\u4EE5\u5B57\u6BCD\u6216\u6570\u5B57\u5F00\u5934\uFF0C\u4E0D\u80FD\u5305\u542B ..");
    }
    return null;
}
export const KV_MAX_VALUE_BYTES = 64 << 10;
export function utf8ByteLength(value: string): number {
    if (typeof TextEncoder !== 'undefined') {
        return new TextEncoder().encode(value).length;
    }
    return value.length;
}
export function validateKvValue(value: string): string | null {
    if (utf8ByteLength(value) > KV_MAX_VALUE_BYTES) {
        return tr("Value \u4E0D\u80FD\u8D85\u8FC7 64 KiB\uFF0865536 \u5B57\u8282\uFF09");
    }
    return null;
}
export interface FleetAgentInput {
    name: string;
    baseUrl: string;
    token: string;
    enabled: boolean;
}
export function validateFleetAgentInput(input: FleetAgentInput, requireToken: boolean): ValidationResult<FleetAgentInput> {
    const name = input.name.trim();
    if (!name || utf8ByteLength(name) > 64 || containsControlChars(name)) {
        return { ok: false, field: 'name', message: tr("\u540D\u79F0\u4E0D\u80FD\u4E3A\u7A7A\uFF0C\u4E14\u957F\u5EA6\u4E0D\u80FD\u8D85\u8FC7 64 \u4E2A\u5B57\u7B26") };
    }
    const baseUrl = input.baseUrl.trim().replace(/\/+$/, '');
    if (!baseUrl || utf8ByteLength(baseUrl) > 2048) {
        return { ok: false, field: 'baseUrl', message: tr("\u5730\u5740\u4E0D\u80FD\u4E3A\u7A7A\uFF0C\u4E14\u957F\u5EA6\u4E0D\u80FD\u8D85\u8FC7 2048 \u4E2A\u5B57\u7B26") };
    }
    let parsed: URL;
    try {
        parsed = new URL(baseUrl);
    }
    catch {
        return { ok: false, field: 'baseUrl', message: tr("\u5730\u5740\u5FC5\u987B\u662F\u6709\u6548\u7684 http/https \u5730\u5740") };
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return { ok: false, field: 'baseUrl', message: tr("\u5730\u5740\u4EC5\u652F\u6301 http \u6216 https \u534F\u8BAE") };
    }
    if (!parsed.hostname) {
        return { ok: false, field: 'baseUrl', message: tr("\u5730\u5740\u5FC5\u987B\u5305\u542B\u6709\u6548\u7684\u4E3B\u673A\u540D") };
    }
    if (parsed.username || parsed.password) {
        return { ok: false, field: 'baseUrl', message: tr("\u5730\u5740\u4E0D\u80FD\u5305\u542B\u7528\u6237\u540D\u6216\u5BC6\u7801") };
    }
    if (parsed.search || parsed.hash) {
        return { ok: false, field: 'baseUrl', message: tr("\u5730\u5740\u4E0D\u80FD\u5305\u542B\u67E5\u8BE2\u53C2\u6570\u6216\u951A\u70B9") };
    }
    const token = input.token.trim();
    if (requireToken && !token) {
        return { ok: false, field: 'token', message: tr("\u8BF7\u8F93\u5165 Agent Token") };
    }
    if (utf8ByteLength(token) > 512 || containsControlChars(token)) {
        return { ok: false, field: 'token', message: tr("Token \u975E\u6CD5\u6216\u957F\u5EA6\u8D85\u8FC7 512 \u4E2A\u5B57\u7B26") };
    }
    return { ok: true, value: { name, baseUrl, token, enabled: input.enabled } };
}

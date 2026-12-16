import { tr, trTpl } from "../../shared/i18n/tr.ts";
import type { AccessListName, ConfigUpdate, RoomAction, RoomConfig, RoomOverview, } from './schemas.ts';
/** Editable subset of RoomConfig (everything except token state and etag). */
export interface RoomConfigDraft {
    clusterName: string;
    clusterDescription: string;
    clusterIntention: string;
    clusterPassword: string;
    clusterLanguage: string;
    maxPlayers: number;
    gameMode: string;
    pvp: boolean;
    pauseWhenNoPlayers: boolean;
    voteEnabled: boolean;
    voteKickEnabled: boolean;
    lanOnlyCluster: boolean;
    offlineCluster: boolean;
    whitelistSlots: number;
    tickRate: number;
    consoleEnabled: boolean;
    maxSnapshots: number;
    shardEnabled: boolean;
    bindIp: string;
    masterIp: string;
    masterPort: number;
    clusterKey: string;
    steamGroupId: string;
    steamGroupOnly: boolean;
    steamGroupAdmins: boolean;
}
export const CONFIG_FIELD_LABELS: Record<string, string> = {
    clusterName: tr("\u623F\u95F4\u540D\u79F0"),
    clusterDescription: tr("\u623F\u95F4\u63CF\u8FF0"),
    clusterIntention: tr("\u623F\u95F4\u503E\u5411"),
    clusterPassword: tr("\u623F\u95F4\u5BC6\u7801"),
    clusterLanguage: tr("\u623F\u95F4\u8BED\u8A00"),
    maxPlayers: tr("\u6700\u5927\u73A9\u5BB6\u6570"),
    gameMode: tr("\u6E38\u620F\u6A21\u5F0F"),
    pvp: 'PVP',
    pauseWhenNoPlayers: tr("\u65E0\u73A9\u5BB6\u65F6\u6682\u505C"),
    voteEnabled: tr("\u6295\u7968"),
    voteKickEnabled: tr("\u6295\u7968\u8E22\u4EBA"),
    lanOnlyCluster: tr("\u4EC5\u5C40\u57DF\u7F51"),
    offlineCluster: tr("\u79BB\u7EBF\u623F\u95F4"),
    whitelistSlots: tr("\u767D\u540D\u5355\u69FD\u4F4D"),
    tickRate: tr("Tick \u901F\u7387"),
    consoleEnabled: tr("\u63A7\u5236\u53F0"),
    maxSnapshots: tr("\u6700\u5927\u5FEB\u7167\u6570"),
    shardEnabled: tr("\u542F\u7528\u5206\u7247"),
    bindIp: tr("\u7ED1\u5B9A IP"),
    masterIp: tr("\u4E3B\u4E16\u754C IP"),
    masterPort: tr("\u4E3B\u4E16\u754C\u7AEF\u53E3"),
    clusterKey: 'Cluster Key',
    steamGroupId: tr("Steam \u7EC4 ID"),
    steamGroupOnly: tr("\u4EC5 Steam \u7EC4"),
    steamGroupAdmins: tr("Steam \u7EC4\u7BA1\u7406\u5458"),
    clusterToken: 'Cluster Token',
};
const STRING_FIELDS: readonly (keyof RoomConfigDraft)[] = [
    'clusterName',
    'clusterDescription',
    'clusterIntention',
    'clusterPassword',
    'clusterLanguage',
    'gameMode',
    'bindIp',
    'masterIp',
    'clusterKey',
    'steamGroupId',
];
const NUMBER_FIELDS: readonly (keyof RoomConfigDraft)[] = [
    'maxPlayers',
    'whitelistSlots',
    'tickRate',
    'maxSnapshots',
    'masterPort',
];
const BOOLEAN_FIELDS: readonly (keyof RoomConfigDraft)[] = [
    'pvp',
    'pauseWhenNoPlayers',
    'voteEnabled',
    'voteKickEnabled',
    'lanOnlyCluster',
    'offlineCluster',
    'consoleEnabled',
    'shardEnabled',
    'steamGroupOnly',
    'steamGroupAdmins',
];
/** Strip surrounding quotes / weak prefix from an ETag value. */
export function normalizeEtag(value: unknown): string {
    if (typeof value !== 'string')
        return '';
    let out = value.trim();
    if (out.startsWith('W/') || out.startsWith('w/'))
        out = out.slice(2).trim();
    if (out.startsWith('"') && out.endsWith('"') && out.length >= 2) {
        out = out.slice(1, -1);
    }
    else {
        out = out.replace(/^"+/, '').replace(/"+$/, '');
    }
    return out.trim();
}
/** Parse an ETag response header, tolerating weakness prefix and quotes. */
export function parseEtagHeader(header: string | null | undefined): string {
    return normalizeEtag(header);
}
/** Format an ETag for the If-Match request header. */
export function formatIfMatch(etag: string): string {
    const normalized = normalizeEtag(etag);
    return normalized ? `"${normalized}"` : '';
}
export function draftFromConfig(config: RoomConfig): RoomConfigDraft {
    return {
        clusterName: config.clusterName,
        clusterDescription: config.clusterDescription,
        clusterIntention: config.clusterIntention,
        clusterPassword: config.clusterPassword,
        clusterLanguage: config.clusterLanguage,
        maxPlayers: config.maxPlayers,
        gameMode: config.gameMode,
        pvp: config.pvp,
        pauseWhenNoPlayers: config.pauseWhenNoPlayers,
        voteEnabled: config.voteEnabled,
        voteKickEnabled: config.voteKickEnabled,
        lanOnlyCluster: config.lanOnlyCluster,
        offlineCluster: config.offlineCluster,
        whitelistSlots: config.whitelistSlots,
        tickRate: config.tickRate,
        consoleEnabled: config.consoleEnabled,
        maxSnapshots: config.maxSnapshots,
        shardEnabled: config.shardEnabled,
        bindIp: config.bindIp,
        masterIp: config.masterIp,
        masterPort: config.masterPort,
        clusterKey: config.clusterKey,
        steamGroupId: config.steamGroupId,
        steamGroupOnly: config.steamGroupOnly,
        steamGroupAdmins: config.steamGroupAdmins,
    };
}
export interface ExtractConfigUpdateOptions {
    /** Replacement token; blank/whitespace means unchanged. */
    clusterToken?: string;
    /** Clear the stored token. Takes precedence over a blank replacement. */
    clearToken?: boolean;
}
export interface ExtractConfigUpdateResult {
    update: ConfigUpdate;
    /** Field names that differ (includes 'clusterToken' for token ops). */
    changedFields: string[];
}
/**
 * Build a ConfigUpdate containing only fields that changed between the loaded
 * baseline and the local draft. Token replacement/clear is handled explicitly.
 */
export function extractConfigUpdate(base: RoomConfigDraft, draft: RoomConfigDraft, options: ExtractConfigUpdateOptions = {}): ExtractConfigUpdateResult {
    const update: ConfigUpdate = {};
    const changedFields: string[] = [];
    for (const field of STRING_FIELDS) {
        if (draft[field] !== base[field]) {
            (update as Record<string, unknown>)[field] = draft[field];
            changedFields.push(field);
        }
    }
    for (const field of NUMBER_FIELDS) {
        if (draft[field] !== base[field]) {
            (update as Record<string, unknown>)[field] = draft[field];
            changedFields.push(field);
        }
    }
    for (const field of BOOLEAN_FIELDS) {
        if (draft[field] !== base[field]) {
            (update as Record<string, unknown>)[field] = draft[field];
            changedFields.push(field);
        }
    }
    const token = typeof options.clusterToken === 'string' ? options.clusterToken.trim() : '';
    if (options.clearToken) {
        update.clearToken = true;
        changedFields.push('clusterToken');
    }
    else if (token !== '') {
        update.clusterToken = token;
        changedFields.push('clusterToken');
    }
    return { update, changedFields };
}
export interface AccessListLineIssue {
    line: number;
    message: string;
    value: string;
}
export interface AccessListValidationResult {
    /** Cleaned, deduplicated entries ready to send. */
    items: string[];
    /** Blocking issues (control characters, entries longer than 64 chars). */
    errors: AccessListLineIssue[];
    /** Duplicate lines that were dropped. */
    duplicates: AccessListLineIssue[];
    /** Number of blank lines that were ignored. */
    emptyLines: number;
    canSave: boolean;
}
const CONTROL_CHAR_PATTERN = /\p{Cc}/u;
const MAX_ACCESS_ITEM_LENGTH = 64;
/** Validate a one-entry-per-line textarea value for an access list. */
export function validateAccessListText(text: string): AccessListValidationResult {
    const lines = text.split(/\r?\n/);
    const items: string[] = [];
    const errors: AccessListLineIssue[] = [];
    const duplicates: AccessListLineIssue[] = [];
    const seen = new Set<string>();
    let emptyLines = 0;
    lines.forEach((raw, index) => {
        const line = index + 1;
        const value = raw.trim();
        if (value === '') {
            emptyLines += 1;
            return;
        }
        if (CONTROL_CHAR_PATTERN.test(value)) {
            errors.push({ line, value, message: tr("\u6761\u76EE\u4E0D\u80FD\u5305\u542B\u63A7\u5236\u5B57\u7B26") });
            return;
        }
        if ([...value].length > MAX_ACCESS_ITEM_LENGTH) {
            errors.push({ line, value, message: tr("\u6761\u76EE\u957F\u5EA6\u4E0D\u80FD\u8D85\u8FC7 64 \u4E2A\u5B57\u7B26") });
            return;
        }
        if (seen.has(value)) {
            duplicates.push({ line, value, message: trTpl("\u91CD\u590D\u6761\u76EE\uFF08\u7B2C {0} \u884C\uFF09", line) });
            return;
        }
        seen.add(value);
        items.push(value);
    });
    return {
        items,
        errors,
        duplicates,
        emptyLines,
        canSave: errors.length === 0,
    };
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
export type PillTone = 'running' | 'pending' | 'stopped' | 'error' | 'success' | 'warning' | 'cancelled' | 'unknown';
export function healthStatusTone(status: string): PillTone {
    switch (status.toLowerCase()) {
        case 'ok':
        case 'pass':
        case 'healthy':
            return 'success';
        case 'warn':
        case 'warning':
            return 'warning';
        case 'error':
        case 'fail':
        case 'failed':
        case 'critical':
            return 'error';
        default:
            return 'unknown';
    }
}
export function worldStatusTone(world: {
    running: boolean;
    status: string;
}): PillTone {
    if (world.running)
        return 'running';
    const status = world.status.toLowerCase();
    if (status === 'starting' || status === 'stopping' || status === 'pending')
        return 'pending';
    if (status === 'error' || status === 'crashed' || status === 'failed')
        return 'error';
    if (status === 'stopped' || status === 'offline' || status === 'exited' || status === '')
        return 'stopped';
    return 'stopped';
}
export function actionRisk(action: RoomAction): 'low' | 'medium' | 'high' {
    if (action === 'stop')
        return 'high';
    if (action === 'restart')
        return 'medium';
    return 'medium';
}
export interface JoinInfo {
    roomName: string;
    ports: number[];
    publicIp: string | null;
    passwordSet: boolean;
    tokenSet: boolean;
    hasWorlds: boolean;
    totalWorlds: number;
    runningWorlds: number;
}
/** Derive join/connection details from overview + config without exposing secrets. */
export function buildJoinInfo(overview: RoomOverview | undefined, config: RoomConfig | undefined): JoinInfo {
    const worlds = overview?.worlds ?? [];
    const ports: number[] = [];
    const pushPort = (port: number | undefined | null) => {
        if (typeof port === 'number' && Number.isFinite(port) && port > 0 && !ports.includes(port)) {
            ports.push(port);
        }
    };
    pushPort(config?.masterPort);
    for (const world of worlds) {
        if (world.isMaster)
            pushPort(world.port);
    }
    for (const world of worlds) {
        if (!world.isMaster)
            pushPort(world.port);
    }
    const bindIp = config?.bindIp?.trim() ?? '';
    const masterIp = config?.masterIp?.trim() ?? '';
    const publicIp = bindIp || masterIp || null;
    return {
        roomName: config?.clusterName || overview?.clusterName || '',
        ports,
        publicIp,
        passwordSet: Boolean(config?.clusterPassword),
        tokenSet: Boolean(config?.tokenSet),
        hasWorlds: worlds.length > 0,
        totalWorlds: overview?.totalWorlds ?? worlds.length,
        runningWorlds: overview?.runningWorlds ?? worlds.filter((w) => w.running).length,
    };
}
export function accessListLabel(list: AccessListName): string {
    switch (list) {
        case 'admins':
            return tr("\u7BA1\u7406\u5458");
        case 'whitelist':
            return tr("\u767D\u540D\u5355");
        case 'blacklist':
            return tr("\u9ED1\u540D\u5355");
    }
}

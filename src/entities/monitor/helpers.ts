import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { isRecord } from '../../shared/lib/guards.ts';
import { alertSchema, eventDTOSchema, luajitStatusSummarySchema, monitorPlayerSnapshotSchema, monitorSnapshotSchema, playerUpdateSchema, playersSnapshotSchema, systemMetricsSchema, worldHistoryPointSchema, worldStateSchema, type Alert, type EventDTO, type MonitorLuaJitSummary, type MonitorPlayerSnapshot, type MonitorSnapshot, type PlayersSnapshot, type SseEnvelope, type WorldHistoryPoint, } from './schemas.ts';
export const MAX_EVENT_TIMELINE = 500;
export const MAX_ALERT_HISTORY = 100;
export const MAX_WORLD_HISTORY_POINTS = 1200;
export const MAX_SNAPSHOT_JOBS = 100;
export const HEALTH_LOW_THRESHOLD = 25;
export const HEALTH_CRITICAL_THRESHOLD = 15;
export const HUNGER_LOW_THRESHOLD = 15;
export const SANITY_LOW_THRESHOLD = 15;
export type MonitorPlayer = MonitorPlayerSnapshot & {
    worldUuid: string;
    updatedAt?: string;
};
export type SparklineMetric = 'cpu' | 'rss' | 'players';
export interface SparklinePoint {
    ts?: string;
    value: number;
}
export function emptyMonitorSnapshot(epoch = '', seq = 0, ts?: string): MonitorSnapshot {
    return {
        epoch,
        seq,
        ts,
        clusterName: '',
        worlds: [],
        players: [],
        events: [],
        alerts: [],
        jobs: [],
        luajit: undefined,
        system: undefined,
        worldsHistory: undefined,
        worldHistory: undefined,
    };
}
function envelopeMeta(snapshot: MonitorSnapshot, envelopeInput: unknown): Pick<MonitorSnapshot, 'epoch' | 'seq' | 'ts'> {
    const env = isRecord(envelopeInput) ? envelopeInput : {};
    return {
        epoch: typeof env.epoch === 'string' ? env.epoch : snapshot.epoch,
        seq: typeof env.seq === 'number' && Number.isFinite(env.seq) ? env.seq : snapshot.seq,
        ts: typeof env.ts === 'string' ? env.ts : snapshot.ts,
    };
}
function envelopePayload(envelopeInput: unknown): unknown {
    if (isRecord(envelopeInput) && 'payload' in envelopeInput)
        return envelopeInput.payload;
    return envelopeInput;
}
function isStaleMonitorFrame(base: MonitorSnapshot, env: Partial<SseEnvelope>, topic: string): boolean {
    const incomingEpoch = typeof env.epoch === 'string' && env.epoch ? env.epoch : undefined;
    const incomingSeq = typeof env.seq === 'number' && Number.isFinite(env.seq) ? env.seq : undefined;
    if (!incomingEpoch || !base.epoch)
        return false;
    const isSnapshot = topic === 'snapshot';
    if (incomingEpoch !== base.epoch)
        return !isSnapshot;
    if (incomingSeq === undefined || topic === 'reset' || topic === 'ready')
        return false;
    if (isSnapshot)
        return incomingSeq < base.seq;
    return incomingSeq <= base.seq;
}
function snapshotFromRaw(raw: unknown): MonitorSnapshot | null {
    const parsed = monitorSnapshotSchema.safeParse(raw);
    if (parsed.success)
        return parsed.data;
    if (isRecord(raw) && 'snapshot' in raw) {
        const nested = monitorSnapshotSchema.safeParse(raw.snapshot);
        if (nested.success)
            return nested.data;
    }
    return null;
}
function worldHistoryRecord(snapshot: MonitorSnapshot): Record<string, WorldHistoryPoint[]> {
    return { ...(snapshot.worldsHistory ?? snapshot.worldHistory ?? {}) };
}
function mergeWorld(snapshot: MonitorSnapshot, raw: unknown, metaTs: string | undefined): MonitorSnapshot {
    const parsed = worldStateSchema.safeParse(raw);
    if (!parsed.success)
        return snapshot;
    const incoming = parsed.data;
    if (!incoming.uuid)
        return snapshot;
    const worlds = snapshot.worlds.slice();
    const index = worlds.findIndex((world) => world.uuid === incoming.uuid);
    if (index >= 0)
        worlds[index] = { ...worlds[index], ...incoming };
    else
        worlds.push(incoming);
    const worldsHistory = worldHistoryRecord(snapshot);
    const point = worldHistoryPointSchema.parse({
        ts: incoming.ts ?? metaTs,
        cpuPercent: incoming.cpuPercent,
        rssBytes: incoming.rssBytes,
        playersOnline: incoming.playersOnline,
    });
    const previous = worldsHistory[incoming.uuid] ?? [];
    worldsHistory[incoming.uuid] = [...previous, point].slice(-MAX_WORLD_HISTORY_POINTS);
    return { ...snapshot, worlds, worldsHistory };
}
function extractPlayersSnapshots(payload: unknown): PlayersSnapshot[] {
    const items = Array.isArray(payload)
        ? payload
        : isRecord(payload) && Array.isArray(payload.snapshots)
            ? payload.snapshots
            : [payload];
    const out: PlayersSnapshot[] = [];
    for (const item of items) {
        if (!isRecord(item))
            continue;
        if (!Array.isArray(item.players) && item.players !== null)
            continue;
        const parsed = playersSnapshotSchema.safeParse(item);
        if (parsed.success)
            out.push(parsed.data);
    }
    return out;
}
function mergePlayers(snapshot: MonitorSnapshot, payload: unknown, metaTs: string | undefined): MonitorSnapshot {
    const incoming = extractPlayersSnapshots(payload);
    if (incoming.length === 0)
        return snapshot;
    let players: MonitorSnapshot['players'] = snapshot.players.slice();
    const worlds = snapshot.worlds.slice();
    for (const group of incoming) {
        const ts = group.ts ?? metaTs;
        players = players.filter((item) => {
            if (!isRecord(item))
                return false;
            if (Array.isArray(item.players))
                return item.worldUuid !== group.worldUuid;
            return !(typeof item.worldUuid === 'string' && item.worldUuid === group.worldUuid);
        });
        players.push({ ...group, ts });
        const worldIndex = worlds.findIndex((world) => world.uuid === group.worldUuid);
        if (worldIndex >= 0) {
            worlds[worldIndex] = { ...worlds[worldIndex], playersOnline: group.players.length };
        }
    }
    return { ...snapshot, players, worlds };
}
function playerIdentity(player: MonitorPlayerSnapshot): string {
    if (player.kuId)
        return `ku:${player.kuId}`;
    if (player.steamId)
        return `steam:${player.steamId}`;
    if (player.name)
        return `name:${player.name}`;
    return '';
}
function extractPlayerUpdate(payload: unknown, metaTs: string | undefined): {
    worldUuid: string;
    ts?: string;
    player: MonitorPlayerSnapshot;
} | null {
    if (!isRecord(payload))
        return null;
    if (isRecord(payload.player)) {
        const parsed = playerUpdateSchema.safeParse(payload);
        if (parsed.success) {
            return {
                worldUuid: parsed.data.worldUuid || parsed.data.player.worldUuid,
                ts: parsed.data.ts ?? metaTs ?? undefined,
                player: {
                    ...parsed.data.player,
                    worldUuid: parsed.data.player.worldUuid || parsed.data.worldUuid,
                },
            };
        }
    }
    const flat = monitorPlayerSnapshotSchema.safeParse(payload);
    if (!flat.success)
        return null;
    const worldUuid = typeof payload.worldUuid === 'string' ? payload.worldUuid : flat.data.worldUuid;
    return {
        worldUuid,
        ts: typeof payload.ts === 'string' ? payload.ts : metaTs ?? undefined,
        player: { ...flat.data, worldUuid: flat.data.worldUuid || worldUuid },
    };
}
function mergePlayerUpdate(snapshot: MonitorSnapshot, payload: unknown, metaTs: string | undefined): MonitorSnapshot {
    const update = extractPlayerUpdate(payload, metaTs);
    if (!update)
        return snapshot;
    const key = playerIdentity(update.player);
    const players = snapshot.players.slice();
    const worlds = snapshot.worlds.slice();
    let targetIndex = players.findIndex((item) => isRecord(item) && Array.isArray(item.players) && item.worldUuid === update.worldUuid);
    if (targetIndex < 0) {
        const group: PlayersSnapshot = {
            worldUuid: update.worldUuid,
            ts: update.ts,
            players: [update.player],
        };
        players.push(group);
        targetIndex = players.length - 1;
    }
    else {
        const group = players[targetIndex] as PlayersSnapshot;
        const groupPlayers = group.players.slice();
        const existingIndex = key
            ? groupPlayers.findIndex((item) => playerIdentity(item) === key)
            : -1;
        if (existingIndex >= 0)
            groupPlayers[existingIndex] = update.player;
        else
            groupPlayers.push(update.player);
        players[targetIndex] = { ...group, ts: update.ts, players: groupPlayers };
    }
    const worldIndex = worlds.findIndex((world) => world.uuid === update.worldUuid);
    if (worldIndex >= 0) {
        const group = players[targetIndex] as PlayersSnapshot;
        worlds[worldIndex] = { ...worlds[worldIndex], playersOnline: group.players.length };
    }
    return { ...snapshot, players, worlds };
}
function eventKey(event: EventDTO): string {
    return `${event.time}|${event.type}|${event.worldUuid}|${event.name}`;
}
function prependEvent(snapshot: MonitorSnapshot, payload: unknown, metaTs: string | undefined): MonitorSnapshot {
    const parsed = eventDTOSchema.safeParse(payload);
    if (!parsed.success)
        return snapshot;
    const event = parsed.data;
    if (!event.time && metaTs)
        event.time = metaTs;
    const key = eventKey(event);
    if (snapshot.events.some((item) => eventKey(item) === key))
        return snapshot;
    return {
        ...snapshot,
        events: [event, ...snapshot.events].slice(0, MAX_EVENT_TIMELINE),
    };
}
export function alertKey(alert: Alert): string {
    if (alert.id)
        return alert.id;
    return `${alert.rule}|${alert.target.kuId ?? ''}|${alert.target.worldUuid ?? ''}|${alert.ts}`;
}
function mergeAlerts(snapshot: MonitorSnapshot, payload: unknown): MonitorSnapshot {
    let incoming: Alert[] = [];
    let replace = false;
    if (Array.isArray(payload)) {
        replace = true;
        for (const item of payload) {
            const parsed = alertSchema.safeParse(item);
            if (parsed.success)
                incoming.push(parsed.data);
        }
    }
    else if (isRecord(payload) && Array.isArray(payload.items)) {
        replace = true;
        for (const item of payload.items) {
            const parsed = alertSchema.safeParse(item);
            if (parsed.success)
                incoming.push(parsed.data);
        }
    }
    else {
        const parsed = alertSchema.safeParse(payload);
        if (!parsed.success)
            return snapshot;
        incoming = [parsed.data];
    }
    if (replace) {
        return { ...snapshot, alerts: incoming.slice(-MAX_ALERT_HISTORY) };
    }
    const merged = snapshot.alerts.slice();
    for (const alert of incoming) {
        const key = alertKey(alert);
        const index = merged.findIndex((item) => alertKey(item) === key);
        if (index >= 0)
            merged[index] = alert;
        else
            merged.push(alert);
    }
    return { ...snapshot, alerts: merged.slice(-MAX_ALERT_HISTORY) };
}
function jobIdOf(value: unknown): string | null {
    if (!isRecord(value))
        return null;
    if (typeof value.id === 'number' && Number.isFinite(value.id))
        return String(value.id);
    if (typeof value.id === 'string' && value.id.trim() !== '')
        return value.id;
    return null;
}
function mergeJob(snapshot: MonitorSnapshot, payload: unknown): MonitorSnapshot {
    const candidate = isRecord(payload) && isRecord(payload.job) ? payload.job : payload;
    const id = jobIdOf(candidate);
    if (id === null)
        return snapshot;
    const jobs = snapshot.jobs.slice();
    const index = jobs.findIndex((item) => jobIdOf(item) === id);
    if (index >= 0)
        jobs[index] = candidate;
    else
        jobs.unshift(candidate);
    return { ...snapshot, jobs: jobs.slice(0, MAX_SNAPSHOT_JOBS) };
}
/**
 * Pure client-side reducer that folds one monitor SSE event into the snapshot
 * baseline. Returns a new snapshot object; never mutates the input.
 */
export function applySseEventToSnapshot(snapshot: MonitorSnapshot | undefined, topic: string, envelopeInput: unknown): MonitorSnapshot {
    const env = isRecord(envelopeInput) ? (envelopeInput as Partial<SseEnvelope>) : {};
    const base = snapshot ?? emptyMonitorSnapshot(typeof env.epoch === 'string' ? env.epoch : '', typeof env.seq === 'number' ? env.seq : 0, typeof env.ts === 'string' ? env.ts : undefined);
    const meta = envelopeMeta(base, envelopeInput);
    const payload = envelopePayload(envelopeInput);
    if (topic === 'reset' || topic === 'ready')
        return base;
    if (topic === 'snapshot') {
        const parsed = snapshotFromRaw(payload);
        if (parsed) {
            const candidateEpoch = parsed.epoch || (typeof env.epoch === 'string' ? env.epoch : '');
            if (snapshot && base.epoch && candidateEpoch === base.epoch && parsed.seq < base.seq)
                return base;
            return parsed;
        }
        if (snapshot && isStaleMonitorFrame(base, env, topic))
            return base;
        return { ...base, ...meta };
    }
    if (snapshot && isStaleMonitorFrame(base, env, topic))
        return base;
    if (topic === 'world') {
        return { ...mergeWorld(base, payload, meta.ts), ...meta };
    }
    if (topic === 'players') {
        return { ...mergePlayers(base, payload, meta.ts), ...meta };
    }
    if (topic === 'player') {
        return { ...mergePlayerUpdate(base, payload, meta.ts), ...meta };
    }
    if (topic === 'event') {
        return { ...prependEvent(base, payload, meta.ts), ...meta };
    }
    if (topic === 'alerts') {
        return { ...mergeAlerts(base, payload), ...meta };
    }
    if (topic === 'job') {
        return { ...mergeJob(base, payload), ...meta };
    }
    if (topic === 'system') {
        const parsed = systemMetricsSchema.safeParse(payload);
        if (!parsed.success)
            return { ...base, ...meta };
        return { ...base, ...meta, system: parsed.data };
    }
    if (topic === 'luajit') {
        return { ...base, ...meta, luajit: payload };
    }
    return { ...base, ...meta };
}
/* ------------------------------------------------------------------ */
/* Vitals thresholds                                                   */
/* ------------------------------------------------------------------ */
export type VitalTone = 'normal' | 'warning' | 'danger' | 'critical';
export function clampPercent(value: number): number {
    if (!Number.isFinite(value))
        return 0;
    return Math.min(100, Math.max(0, value));
}
export function vitalPercent(vital: {
    current?: number | null;
    max?: number | null;
    percent?: number | null;
} | null | undefined): number {
    if (!vital)
        return 0;
    const percent = typeof vital.percent === 'number' && Number.isFinite(vital.percent) ? vital.percent : 0;
    if (percent > 0)
        return clampPercent(percent);
    const current = typeof vital.current === 'number' && Number.isFinite(vital.current) ? vital.current : 0;
    const max = typeof vital.max === 'number' && Number.isFinite(vital.max) ? vital.max : 0;
    if (max > 0)
        return clampPercent((current / max) * 100);
    return clampPercent(percent);
}
export function healthTone(percent: number): VitalTone {
    const value = clampPercent(percent);
    if (value < HEALTH_CRITICAL_THRESHOLD)
        return 'critical';
    if (value < HEALTH_LOW_THRESHOLD)
        return 'danger';
    return 'normal';
}
export function hungerTone(percent: number): VitalTone {
    const value = clampPercent(percent);
    if (value < HUNGER_LOW_THRESHOLD)
        return 'critical';
    return 'normal';
}
export function sanityTone(percent: number): VitalTone {
    const value = clampPercent(percent);
    if (value < SANITY_LOW_THRESHOLD)
        return 'critical';
    return 'normal';
}
export function vitalTone(kind: 'health' | 'hunger' | 'sanity', percent: number): VitalTone {
    if (kind === 'health')
        return healthTone(percent);
    if (kind === 'hunger')
        return hungerTone(percent);
    return sanityTone(percent);
}
export function isLowHealth(percent: number): boolean {
    return clampPercent(percent) < HEALTH_LOW_THRESHOLD;
}
export function isLowHunger(percent: number): boolean {
    return clampPercent(percent) < HUNGER_LOW_THRESHOLD;
}
export function isLowSanity(percent: number): boolean {
    return clampPercent(percent) < SANITY_LOW_THRESHOLD;
}
export function isAlertingPlayer(player: MonitorPlayerSnapshot): boolean {
    if (player.isGhost)
        return false;
    if (typeof player.health.max === 'number' && player.health.max > 0 && isLowHealth(vitalPercent(player.health)))
        return true;
    if (typeof player.hunger.max === 'number' && player.hunger.max > 0 && isLowHunger(vitalPercent(player.hunger)))
        return true;
    if (typeof player.sanity.max === 'number' && player.sanity.max > 0 && isLowSanity(vitalPercent(player.sanity)))
        return true;
    return false;
}
/* ------------------------------------------------------------------ */
/* Player aggregation, sorting and filtering                           */
/* ------------------------------------------------------------------ */
function isPlayersSnapshot(item: unknown): item is PlayersSnapshot {
    return isRecord(item) && Array.isArray(item.players);
}
export function flattenSnapshotPlayers(snapshot: MonitorSnapshot | undefined): MonitorPlayer[] {
    if (!snapshot)
        return [];
    const out: MonitorPlayer[] = [];
    for (const item of snapshot.players) {
        if (isPlayersSnapshot(item)) {
            const groupTs = item.ts ?? snapshot.ts;
            for (const player of item.players) {
                out.push({
                    ...player,
                    worldUuid: player.worldUuid || item.worldUuid,
                    updatedAt: groupTs,
                });
            }
        }
        else {
            const player = item as MonitorPlayerSnapshot;
            out.push({
                ...player,
                worldUuid: player.worldUuid,
                updatedAt: snapshot.ts,
            });
        }
    }
    return out;
}
export type MonitorPlayerSort = 'health' | 'hunger' | 'sanity' | 'name';
export function sortMonitorPlayers(players: readonly MonitorPlayer[], sort: MonitorPlayerSort): MonitorPlayer[] {
    const copy = players.slice();
    copy.sort((a, b) => {
        if (sort === 'name') {
            return (a.name || a.kuId || '').localeCompare(b.name || b.kuId || '');
        }
        const diff = vitalPercent(a[sort]) - vitalPercent(b[sort]);
        if (diff !== 0)
            return diff;
        return (a.name || a.kuId || '').localeCompare(b.name || b.kuId || '');
    });
    return copy;
}
export function filterMonitorPlayers(players: readonly MonitorPlayer[], options: {
    onlyAlert?: boolean;
} = {}): MonitorPlayer[] {
    if (!options.onlyAlert)
        return players.slice();
    return players.filter(isAlertingPlayer);
}
export function playerOnlineDurationSec(player: Pick<MonitorPlayer, 'sessionStartedAt' | 'updatedAt'>, now?: string | number): number | null {
    if (!player.sessionStartedAt)
        return null;
    const start = Date.parse(player.sessionStartedAt);
    if (!Number.isFinite(start))
        return null;
    const endRaw = now ?? player.updatedAt ?? Date.now();
    const end = typeof endRaw === 'number' ? endRaw : Date.parse(endRaw);
    if (!Number.isFinite(end))
        return null;
    return Math.max(0, Math.floor((end - start) / 1000));
}
/** Parse the aggregate /api/v2/players/online response into monitor players. */
export function normalizeOnlinePlayers(raw: unknown): MonitorPlayer[] {
    const out: MonitorPlayer[] = [];
    if (Array.isArray(raw)) {
        for (const item of raw) {
            const player = monitorPlayerSnapshotSchema.safeParse(item);
            if (player.success) {
                out.push({ ...player.data, worldUuid: player.data.worldUuid, updatedAt: undefined });
            }
        }
        return out;
    }
    if (!isRecord(raw) || !Array.isArray(raw.worlds))
        return out;
    const requestedAt = typeof raw.requestedAt === 'string' ? raw.requestedAt : undefined;
    for (const worldItem of raw.worlds) {
        if (!isRecord(worldItem) || !Array.isArray(worldItem.players))
            continue;
        const worldUuid = typeof worldItem.worldUuid === 'string' ? worldItem.worldUuid : '';
        const updatedAt = typeof worldItem.requestedAt === 'string'
            ? worldItem.requestedAt
            : requestedAt;
        for (const item of worldItem.players) {
            const parsed = monitorPlayerSnapshotSchema.safeParse(item);
            if (!parsed.success)
                continue;
            out.push({
                ...parsed.data,
                worldUuid: parsed.data.worldUuid || worldUuid,
                updatedAt,
            });
        }
    }
    return out;
}
/* ------------------------------------------------------------------ */
/* Sparkline history helpers                                           */
/* ------------------------------------------------------------------ */
export function getWorldHistory(snapshot: MonitorSnapshot | undefined, worldUuid: string): WorldHistoryPoint[] {
    if (!snapshot)
        return [];
    const history = snapshot.worldsHistory ?? snapshot.worldHistory;
    if (!history)
        return [];
    return history[worldUuid] ?? [];
}
export function hasWorldHistory(snapshot: MonitorSnapshot | undefined): boolean {
    if (!snapshot)
        return false;
    const history = snapshot.worldsHistory ?? snapshot.worldHistory;
    if (!history)
        return false;
    return Object.values(history).some((points) => Array.isArray(points) && points.length > 0);
}
function spanValue(span: {
    cpuPercent: number;
    rssBytes: number;
    playersOnline: number;
}, metric: SparklineMetric): number {
    if (metric === 'cpu')
        return span.cpuPercent;
    if (metric === 'rss')
        return span.rssBytes;
    return span.playersOnline;
}
export function extractSparklinePoints(snapshot: MonitorSnapshot | undefined, worldUuid: string, metric: SparklineMetric): SparklinePoint[] {
    if (!snapshot)
        return [];
    const history = getWorldHistory(snapshot, worldUuid);
    if (history.length > 0) {
        return history.map((point) => ({
            ts: point.ts ?? undefined,
            value: spanValue(point, metric),
        }));
    }
    const world = snapshot.worlds.find((item) => item.uuid === worldUuid);
    if (!world)
        return [];
    return [{ ts: world.ts ?? undefined, value: spanValue(world, metric) }];
}
export function filterSparklineWindow(points: readonly SparklinePoint[], windowSeconds: number): SparklinePoint[] {
    if (points.length <= 1 || !Number.isFinite(windowSeconds) || windowSeconds <= 0) {
        return points.slice();
    }
    let end = NaN;
    for (let i = points.length - 1; i >= 0; i -= 1) {
        const ts = points[i].ts;
        if (!ts)
            continue;
        const parsed = Date.parse(ts);
        if (Number.isFinite(parsed)) {
            end = parsed;
            break;
        }
    }
    if (!Number.isFinite(end))
        return points.slice();
    const cutoff = end - windowSeconds * 1000;
    const filtered = points.filter((point) => {
        if (!point.ts)
            return true;
        const parsed = Date.parse(point.ts);
        return Number.isFinite(parsed) ? parsed >= cutoff : true;
    });
    return filtered.length > 0 ? filtered : points.slice(-1);
}
/* ------------------------------------------------------------------ */
/* Sorting alerts / events                                             */
/* ------------------------------------------------------------------ */
function timeValue(value: string | undefined): number {
    if (!value)
        return 0;
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : 0;
}
export function sortAlertsNewestFirst(alerts: readonly Alert[]): Alert[] {
    return alerts.slice().sort((a, b) => timeValue(b.ts) - timeValue(a.ts));
}
export function sortEventsNewestFirst(events: readonly EventDTO[]): EventDTO[] {
    return events.slice().sort((a, b) => timeValue(b.time) - timeValue(a.time));
}
export function eventDedupeKey(event: EventDTO): string {
    return eventKey(event);
}
/* ------------------------------------------------------------------ */
/* LuaJIT summary                                                      */
/* ------------------------------------------------------------------ */
export function parseLuaJitSummary(value: unknown): MonitorLuaJitSummary | null {
    let candidate = value;
    if (Array.isArray(value))
        candidate = value.length > 0 ? value[0] : undefined;
    if (!isRecord(candidate))
        return null;
    const parsed = luajitStatusSummarySchema.safeParse(candidate);
    return parsed.success ? parsed.data : null;
}
/* ------------------------------------------------------------------ */
/* Formatting                                                          */
/* ------------------------------------------------------------------ */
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
export function formatDuration(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds <= 0)
        return tr("0\u79D2");
    const total = Math.floor(seconds);
    const days = Math.floor(total / 86400);
    const hours = Math.floor((total % 86400) / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    if (days > 0)
        return hours > 0 ? trTpl("{0}\u5929{1}\u5C0F\u65F6", days, hours) : trTpl("{0}\u5929", days);
    if (hours > 0)
        return minutes > 0 ? trTpl("{0}\u5C0F\u65F6{1}\u5206", hours, minutes) : trTpl("{0}\u5C0F\u65F6", hours);
    if (minutes > 0)
        return secs > 0 ? trTpl("{0}\u5206{1}\u79D2", minutes, secs) : trTpl("{0}\u5206", minutes);
    return trTpl("{0}\u79D2", secs);
}
export function formatPercent(value: number): string {
    if (!Number.isFinite(value))
        return '0%';
    return `${value.toFixed(value >= 100 ? 0 : 1)}%`;
}
export function formatDateTime(value: string | null | undefined): string {
    if (!value)
        return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime()))
        return value;
    return date.toLocaleString('zh-CN', { hour12: false });
}

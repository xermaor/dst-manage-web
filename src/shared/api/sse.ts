import { isRecord } from '../lib/guards.ts';

export interface SseEnvelope {
    epoch?: string;
    seq?: number;
    ts?: string;
    payload?: unknown;
}

export interface MonitorCursor {
    epoch: string;
    seq: number;
}

export type MonitorStreamState = 'connected' | 'reconnecting' | 'degraded';

export interface MonitorStreamOptions {
    url?: string;
    topics?: string[];
    world?: string;
    onState?: (state: MonitorStreamState) => void;
    onEvent?: (topic: string, data: unknown, envelope: SseEnvelope) => void;
    heartbeatTimeoutMs?: number;
}

const DEFAULT_STREAM_URL = '/api/v2/monitor/stream';
const CONTROL_EVENTS = ['snapshot', 'reset', 'ready'];
const DEFAULT_TOPICS = ['world', 'players', 'player', 'event', 'job', 'luajit', 'alerts', 'system'];
const BACKOFF_BASE_MS = 1000;
const BACKOFF_MAX_MS = 15000;
const DEFAULT_HEARTBEAT_TIMEOUT_MS = 30000;
const DEGRADED_AFTER_FAILURES = 2;

export function parseCursor(raw: string | null | undefined): MonitorCursor | null {
    if (typeof raw !== 'string') return null;
    const value = raw.trim();
    if (!value) return null;
    const separator = value.lastIndexOf(':');
    if (separator <= 0 || separator === value.length - 1) return null;
    const epoch = value.slice(0, separator);
    const seqPart = value.slice(separator + 1);
    if (!/^\d+$/.test(seqPart)) return null;
    const seq = Number(seqPart);
    if (!Number.isSafeInteger(seq)) return null;
    return { epoch, seq };
}

/**
 * Returns true when an incoming cursor is stale relative to the current one.
 * Control frames may repeat the current sequence (snapshot reset at the same
 * watermark), while data events must strictly advance within an epoch.
 */
export function isStaleCursor(current: string | null | undefined, incoming: string | null | undefined, control = false): boolean {
    const currentCursor = parseCursor(current);
    const incomingCursor = parseCursor(incoming);
    if (!currentCursor || !incomingCursor) return false;
    if (currentCursor.epoch !== incomingCursor.epoch) return false;
    return control ? incomingCursor.seq < currentCursor.seq : incomingCursor.seq <= currentCursor.seq;
}

export function nextBackoff(attempt: number, random: () => number = Math.random): number {
    const step = Number.isFinite(attempt) ? Math.max(0, Math.floor(attempt)) : 0;
    const capped = Math.min(BACKOFF_MAX_MS, BACKOFF_BASE_MS * 2 ** step);
    const sample = Math.min(1, Math.max(0, random()));
    return Math.round(capped * (0.5 + 0.5 * sample));
}

export function buildStreamUrl(
    basePath: string,
    params: { topics?: string[]; world?: string; cursor?: string } = {},
): string {
    const parts: string[] = [];
    const topics = params.topics?.map((topic) => topic.trim()).filter(Boolean) ?? [];
    if (topics.length > 0) {
        parts.push(`topics=${topics.map(encodeURIComponent).join(',')}`);
    }
    if (params.world) {
        parts.push(`world=${encodeURIComponent(params.world)}`);
    }
    if (params.cursor) {
        parts.push(`cursor=${encodeURIComponent(params.cursor)}`);
    }
    if (parts.length === 0) return basePath;
    return `${basePath}${basePath.includes('?') ? '&' : '?'}${parts.join('&')}`;
}


function normalizeEnvelope(parsed: unknown): { envelope: SseEnvelope; data: unknown } {
    if (isRecord(parsed) && ('payload' in parsed || 'epoch' in parsed || 'seq' in parsed || 'ts' in parsed)) {
        const envelope: SseEnvelope = {
            epoch: typeof parsed.epoch === 'string' ? parsed.epoch : undefined,
            seq: typeof parsed.seq === 'number' ? parsed.seq : undefined,
            ts: typeof parsed.ts === 'string' ? parsed.ts : undefined,
            payload: parsed.payload,
        };
        return {
            envelope,
            data: 'payload' in parsed ? parsed.payload : parsed,
        };
    }
    return {
        envelope: { payload: parsed },
        data: parsed,
    };
}

type MonitorEventHandler = (data: unknown, envelope: SseEnvelope) => void;

export class MonitorStream {
    private readonly streamUrl: string;
    private readonly streamTopics?: string[];
    private readonly world?: string;
    private readonly heartbeatTimeoutMs: number;
    private readonly options: MonitorStreamOptions;
    private readonly handlers = new Map<string, Set<MonitorEventHandler>>();
    private readonly eventNames = new Set<string>();

    private source: EventSource | null = null;
    private listenedEvents = new Set<string>();
    private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    private heartbeatTimer: ReturnType<typeof setTimeout> | null = null;
    private cursor: string | null = null;
    private attempt = 0;
    private running = false;
    private state: MonitorStreamState | null = null;

    constructor(options: MonitorStreamOptions = {}) {
        this.options = options;
        this.streamUrl = options.url ?? DEFAULT_STREAM_URL;
        this.streamTopics = options.topics ? [...options.topics] : undefined;
        this.world = options.world;
        this.heartbeatTimeoutMs = options.heartbeatTimeoutMs && options.heartbeatTimeoutMs > 0
            ? options.heartbeatTimeoutMs
            : DEFAULT_HEARTBEAT_TIMEOUT_MS;
        for (const name of CONTROL_EVENTS) this.eventNames.add(name);
        const topics = this.streamTopics && this.streamTopics.length > 0
            ? this.streamTopics
            : DEFAULT_TOPICS;
        for (const name of topics) this.eventNames.add(name);
    }

    start(): void {
        if (this.running) return;
        this.running = true;
        this.attempt = 0;
        this.open();
    }

    stop(): void {
        this.running = false;
        this.state = null;
        this.cursor = null;
        if (this.reconnectTimer !== null) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }
        this.closeSource();
    }

    on(topic: string, handler: MonitorEventHandler): () => void {
        let set = this.handlers.get(topic);
        if (!set) {
            set = new Set();
            this.handlers.set(topic, set);
        }
        set.add(handler);
        if (!this.eventNames.has(topic)) {
            this.eventNames.add(topic);
            if (this.source) this.listen(this.source, topic);
        }
        return () => {
            set.delete(handler);
        };
    }

    getCursor(): string | null {
        return this.cursor;
    }

    private open(): void {
        if (!this.running) return;
        this.closeSource();

        const url = buildStreamUrl(this.streamUrl, {
            topics: this.streamTopics,
            world: this.world,
            cursor: this.cursor ?? undefined,
        });
        const source = new EventSource(url);
        this.source = source;
        this.listenedEvents = new Set();

        source.onopen = () => {
            if (this.source !== source) return;
            this.resetHeartbeat();
            this.emitState('connected');
        };
        source.onerror = () => {
            if (this.source !== source) return;
            this.closeSource();
            this.scheduleReconnect();
        };

        for (const name of this.eventNames) {
            this.listen(source, name);
        }
        this.resetHeartbeat();
    }

    private listen(source: EventSource, eventName: string): void {
        if (this.listenedEvents.has(eventName)) return;
        this.listenedEvents.add(eventName);
        source.addEventListener(eventName, (event) => {
            if (this.source !== source) return;
            this.handleMessage(eventName, event as MessageEvent<string>);
        });
    }

    private handleMessage(topic: string, event: MessageEvent<string>): void {
        this.resetHeartbeat();
        if (typeof event.data !== 'string' || !event.data) return;

        let parsed: unknown;
        try {
            parsed = JSON.parse(event.data);
        } catch {
            return;
        }

        const { envelope, data } = normalizeEnvelope(parsed);
        const cursor = event.lastEventId
            || (envelope.epoch !== undefined && envelope.seq !== undefined
                ? `${envelope.epoch}:${envelope.seq}`
                : '');
        const control = CONTROL_EVENTS.includes(topic);
        if (cursor && isStaleCursor(this.cursor, cursor, control)) {
            // Replayed pre-snapshot events must not move the cursor backward or
            // be applied over a fresher baseline snapshot.
            return;
        }
        if (cursor) {
            const incomingCursor = parseCursor(cursor);
            const currentCursor = parseCursor(this.cursor);
            if (!incomingCursor || !currentCursor || incomingCursor.epoch !== currentCursor.epoch || incomingCursor.seq >= currentCursor.seq) {
                this.cursor = cursor;
            }
        }

        this.attempt = 0;
        this.emitState('connected');

        try {
            this.options.onEvent?.(topic, data, envelope);
        } catch (error) {
            console.error('MonitorStream onEvent failed', error);
        }

        const handlers = this.handlers.get(topic);
        if (!handlers) return;
        for (const handler of [...handlers]) {
            try {
                handler(data, envelope);
            } catch (error) {
                console.error('MonitorStream handler failed', error);
            }
        }
    }

    private emitState(next: MonitorStreamState): void {
        if (this.state === next) return;
        this.state = next;
        this.options.onState?.(next);
    }

    private scheduleReconnect(): void {
        if (!this.running || this.reconnectTimer !== null) return;
        const attempt = this.attempt;
        const delay = nextBackoff(attempt);
        this.attempt = attempt + 1;
        this.emitState(attempt >= DEGRADED_AFTER_FAILURES ? 'degraded' : 'reconnecting');
        this.reconnectTimer = setTimeout(() => {
            this.reconnectTimer = null;
            if (this.running) this.open();
        }, delay);
    }

    private resetHeartbeat(): void {
        if (this.heartbeatTimer !== null) {
            clearTimeout(this.heartbeatTimer);
            this.heartbeatTimer = null;
        }
        if (!this.running) return;
        this.heartbeatTimer = setTimeout(() => {
            this.heartbeatTimer = null;
            if (!this.running) return;
            this.closeSource();
            this.scheduleReconnect();
        }, this.heartbeatTimeoutMs);
    }

    private closeSource(): void {
        if (this.heartbeatTimer !== null) {
            clearTimeout(this.heartbeatTimer);
            this.heartbeatTimer = null;
        }
        const source = this.source;
        if (source) {
            this.source = null;
            source.onopen = null;
            source.onerror = null;
            source.close();
        }
        this.listenedEvents.clear();
    }
}

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import { useLocation } from 'react-router-dom';
import { useUserStore } from '../../store/useUserStore';
import { MonitorStream, type MonitorStreamState, type SseEnvelope } from '../../shared/api/sse';

export type RealtimeConnectionState = MonitorStreamState | 'idle';
export type RealtimeTopicHandler = (data: unknown, envelope: SseEnvelope) => void;

export interface RealtimeContextValue {
    connectionState: RealtimeConnectionState;
    subscribe: (topic: string, handler: RealtimeTopicHandler) => () => void;
}

const RealtimeContext = createContext<RealtimeContextValue | undefined>(undefined);

const MONITOR_TOPICS = [
    'world',
    'players',
    'player',
    'event',
    'job',
    'luajit',
    'alerts',
    'system',
];

export function RealtimeProvider({ children }: { children: ReactNode }) {
    const location = useLocation();
    const [streamState, setStreamState] = useState<RealtimeConnectionState>('idle');
    const authenticated = useUserStore((state) => state.user !== null);
    const handlersRef = useRef(new Map<string, Set<RealtimeTopicHandler>>());

    const subscribe = useCallback((topic: string, handler: RealtimeTopicHandler) => {
        let handlers = handlersRef.current.get(topic);
        if (!handlers) {
            handlers = new Set();
            handlersRef.current.set(topic, handlers);
        }
        handlers.add(handler);
        return () => {
            handlers.delete(handler);
        };
    }, []);

    useEffect(() => {
        const onStorage = (event: StorageEvent) => {
            if (authenticated && (event.key === 'user' || event.key === null)) {
                void useUserStore.getState().fetchUser();
            }
        };
        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
    }, [authenticated]);

    // Re-evaluate on route changes so login/logout toggles the connection without extra state wiring.
    const isAuthPath = location.pathname.startsWith('/login') || location.pathname.startsWith('/init');
    const enabled = authenticated && !isAuthPath;
    const streamSupported = typeof EventSource !== 'undefined';

    useEffect(() => {
        if (!enabled || !streamSupported) return;

        let cancelled = false;
        let stream: MonitorStream | null = null;
        try {
            stream = new MonitorStream({
                topics: MONITOR_TOPICS,
                onState: (state) => {
                    if (!cancelled) setStreamState(state);
                },
                onEvent: (topic, data, envelope) => {
                    const handlers = handlersRef.current.get(topic);
                    if (!handlers) return;
                    for (const handler of [...handlers]) {
                        try {
                            handler(data, envelope);
                        } catch (error) {
                            console.error('Realtime subscriber failed', error);
                        }
                    }
                },
            });
            stream.start();
        } catch (error) {
            // The v2 endpoint may be absent on older backends; degrade to polling instead of breaking the UI.
            console.warn('Monitor stream unavailable:', error);
            stream?.stop();
            stream = null;
            queueMicrotask(() => {
                if (!cancelled) setStreamState('degraded');
            });
        }

        return () => {
            cancelled = true;
            try {
                stream?.stop();
            } catch (error) {
                console.warn('Failed to stop monitor stream:', error);
            }
            setStreamState('idle');
        };
    }, [enabled, streamSupported]);

    const connectionState: RealtimeConnectionState = !enabled
        ? 'idle'
        : streamSupported
            ? streamState
            : 'degraded';

    const value = useMemo<RealtimeContextValue>(
        () => ({ connectionState, subscribe }),
        [connectionState, subscribe],
    );

    return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtime(): RealtimeContextValue {
    const context = useContext(RealtimeContext);
    if (!context) {
        throw new Error('useRealtime must be used within RealtimeProvider');
    }
    return context;
}

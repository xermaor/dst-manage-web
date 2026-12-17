import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRealtime } from '../../app/providers/RealtimeProvider';
import { api } from '../../shared/api/http';
import type { SseEnvelope as StreamEnvelope } from '../../shared/api/sse';
import { useUserStore } from '../../store/useUserStore';
import { applySseEventToSnapshot, emptyMonitorSnapshot } from '../../entities/monitor/helpers';
import {
    monitorSnapshotSchema,
    type MonitorSnapshot,
} from '../../entities/monitor/schemas';

export const monitorSnapshotQueryKey = ['v2', 'monitor', 'snapshot'] as const;

const REALTIME_TOPICS = [
    'world',
    'players',
    'player',
    'event',
    'alerts',
    'job',
    'system',
    'luajit',
    'snapshot',
    'reset',
] as const;

const BATCH_WINDOW_MS = 100;

export async function fetchMonitorSnapshot(signal?: AbortSignal): Promise<MonitorSnapshot> {
    const raw = await api.get<unknown>('/api/v2/monitor/snapshot', { signal });
    return monitorSnapshotSchema.parse(raw);
}

export interface MonitorSnapshotOptions {
    enabled?: boolean;
    refetchInterval?: number | false;
}

export function useMonitorSnapshot(options: MonitorSnapshotOptions = {}) {
    const { connectionState } = useRealtime();
    const authenticated = useUserStore((state) => Boolean(state.user));
    const enabled = options.enabled ?? authenticated;

    return useQuery({
        queryKey: monitorSnapshotQueryKey,
        queryFn: ({ signal }) => fetchMonitorSnapshot(signal),
        enabled,
        staleTime: 3000,
        refetchInterval: options.refetchInterval ?? (connectionState === 'connected' ? false : 5000),
        refetchIntervalInBackground: false,
    });
}

interface QueuedEvent {
    topic: string;
    envelope: StreamEnvelope;
}

/**
 * Bridges the shared RealtimeProvider EventSource into the monitor snapshot
 * query cache. Events are batched on a short timer so bursts do not cause one
 * render per event. Never opens a second EventSource.
 */
export function useMonitorRealtimeIntegration(): void {
    const { subscribe } = useRealtime();
    const queryClient = useQueryClient();

    useEffect(() => {
        const queue: QueuedEvent[] = [];
        let timer: number | null = null;
        let resetPending = false;

        const flush = () => {
            timer = null;
            if (resetPending) {
                resetPending = false;
                queue.length = 0;
                void queryClient.invalidateQueries({ queryKey: monitorSnapshotQueryKey });
                return;
            }
            if (queue.length === 0) return;
            const batch = queue.splice(0, queue.length);
            queryClient.setQueryData<MonitorSnapshot>(monitorSnapshotQueryKey, (previous) => {
                let next = previous;
                for (const item of batch) {
                    next = applySseEventToSnapshot(next, item.topic, item.envelope);
                }
                return next ?? emptyMonitorSnapshot();
            });
        };

        const schedule = () => {
            if (timer !== null) return;
            timer = window.setTimeout(flush, BATCH_WINDOW_MS);
        };

        const unsubscribers = REALTIME_TOPICS.map((topic) =>
            subscribe(topic, (data, envelope) => {
                if (topic === 'reset') {
                    resetPending = true;
                    queue.length = 0;
                    schedule();
                    return;
                }
                queue.push({
                    topic,
                    envelope: { ...envelope, payload: data },
                });
                schedule();
            }),
        );

        return () => {
            for (const unsubscribe of unsubscribers) unsubscribe();
            if (timer !== null) {
                window.clearTimeout(timer);
                timer = null;
            }
        };
    }, [queryClient, subscribe]);
}

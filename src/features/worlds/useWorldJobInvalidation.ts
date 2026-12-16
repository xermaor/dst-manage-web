import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useRealtime } from '../../app/providers/RealtimeProvider';
import { jobsQueryKey } from '../../entities/jobs/queries';
import { worldKeys } from '../../entities/world/queries';

/**
 * Subscribes to realtime `job` events so world lists/details refresh as soon as
 * a lifecycle job changes state. SSE is best-effort; queries also poll.
 */
export function useWorldJobInvalidation(onJob?: () => void) {
    const queryClient = useQueryClient();
    const { subscribe } = useRealtime();
    const onJobRef = useRef(onJob);
    useEffect(() => {
        onJobRef.current = onJob;
    }, [onJob]);

    useEffect(
        () =>
            subscribe('job', () => {
                void queryClient.invalidateQueries({
                    queryKey: worldKeys.all,
                    predicate: (query) => {
                        const kind = query.queryKey[2];
                        return kind !== 'logs' && kind !== 'config';
                    },
                });
                void queryClient.invalidateQueries({ queryKey: jobsQueryKey });
                onJobRef.current?.();
            }),
        [subscribe, queryClient],
    );
}

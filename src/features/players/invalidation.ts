import type { QueryClient } from '@tanstack/react-query';
import { jobsQueryKey } from '../../entities/jobs/queries';
import { playerKeys } from './api';

/** Invalidates all player data queries (excluding the static action catalog) and jobs. */
export function invalidatePlayerQueries(queryClient: QueryClient): void {
    void queryClient.invalidateQueries({
        queryKey: playerKeys.all,
        predicate: (query) => query.queryKey[2] !== 'actions',
    });
    void queryClient.invalidateQueries({ queryKey: jobsQueryKey });
}

export function invalidatePlayerOperations(queryClient: QueryClient): void {
    void queryClient.invalidateQueries({ queryKey: playerKeys.operationsAll });
}

export function invalidatePlayerOnlineAndLists(queryClient: QueryClient): void {
    void queryClient.invalidateQueries({ queryKey: playerKeys.onlineAll });
    void queryClient.invalidateQueries({ queryKey: playerKeys.lists });
    void queryClient.invalidateQueries({ queryKey: playerKeys.stats });
}

export function invalidateRoomAccessQueries(queryClient: QueryClient): void {
    void queryClient.invalidateQueries({
        queryKey: ['v2', 'room'],
        predicate: (query) => query.queryKey[2] === 'access',
    });
}

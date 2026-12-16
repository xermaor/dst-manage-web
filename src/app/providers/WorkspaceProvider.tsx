import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { resolveWorld } from '../../shared/workspace/selection';
import { fetchRoomOverview } from '../../features/rooms/api';
import { useWorldJobInvalidation } from '../../features/worlds/useWorldJobInvalidation';
import type { RoomOverview } from '../../entities/room/schemas';
import { fetchWorlds, worldKeys } from '../../entities/world/queries';
import { WorkspaceContext, type WorkspaceContextValue } from './useWorkspace';

const WORLD_STORAGE_KEY = 'currentWorld';

function readStoredWorld(): string {
    try {
        return localStorage.getItem(WORLD_STORAGE_KEY) ?? '';
    }
    catch {
        return '';
    }
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
    const location = useLocation();
    const queryClient = useQueryClient();
    const [storedWorld, setStoredWorld] = useState(readStoredWorld);
    useWorldJobInvalidation(() => { void queryClient.invalidateQueries({ queryKey: ['v2', 'room', 'overview'] }); });
    const overviewQuery = useQuery<RoomOverview>({
        queryKey: ['v2', 'room', 'overview'],
        queryFn: ({ signal }) => fetchRoomOverview(signal),
        staleTime: 10000,
        refetchInterval: 15000,
    });
    const worldsQuery = useQuery({
        queryKey: worldKeys.list(),
        queryFn: fetchWorlds,
        staleTime: 10000,
        refetchInterval: 15000,
    });
    const worlds = useMemo(() => worldsQuery.data?.filter((world) => world.uuid) ?? [], [worldsQuery.data]);
    const overview = overviewQuery.data;
    const { currentWorld, invalidWorld } = resolveWorld(worlds, location, storedWorld);
    // Remember only a resolved target. A broken deep link must not replace the last valid world.
    const uuid = currentWorld?.uuid;
    if (uuid && uuid !== storedWorld) setStoredWorld(uuid);
    useEffect(() => {
        if (!uuid) return;
        try {
            localStorage.setItem(WORLD_STORAGE_KEY, uuid);
        }
        catch {
            // Storage can be unavailable in hardened browser contexts.
        }
    }, [uuid]);
    const refresh = useCallback(() => {
        void queryClient.invalidateQueries({ queryKey: ['v2', 'room', 'overview'] });
        void queryClient.invalidateQueries({ queryKey: worldKeys.list() });
    }, [queryClient]);
    const value = useMemo<WorkspaceContextValue>(() => ({
        clusterName: overview?.clusterName || '',
        overview,
        overviewError: overviewQuery.error,
        worlds,
        totalWorlds: overview?.totalWorlds ?? worlds.length,
        runningWorlds: overview?.runningWorlds ?? worlds.filter((world) => world.running).length,
        loading: overviewQuery.isLoading || worldsQuery.isLoading,
        currentWorld,
        invalidWorld: worldsQuery.data ? invalidWorld : '',
        worldsError: worldsQuery.error,
        refresh,
    }), [overview, worlds, currentWorld, invalidWorld, refresh, overviewQuery.isLoading, overviewQuery.error, worldsQuery.isLoading, worldsQuery.data, worldsQuery.error]);
    return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { api } from '../../shared/api/http';
import { roomOverviewSchema, type RoomOverview } from '../../entities/room/schemas';
import { fetchWorlds, worldKeys } from '../../entities/world/queries';
import type { World } from '../../entities/world/schemas';

export interface WorkspaceContextValue {
    clusterName: string;
    overview?: RoomOverview;
    worlds: World[];
    totalWorlds: number;
    runningWorlds: number;
    loading: boolean;
    currentWorld?: World;
    selectWorld: (uuid: string) => void;
    refresh: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | undefined>(undefined);
const WORLD_STORAGE_KEY = 'currentWorld';

function readStoredWorld(): string {
    try {
        return localStorage.getItem(WORLD_STORAGE_KEY) ?? '';
    }
    catch {
        return '';
    }
}

function worldFromLocation(pathname: string, search: string): string {
    const param = new URLSearchParams(search).get('world')?.trim();
    if (param)
        return param;
    const match = /^\/worlds\/([^/]+)/.exec(pathname);
    if (match?.[1])
        return decodeURIComponent(match[1]);
    return '';
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
    const location = useLocation();
    const queryClient = useQueryClient();
    const [storedWorld, setStoredWorld] = useState(readStoredWorld);
    const overviewQuery = useQuery<RoomOverview>({
        queryKey: ['v2', 'room', 'overview'],
        queryFn: async ({ signal }) => {
            const raw = await api.get<unknown>('/api/v2/room/overview', { signal });
            return roomOverviewSchema.parse(raw);
        },
        staleTime: 10000,
        refetchInterval: 15000,
    });
    const worldsQuery = useQuery({
        queryKey: worldKeys.list(),
        queryFn: () => fetchWorlds(),
        staleTime: 10000,
        refetchInterval: 15000,
    });
    const worlds = useMemo(() => worldsQuery.data ?? [], [worldsQuery.data]);
    const overview = overviewQuery.data;
    const locationWorld = worldFromLocation(location.pathname, location.search);
    useEffect(() => {
        if (!locationWorld)
            return;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setStoredWorld((previous) => previous === locationWorld ? previous : locationWorld);
        try {
            localStorage.setItem(WORLD_STORAGE_KEY, locationWorld);
        }
        catch {
            // Storage can be unavailable in hardened browser contexts.
        }
    }, [locationWorld]);
    const currentWorld = worlds.find((world) => world.uuid === locationWorld)
        ?? worlds.find((world) => world.uuid === storedWorld)
        ?? worlds.find((world) => world.isMaster)
        ?? worlds[0];
    const selectWorld = useCallback((uuid: string) => {
        setStoredWorld(uuid);
        try {
            localStorage.setItem(WORLD_STORAGE_KEY, uuid);
        }
        catch {
            // Storage can be unavailable in hardened browser contexts.
        }
    }, []);
    const refresh = useCallback(() => {
        void queryClient.invalidateQueries({ queryKey: ['v2', 'room', 'overview'] });
        void queryClient.invalidateQueries({ queryKey: worldKeys.list() });
    }, [queryClient]);
    const value = useMemo<WorkspaceContextValue>(() => ({
        clusterName: overview?.clusterName || '',
        overview,
        worlds,
        totalWorlds: overview?.totalWorlds ?? worlds.length,
        runningWorlds: overview?.runningWorlds ?? worlds.filter((world) => world.running).length,
        loading: overviewQuery.isLoading || worldsQuery.isLoading,
        currentWorld,
        selectWorld,
        refresh,
    }), [overview, worlds, currentWorld, selectWorld, refresh, overviewQuery.isLoading, worldsQuery.isLoading]);
    return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
    const context = useContext(WorkspaceContext);
    if (!context)
        throw new Error('useWorkspace must be used within WorkspaceProvider');
    return context;
}

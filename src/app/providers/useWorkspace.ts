import { createContext, useContext } from 'react';
import type { RoomOverview } from '../../entities/room/schemas';
import type { World } from '../../entities/world/schemas';

export interface WorkspaceContextValue {
    clusterName: string;
    overview?: RoomOverview;
    overviewError: Error | null;
    worlds: World[];
    totalWorlds: number;
    runningWorlds: number;
    loading: boolean;
    currentWorld?: World;
    invalidWorld: string;
    worldsError: Error | null;
    refresh: () => void;
}

export const WorkspaceContext = createContext<WorkspaceContextValue | undefined>(undefined);

export function useWorkspace(): WorkspaceContextValue {
    const context = useContext(WorkspaceContext);
    if (!context) throw new Error('useWorkspace must be used within WorkspaceProvider');
    return context;
}

import { create } from 'zustand';
import { api } from '../shared/api/http';

export type Level = {
    key?: string;
    uuid?: string;
    levelName?: string;
    name?: string;
    isMaster?: boolean;
    location?: string;
    ps?: unknown;
    Ps?: unknown;
    status?: boolean;
    leveldataoverride?: string;
    modoverrides?: string;
};

interface LevelsStore {
    levels: Level[];
    getLevels: () => Level[];
    setLevels: (newLevels: Level[]) => void;
    reFlushLevels: (cluster: string) => Promise<Level[]>;
}

export const useLevelsStore = create<LevelsStore>((set, get) => ({
    levels: [],
    getLevels: () => get().levels,
    setLevels: (newLevels) => set({ levels: newLevels }),
    reFlushLevels: async () => {
        const res = await api.get<{ items?: Array<Record<string, unknown>> }>('/api/v2/worlds');
        const newLevels = (res.items ?? []).map((world) => ({
            uuid: String(world.uuid ?? ''),
            levelName: String(world.name ?? world.levelName ?? ''),
            key: String(world.uuid ?? ''),
            isMaster: Boolean(world.isMaster),
        })) as Level[];
        set({ levels: newLevels });
        return newLevels;
    },
}));

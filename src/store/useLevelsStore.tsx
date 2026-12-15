import { create } from 'zustand';
import { getLevels as fetchLevels } from '../api/validated/game';
import type { LevelData } from '../lib/schemas';

export type Level = Partial<LevelData> & {
    key?: string;
    uuid?: string;
    levelName?: string;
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
        const newLevels = await fetchLevels() as Level[];
        set({ levels: newLevels });
        return newLevels;
    },
}));

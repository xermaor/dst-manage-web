import { create } from 'zustand';

export interface ThemeData {
    borderRadius: number;
    colorPrimary: string;
    Button?: {
        colorPrimary: string;
        algorithm?: boolean;
    };
}

interface ThemeConfigState {
    themeConfig: ThemeData;
    setThemeConfig: (config: ThemeData) => void;
    resetThemeConfig: () => void;
}

const LEGACY_DEFAULT_PRIMARY = '#4850f5';

const defaultData: ThemeData = {
    borderRadius: 8,
    colorPrimary: '#b4531f',
    Button: {
        colorPrimary: '#b4531f',
    },
};

const loadFromStorage = (): ThemeData => {
    try {
        const stored = localStorage.getItem('themeConfig');
        if (stored) {
            const parsed = JSON.parse(stored) as Partial<ThemeData>;
            const merged = { ...defaultData, ...parsed };
            if (merged.colorPrimary && merged.colorPrimary.toLowerCase() === LEGACY_DEFAULT_PRIMARY) {
                merged.colorPrimary = defaultData.colorPrimary;
            }
            return merged;
        }
    } catch (e) {
        console.error('Failed to parse theme config from localStorage', e);
    }
    return defaultData;
};

export const useThemeConfigStore = create<ThemeConfigState>((set) => ({
    themeConfig: loadFromStorage(),
    setThemeConfig: (config: ThemeData) => {
        set(() => {
            localStorage.setItem('themeConfig', JSON.stringify(config));
            return { themeConfig: config };
        });
    },
    resetThemeConfig: () => {
        set(() => {
            localStorage.setItem('themeConfig', JSON.stringify(defaultData));
            return { themeConfig: defaultData };
        });
    },
}));

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type Theme = 'light' | 'dark';

interface ThemeContextType {
    theme: Theme;
    toggleTheme: () => void;
    setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function useTheme(): ThemeContextType {
    const context = useContext(ThemeContext);
    if (!context) {
        throw new Error('useTheme must be used within a ThemeProvider');
    }
    return context;
}

interface ThemeProviderProps {
    children: ReactNode;
}

function applyTheme(theme: Theme) {
    localStorage.setItem('theme', theme);
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
}

export function ThemeProvider({ children }: ThemeProviderProps) {
    const [theme, setThemeState] = useState<Theme>(() => {
        const storedTheme = (localStorage.getItem('theme') as Theme | null) ?? 'dark';
        applyTheme(storedTheme);
        return storedTheme;
    });

    useEffect(() => {
        applyTheme(theme);
    }, [theme]);

    const value = useMemo<ThemeContextType>(() => ({
        theme,
        setTheme: (next: Theme) => {
            applyTheme(next);
            setThemeState(next);
        },
        toggleTheme: () => setThemeState((prev) => {
            const next = prev === 'light' ? 'dark' : 'light';
            applyTheme(next);
            return next;
        }),
    }), [theme]);

    return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

// 兼容旧引用
export const ThemeProvider2 = ThemeProvider;

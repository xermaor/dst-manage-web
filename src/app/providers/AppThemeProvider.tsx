import { useEffect, useMemo, type ReactNode } from 'react';
import { ConfigProvider, theme as antdTheme } from 'antd';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../hooks/useTheme';
import { useThemeConfigStore } from '../../store/useThemeConfigStore';
import { getAntdLocale, syncDayjsLocale } from '../../locales/antdLocale';

const DEFAULT_PRIMARY = '#b4531f';

function cssVar(name: string, fallback: string): string {
    if (typeof window === 'undefined') return fallback;
    const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return value || fallback;
}

export function AppThemeProvider({ children }: { children: ReactNode }) {
    const { theme } = useTheme();
    const { themeConfig } = useThemeConfigStore();
    const { i18n } = useTranslation();
    const language = i18n.resolvedLanguage || i18n.language || 'en';

    useEffect(() => {
        syncDayjsLocale(language);
    }, [language]);

    useEffect(() => {
        document.documentElement.style.setProperty('--theme-primary', themeConfig.colorPrimary);
    }, [themeConfig.colorPrimary]);

    const themeTokens = useMemo(() => {
        const primary = themeConfig.colorPrimary &&
            themeConfig.colorPrimary.toLowerCase() !== DEFAULT_PRIMARY.toLowerCase()
            ? themeConfig.colorPrimary
            : cssVar('--accent', themeConfig.colorPrimary || DEFAULT_PRIMARY);
        const dark = theme === 'dark';
        const fallback = dark
            ? {
                bgBase: '#14120f',
                surface: '#1d1a15',
                surface2: '#27231c',
                surface3: '#322c22',
                text: '#f4ead6',
                textSecondary: '#d4c4a8',
                border: '#3a3226',
                success: '#8fbf5a',
                warning: '#e3b35b',
                danger: '#e06c5c',
                info: '#7fb2d9',
            }
            : {
                bgBase: '#f1eadb',
                surface: '#fffaf0',
                surface2: '#ebe1cd',
                surface3: '#ddcfb4',
                text: '#2a2118',
                textSecondary: '#574633',
                border: '#d4c3a4',
                success: '#4d7c2f',
                warning: '#b7791f',
                danger: '#b3362c',
                info: '#3b6ea5',
            };

        return {
            borderRadius: themeConfig.borderRadius,
            colorPrimary: primary,
            colorSuccess: cssVar('--success', fallback.success),
            colorWarning: cssVar('--warning', fallback.warning),
            colorError: cssVar('--danger', fallback.danger),
            colorInfo: cssVar('--info', fallback.info),
            colorBgBase: cssVar('--surface-0', fallback.bgBase),
            colorBgLayout: cssVar('--surface-0', fallback.bgBase),
            colorBgContainer: cssVar('--surface-1', fallback.surface),
            colorBgElevated: cssVar('--surface-1', fallback.surface),
            colorText: cssVar('--text-primary', fallback.text),
            colorTextSecondary: cssVar('--text-secondary', fallback.textSecondary),
            colorTextTertiary: cssVar('--text-muted', fallback.textSecondary),
            colorTextQuaternary: cssVar('--text-muted', fallback.textSecondary),
            colorBorder: cssVar('--border-subtle', fallback.border),
            colorBorderSecondary: cssVar('--border-subtle', fallback.border),
            colorFillAlter: cssVar('--surface-2', fallback.surface2),
            colorFillSecondary: cssVar('--surface-2', fallback.surface2),
            colorFillTertiary: cssVar('--surface-3', fallback.surface3),
            fontFamily: cssVar('--font-sans', 'system-ui, sans-serif'),
        };
    }, [theme, themeConfig.colorPrimary, themeConfig.borderRadius]);

    return (
        <ConfigProvider
            locale={getAntdLocale(language)}
            theme={{
                algorithm: theme === 'dark' ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
                token: themeTokens,
                components: {
                    Layout: {
                        bodyBg: 'var(--surface-0)',
                        headerBg: 'var(--surface-1)',
                        siderBg: 'var(--surface-1)',
                    },
                    Card: {
                        borderRadiusLG: 14,
                    },
                    Table: {
                        headerBg: theme === 'dark' ? 'rgba(255,255,255,0.03)' : 'rgba(15,23,42,0.02)',
                    },
                },
            }}
        >
            {children}
        </ConfigProvider>
    );
}

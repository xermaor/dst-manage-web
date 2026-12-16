import { useEffect, useMemo, type ReactNode } from 'react';
import { ConfigProvider, theme as antdTheme } from 'antd';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../hooks/useTheme';
import { useThemeConfigStore } from '../../store/useThemeConfigStore';
import { getAntdLocale, syncDayjsLocale } from '../../locales/antdLocale';

const DEFAULT_PRIMARY = '#4850F5';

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
                bgBase: '#0a0d13',
                surface: '#12161f',
                surface2: '#181d29',
                surface3: '#202737',
                text: '#f1f5f9',
                textSecondary: '#c2ccda',
                border: '#2a3242',
                success: '#4ade80',
                warning: '#fbbf24',
                danger: '#f87171',
                info: '#60a5fa',
            }
            : {
                bgBase: '#f4f5f8',
                surface: '#ffffff',
                surface2: '#eef0f4',
                surface3: '#e2e6ee',
                text: '#111827',
                textSecondary: '#475569',
                border: '#d9dee7',
                success: '#15803d',
                warning: '#b45309',
                danger: '#c81e1e',
                info: '#1d4ed8',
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

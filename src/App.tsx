import { useEffect } from 'react';
import { HashRouter } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { App as AntdApp, ConfigProvider, theme as antdTheme } from 'antd';
import { ThemeProvider, useTheme } from './hooks/useTheme';
import { useThemeConfigStore } from './store/useThemeConfigStore';
import { getAntdLocale, syncDayjsLocale } from './locales/antdLocale';
import ErrorBoundary from './components/ErrorBoundary';
import VersionNotice from './components/VersionNotice';
import { registerMessage } from './lib/feedback';
import Routes from './routes';
import './locales/i18n';
import './styles/tokens.css';
import './styles/motion.css';
import './index.css';

function FeedbackBridge() {
    const { message } = AntdApp.useApp();
    registerMessage(message);
    return null;
}

function ThemedApp() {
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

    const tokens = {
        borderRadius: themeConfig.borderRadius,
        colorPrimary: themeConfig.colorPrimary,
    };

    return (
        <ConfigProvider
            locale={getAntdLocale(language)}
            theme={{
                algorithm: theme === 'dark' ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
                token: tokens,
                components: {
                    Layout: {
                        bodyBg: 'var(--app-bg)',
                        headerBg: 'var(--app-surface)',
                        siderBg: 'var(--app-surface)',
                    },
                    Card: {
                        borderRadiusLG: 12,
                    },
                    Table: {
                        headerBg: theme === 'dark' ? 'rgba(255,255,255,0.03)' : 'rgba(15,23,42,0.02)',
                    },
                },
            }}
        >
            <AntdApp>
                <FeedbackBridge />
                <VersionNotice />
                <ErrorBoundary>
                    <Routes />
                </ErrorBoundary>
            </AntdApp>
        </ConfigProvider>
    );
}

export default function App() {
    return (
        <ThemeProvider>
            <HashRouter>
                <ThemedApp />
            </HashRouter>
        </ThemeProvider>
    );
}

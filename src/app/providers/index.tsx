import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { App as AntdApp } from 'antd';
import { queryClient } from '../queryClient';
import { registerMessage } from '../../lib/feedback';
import { I18nProvider } from './I18nProvider';
import { AppThemeProvider } from './AppThemeProvider';
import { RealtimeProvider } from './RealtimeProvider';

function FeedbackBridge() {
    const { message } = AntdApp.useApp();
    registerMessage(message);
    return null;
}

export function AppProviders({ children }: { children: ReactNode }) {
    const [languageEpoch, setLanguageEpoch] = useState(0);

    useEffect(() => {
        const onLanguageChanged = () => setLanguageEpoch((value) => value + 1);
        window.addEventListener('app-language-changed', onLanguageChanged);
        return () => window.removeEventListener('app-language-changed', onLanguageChanged);
    }, []);

    return (
        <QueryClientProvider client={queryClient}>
            <I18nProvider>
                <AppThemeProvider>
                    <AntdApp>
                        <FeedbackBridge />
                        <Fragment key={languageEpoch}>
                            <RealtimeProvider>{children}</RealtimeProvider>
                        </Fragment>
                    </AntdApp>
                </AppThemeProvider>
            </I18nProvider>
        </QueryClientProvider>
    );
}

export { RealtimeProvider, useRealtime } from './RealtimeProvider';
export type { RealtimeConnectionState } from './RealtimeProvider';

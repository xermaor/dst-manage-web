import { HashRouter } from 'react-router-dom';
import { ThemeProvider } from './hooks/useTheme';
import ErrorBoundary from './components/ErrorBoundary';
import VersionNotice from './components/VersionNotice';
import { AppProviders } from './app/providers';
import AppRouter from './app/router';

export default function App() {
    return (
        <ThemeProvider>
            <HashRouter>
                <AppProviders>
                    <VersionNotice />
                    <ErrorBoundary>
                        <AppRouter />
                    </ErrorBoundary>
                </AppProviders>
            </HashRouter>
        </ThemeProvider>
    );
}

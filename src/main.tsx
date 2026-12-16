import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/motion.css';
import './styles/base.css';
import './index.css';
import App from './App.tsx';
import { initI18n } from './locales/i18n.tsx';
import { preferredLanguage } from './shared/i18n/language';
import { loadAntdLocale } from './locales/antdLocale';
import { loadTrDictionary } from './shared/i18n/tr.ts';

async function bootstrap() {
    const language = preferredLanguage();
    await Promise.all([initI18n(language), loadAntdLocale(language), loadTrDictionary(language)]);
    createRoot(document.getElementById('root')!).render(
        <StrictMode>
            <App />
        </StrictMode>,
    );
}

void bootstrap();

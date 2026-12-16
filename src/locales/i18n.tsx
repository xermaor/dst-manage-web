import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';
import { normalizeLanguage, type SupportedLanguage } from '../shared/i18n/language';
import english from './lang/en.json';

async function readBundle(lang: SupportedLanguage): Promise<Record<string, string>> {
    switch (lang) {
        case 'zh': return (await import('./lang/zh.json')).default;
        case 'jp': return (await import('./lang/jp.json')).default;
        case 'kr': return (await import('./lang/kr.json')).default;
        case 'es': return (await import('./lang/es.json')).default;
        case 'en': return english;
    }
}

export async function initI18n(lang: SupportedLanguage): Promise<void> {
    if (i18n.isInitialized) return;
    const resources = { en: { translation: english }, [lang]: { translation: await readBundle(lang) } };
    await i18n
        .use(LanguageDetector)
        .use(initReactI18next)
        .init({
            resources,
            fallbackLng: 'en',
            lng: lang,
            interpolation: { escapeValue: false },
        });
}

/** Resource store methods are available only after init. */
export async function loadLanguageResources(language: string): Promise<void> {
    const lang = normalizeLanguage(language);
    if (!i18n.hasResourceBundle(lang, 'translation')) {
        i18n.addResourceBundle(lang, 'translation', await readBundle(lang));
    }
}

export default i18n;

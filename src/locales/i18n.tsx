import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';

const SUPPORTED = ['en', 'zh', 'jp', 'kr', 'es'] as const;
export type SupportedLanguage = (typeof SUPPORTED)[number];

export function normalizeLanguage(raw: string | null | undefined): SupportedLanguage {
    const value = (raw || '').trim().toLowerCase();
    if (value.startsWith('zh')) return 'zh';
    if (value.startsWith('ja') || value.startsWith('jp')) return 'jp';
    if (value.startsWith('ko') || value.startsWith('kr')) return 'kr';
    if (value.startsWith('es')) return 'es';
    if (value.startsWith('en')) return 'en';
    return 'en';
}

export function preferredLanguage(): SupportedLanguage {
    try {
        const saved = localStorage.getItem('language');
        if (saved && (SUPPORTED as readonly string[]).includes(saved)) return saved as SupportedLanguage;
        return normalizeLanguage(navigator.language);
    } catch {
        return 'en';
    }
}

/** Loads one language bundle on demand so only the active locale ships up front. */
export async function loadLanguageResources(language: string): Promise<void> {
    const lang = normalizeLanguage(language);
    if (i18n.hasResourceBundle(lang, 'translation')) return;
    let bundle: Record<string, string>;
    switch (lang) {
        case 'zh':
            bundle = (await import('./lang/zh.json')).default;
            break;
        case 'jp':
            bundle = (await import('./lang/jp.json')).default;
            break;
        case 'kr':
            bundle = (await import('./lang/kr.json')).default;
            break;
        case 'es':
            bundle = (await import('./lang/es.json')).default;
            break;
        default:
            bundle = (await import('./lang/en.json')).default;
            break;
    }
    i18n.addResourceBundle(lang, 'translation', bundle, true, true);
}

let initialized = false;

export async function initI18n(): Promise<void> {
    if (initialized) return;
    const lang = preferredLanguage();
    await loadLanguageResources(lang);
    await i18n
        .use(LanguageDetector)
        .use(initReactI18next)
        .init({
            resources: {},
            fallbackLng: lang,
            lng: lang,
            debug: false,
            interpolation: {
                escapeValue: false,
            },
        });
    initialized = true;
}

export { SUPPORTED };
export default i18n;

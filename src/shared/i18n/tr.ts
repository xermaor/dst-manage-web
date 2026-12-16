import { normalizeLanguage } from './language.ts';

type Dictionary = Record<string, string>;

const dictionaries: Record<string, Dictionary> = {};
let currentLanguage = 'zh';

// Dynamic imports keep each translation dictionary out of the initial bundle;
// only the active non-Chinese language is downloaded.
async function loadDictionary(lang: string): Promise<Dictionary | null> {
    switch (lang) {
        case 'en':
            return (await import('./dict/en.json')).default;
        case 'jp':
            return (await import('./dict/jp.json')).default;
        case 'kr':
            return (await import('./dict/kr.json')).default;
        case 'es':
            return (await import('./dict/es.json')).default;
        default:
            return null;
    }
}

/**
 * Loads the supplementary dictionary used for text whose source key is the
 * Chinese UI string. Chinese itself needs no dictionary.
 */
export async function loadTrDictionary(language: string): Promise<void> {
    const lang = normalizeLanguage(language);
    currentLanguage = lang;
    if (lang === 'zh' || dictionaries[lang]) return;
    try {
        const dict = await loadDictionary(lang);
        if (dict) dictionaries[lang] = dict;
    } catch (error) {
        console.warn('failed to load translation dictionary', lang, error);
    }
}

/** Translates a Chinese source string using the currently loaded dictionary. */
export function tr(text: string): string {
    if (currentLanguage === 'zh') return text;
    const dict = dictionaries[currentLanguage];
    if (!dict) return text;
    return dict[text] ?? text;
}

/**
 * Translates a template string whose placeholders are `{0}`, `{1}`, ... and
 * interpolates the supplied values after translation.
 */
export function trTpl(template: string, ...values: unknown[]): string {
    const translated = tr(template);
    return translated.replace(/\{(\d+)\}/g, (_match, index: string) => {
        return String(values[Number(index)]);
    });
}

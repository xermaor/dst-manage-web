import type { Locale } from 'antd/es/locale';
import enUS from 'antd/locale/en_US';
import dayjs from 'dayjs';
import type { SupportedLanguage } from './i18n';
import { normalizeLanguage } from './i18n';

const antdLocales: Partial<Record<SupportedLanguage, Locale>> = { en: enUS };

const dayjsLocaleNames: Record<SupportedLanguage, string> = {
    zh: 'zh-cn',
    en: 'en',
    jp: 'ja',
    kr: 'ko',
    es: 'es',
};

// Ant Design and Day.js locale bundles are loaded on demand to keep them out of
// the initial entry chunk.
export async function loadAntdLocale(language: string): Promise<void> {
    const lang = normalizeLanguage(language);
    if (!antdLocales[lang]) {
        switch (lang) {
            case 'zh':
                antdLocales.zh = (await import('antd/locale/zh_CN')).default;
                await import('dayjs/locale/zh-cn');
                break;
            case 'jp':
                antdLocales.jp = (await import('antd/locale/ja_JP')).default;
                await import('dayjs/locale/ja');
                break;
            case 'kr':
                antdLocales.kr = (await import('antd/locale/ko_KR')).default;
                await import('dayjs/locale/ko');
                break;
            case 'es':
                antdLocales.es = (await import('antd/locale/es_ES')).default;
                await import('dayjs/locale/es');
                break;
            default:
                antdLocales.en = enUS;
                break;
        }
    }
    dayjs.locale(dayjsLocaleNames[lang]);
}

export function getAntdLocale(language: string): Locale {
    const lang = normalizeLanguage(language);
    return antdLocales[lang] ?? enUS;
}

export function syncDayjsLocale(language: string): void {
    const lang = normalizeLanguage(language);
    dayjs.locale(dayjsLocaleNames[lang]);
}

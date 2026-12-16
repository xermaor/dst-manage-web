export const SUPPORTED = ['en', 'zh', 'jp', 'kr', 'es'] as const;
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

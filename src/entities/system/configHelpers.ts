import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { isRecord } from '../../shared/lib/guards.ts';
/** CamelCase v2 DTO for DST global configuration. */
export interface DstConfig {
    steamcmd: string;
    forceInstallDir: string;
    doNotStarveServerDirectory: string;
    cluster: string;
    backup: string;
    modDownloadPath: string;
    arch: ServerArch;
    flPatchEnabled: boolean;
    /** Legacy compatibility value; read-only for the UI. */
    bin: number;
    beta: number;
    ugcDirectory: string;
    persistentStorageRoot: string;
    confDir: string;
    containerMode: boolean;
    flPatchSupported: boolean;
}
export type ServerArch = 32 | 64;
export type DstConfigWritableKey = Exclude<keyof DstConfig, 'bin' | 'containerMode' | 'flPatchSupported'>;
export const DST_CONFIG_WRITABLE_KEYS: readonly DstConfigWritableKey[] = [
    'steamcmd',
    'forceInstallDir',
    'doNotStarveServerDirectory',
    'cluster',
    'backup',
    'modDownloadPath',
    'arch',
    'flPatchEnabled',
    'beta',
    'ugcDirectory',
    'persistentStorageRoot',
    'confDir',
];
/** Fields fixed by the Docker image paths and locked in container mode. */
export const DST_CONFIG_CONTAINER_LOCKED_KEYS: readonly DstConfigWritableKey[] = [
    'steamcmd',
    'forceInstallDir',
    'cluster',
];
/** Fields that must not be empty when editable. */
export const DST_CONFIG_REQUIRED_KEYS: readonly DstConfigWritableKey[] = [
    'steamcmd',
    'forceInstallDir',
    'cluster',
    'backup',
    'modDownloadPath',
];
export const DST_CONFIG_FIELD_LABELS: Record<DstConfigWritableKey, string> = {
    steamcmd: tr("SteamCMD \u8DEF\u5F84"),
    forceInstallDir: tr("DST \u670D\u52A1\u7AEF\u5B89\u88C5\u76EE\u5F55"),
    doNotStarveServerDirectory: tr("DST \u670D\u52A1\u7AEF\u6570\u636E\u76EE\u5F55"),
    cluster: tr("\u96C6\u7FA4\u540D\u79F0"),
    backup: tr("\u5907\u4EFD\u76EE\u5F55"),
    modDownloadPath: tr("\u6A21\u7EC4\u4E0B\u8F7D\u76EE\u5F55"),
    arch: tr("\u670D\u52A1\u5668\u67B6\u6784"),
    flPatchEnabled: tr("FL \u6027\u80FD\u8865\u4E01"),
    beta: tr("Beta \u6D4B\u8BD5\u5206\u652F"),
    ugcDirectory: tr("UGC \u76EE\u5F55"),
    persistentStorageRoot: tr("\u5B58\u6863\u6839\u76EE\u5F55"),
    confDir: tr("\u914D\u7F6E\u76EE\u5F55"),
};
export interface DstConfigArchOption {
    value: ServerArch;
    label: string;
    description: string;
}
export const DST_CONFIG_ARCH_OPTIONS: readonly DstConfigArchOption[] = [
    {
        value: 32,
        label: tr("32 \u4F4D"),
        description: tr("\u6807\u51C6 32 \u4F4D\u4E13\u7528\u670D\u52A1\u7AEF\uFF08\u9ED8\u8BA4\uFF09"),
    },
    {
        value: 64,
        label: tr("64 \u4F4D"),
        description: tr("64 \u4F4D\u4E13\u7528\u670D\u52A1\u7AEF\uFF0C\u53EF\u542F\u7528 FL \u6027\u80FD\u8865\u4E01\u5E76\u6309\u4E16\u754C\u9009\u62E9 Lua \u8FD0\u884C\u6A21\u5F0F"),
    },
];
export const DST_CONFIG_ARCH_VALUES: readonly ServerArch[] = DST_CONFIG_ARCH_OPTIONS.map((option) => option.value);
const DST_CONFIG_LEGACY_BIN_VALUES: readonly number[] = [32, 64, 100, 164, 200];
function archFromLegacyBin(bin: number): ServerArch {
    return bin === 32 ? 32 : 64;
}
function patchFromLegacyBin(bin: number): boolean {
    return bin === 164 || bin === 200;
}
function legacyBinFromLaunch(arch: ServerArch, flPatchEnabled: boolean): number {
    if (arch === 32)
        return 32;
    return flPatchEnabled ? 164 : 64;
}
const SAFE_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/;
function isObjectRecord(value: unknown): value is Record<string, unknown> {
    return isRecord(value);
}
function textField(record: Record<string, unknown>, keys: readonly string[], fallback = ''): string {
    for (const key of keys) {
        const value = record[key];
        if (typeof value === 'string')
            return value;
        if (typeof value === 'number' && Number.isFinite(value))
            return String(value);
    }
    return fallback;
}
function numberField(record: Record<string, unknown>, keys: readonly string[], fallback: number): number {
    for (const key of keys) {
        const value = record[key];
        if (typeof value === 'number' && Number.isFinite(value))
            return value;
        if (typeof value === 'string' && value.trim() !== '') {
            const parsed = Number(value);
            if (Number.isFinite(parsed))
                return parsed;
        }
    }
    return fallback;
}
function booleanField(record: Record<string, unknown>, keys: readonly string[]): boolean {
    return optionalBooleanField(record, keys) === true;
}
function optionalBooleanField(record: Record<string, unknown>, keys: readonly string[]): boolean | undefined {
    for (const key of keys) {
        if (typeof record[key] === 'boolean')
            return record[key] as boolean;
    }
    return undefined;
}
/** Normalizes a v2 camelCase DTO (tolerating legacy snake_case fields). */
export function normalizeDstConfig(raw: unknown): DstConfig {
    const record = isObjectRecord(raw) ? raw : {};
    const nested = isObjectRecord(record.data)
        ? record.data
        : isObjectRecord(record.config)
            ? record.config
            : record;
    const rawBin = Math.trunc(numberField(nested, ['bin'], 32));
    const bin = DST_CONFIG_LEGACY_BIN_VALUES.includes(rawBin) ? rawBin : 32;
    const rawArch = Math.trunc(numberField(nested, ['arch'], 0));
    const arch: ServerArch = rawArch === 32 || rawArch === 64 ? rawArch : archFromLegacyBin(bin);
    const rawFlPatch = optionalBooleanField(nested, ['flPatchEnabled', 'fl_patch_enabled']);
    const flPatchEnabled = arch === 32 ? false : (rawFlPatch ?? patchFromLegacyBin(bin));
    const beta = Math.trunc(numberField(nested, ['beta'], 0));
    return {
        steamcmd: textField(nested, ['steamcmd']),
        forceInstallDir: textField(nested, ['forceInstallDir', 'force_install_dir']),
        doNotStarveServerDirectory: textField(nested, [
            'doNotStarveServerDirectory',
            'donot_starve_server_directory',
        ]),
        cluster: textField(nested, ['cluster']),
        backup: textField(nested, ['backup']),
        modDownloadPath: textField(nested, ['modDownloadPath', 'mod_download_path']),
        arch,
        flPatchEnabled,
        bin: legacyBinFromLaunch(arch, flPatchEnabled),
        beta: beta === 1 ? 1 : 0,
        ugcDirectory: textField(nested, ['ugcDirectory', 'ugc_directory']),
        persistentStorageRoot: textField(nested, [
            'persistentStorageRoot',
            'persistent_storage_root',
        ]),
        confDir: textField(nested, ['confDir', 'conf_dir']),
        containerMode: booleanField(nested, ['containerMode', 'container_mode']),
        flPatchSupported: booleanField(nested, ['flPatchSupported', 'fl_patch_supported']),
    };
}
/** Validates the editable fields; returns Chinese messages keyed by field name. */
export function validateDstConfigDraft(draft: DstConfig, options: {
    containerMode?: boolean;
    flPatchSupported?: boolean;
} = {}): Partial<Record<DstConfigWritableKey, string>> {
    const errors: Partial<Record<DstConfigWritableKey, string>> = {};
    const containerMode = options.containerMode === true;
    const locked = new Set<DstConfigWritableKey>(containerMode ? DST_CONFIG_CONTAINER_LOCKED_KEYS : []);
    for (const key of DST_CONFIG_WRITABLE_KEYS) {
        if (key === 'arch' || key === 'flPatchEnabled' || key === 'beta')
            continue;
        const value = draft[key];
        if (typeof value !== 'string')
            continue;
        if (/[\r\n]/.test(value)) {
            errors[key] = trTpl("{0}\u4E0D\u80FD\u5305\u542B\u6362\u884C\u7B26", DST_CONFIG_FIELD_LABELS[key]);
            continue;
        }
        if (DST_CONFIG_REQUIRED_KEYS.includes(key) && !locked.has(key) && value.trim() === '') {
            errors[key] = trTpl("\u8BF7\u586B\u5199{0}", DST_CONFIG_FIELD_LABELS[key]);
            continue;
        }
        if (key === 'cluster' && value.trim() !== '') {
            const cluster = value.trim();
            if (!SAFE_NAME_PATTERN.test(cluster) || cluster.includes('..')) {
                errors.cluster = tr("\u96C6\u7FA4\u540D\u79F0\u4EC5\u5141\u8BB8\u5B57\u6BCD\u3001\u6570\u5B57\u3001\u4E0B\u5212\u7EBF\u3001\u70B9\u548C\u8FDE\u5B57\u7B26\uFF0C\u4E14\u4E0D\u80FD\u5305\u542B .. \u6216\u8DEF\u5F84\u5206\u9694\u7B26");
            }
        }
    }
    if (!DST_CONFIG_ARCH_VALUES.includes(draft.arch) || !Number.isInteger(draft.arch)) {
        errors.arch = tr("\u670D\u52A1\u5668\u67B6\u6784\u5FC5\u987B\u4E3A 32 \u6216 64 \u4F4D");
    }
    if (typeof draft.flPatchEnabled !== 'boolean') {
        errors.flPatchEnabled = tr("FL \u6027\u80FD\u8865\u4E01\u5F00\u5173\u5FC5\u987B\u4E3A\u5E03\u5C14\u503C");
    }
    else if (draft.arch === 32 && draft.flPatchEnabled) {
        errors.flPatchEnabled = tr("32 \u4F4D\u67B6\u6784\u4E0D\u652F\u6301 FL \u6027\u80FD\u8865\u4E01");
    }
    else if (options.flPatchSupported === false && draft.flPatchEnabled) {
        errors.flPatchEnabled = tr("\u5F53\u524D\u73AF\u5883\u4E0D\u652F\u6301 FL \u6027\u80FD\u8865\u4E01\uFF08\u4EC5\u652F\u6301 Linux x86-64\uFF09");
    }
    if (draft.beta !== 0 && draft.beta !== 1) {
        errors.beta = tr("Beta \u6D4B\u8BD5\u5206\u652F\u5FC5\u987B\u4E3A 0 \u6216 1");
    }
    return errors;
}
/** Builds a partial payload containing only writable fields that changed. */
export function buildDstConfigPatch(original: DstConfig, draft: DstConfig): Partial<DstConfig> {
    const patch: Partial<DstConfig> = {};
    for (const key of DST_CONFIG_WRITABLE_KEYS) {
        if (original[key] !== draft[key]) {
            (patch as Record<DstConfigWritableKey, unknown>)[key] = draft[key];
        }
    }
    return patch;
}

import { tr, trTpl } from "../../shared/i18n/tr.ts";
import type { LuaJitRelease } from './schemas.ts';
export type LuajitChannel = 'upstream' | 'compatibility' | 'imported';
export const SUPPORT_REQUIREMENTS = tr("\u9700\u8981 Linux x64\u300164 \u4F4D DST \u4E0E Native Runtime\uFF08\u5E38\u89C4 All-in-One\uFF09\uFF1B\u72EC\u7ACB\u5206\u7247\u5BB9\u5668\u3001Windows\u3001macOS\u3001ARM \u4E0D\u652F\u6301\u3002");
export const UPSTREAM_ACCESS_HINT = tr("\u53EF\u68C0\u67E5\u6216\u5207\u6362\u73AF\u5883\u53D8\u91CF DST_ADMIN_GITHUB_ACCESS=auto|direct|proxy \u540E\u91CD\u8BD5\u3002");
const CHANNEL_LABELS: Record<string, string> = {
    compatibility: tr("\u5185\u7F6E\u517C\u5BB9\u6784\u5EFA"),
    upstream: tr("\u4E0A\u6E38\u539F\u7248"),
};
const CHANNEL_COLORS: Record<string, 'green' | 'blue' | 'default'> = {
    compatibility: 'green',
    upstream: 'blue',
};
const CHANNEL_DESCRIPTIONS: Record<string, string> = {
    compatibility: tr("\u5185\u7F6E\u517C\u5BB9\u6784\u5EFA\u9002\u7528\u4E8E Debian 12 \u7B49\u9ED8\u8BA4\u8FD0\u884C\u5E93\u73AF\u5883\u3002"),
    upstream: tr("\u4E0A\u6E38\u539F\u7248\u9700\u8981\u8F83\u65B0\u7684 GLIBC/GLIBCXX\uFF0C\u53EF\u80FD\u56E0\u8FD0\u884C\u5E93\u4E0D\u517C\u5BB9\u88AB\u62D2\u7EDD\uFF0C\u5C4A\u65F6\u8BF7\u9009\u62E9\u517C\u5BB9\u6784\u5EFA\u3002"),
};
export function channelLabel(channel: string): string {
    return CHANNEL_LABELS[channel] ?? tr("\u5BFC\u5165");
}
export function channelColor(channel: string): 'green' | 'blue' | 'default' {
    return CHANNEL_COLORS[channel] ?? 'default';
}
export function channelDescription(channel: string): string {
    return CHANNEL_DESCRIPTIONS[channel] ?? tr("\u7531\u672C\u5730\u4E0A\u4F20\u6216 URL \u4E0B\u8F7D\u5BFC\u5165\u7684\u5B89\u88C5\u5305\u3002");
}
/** Parses `x.y.z` (optionally prefixed with `v`) into numeric parts. */
export function parseSemver(version: string | null | undefined): [
    number,
    number,
    number
] | null {
    if (typeof version !== 'string')
        return null;
    const trimmed = version.trim().replace(/^v/i, '');
    if (!trimmed)
        return null;
    const parts = trimmed.split('.');
    if (parts.length !== 3)
        return null;
    const out: [
        number,
        number,
        number
    ] = [0, 0, 0];
    for (let i = 0; i < 3; i += 1) {
        const part = parts[i];
        if (!/^\d+$/.test(part))
            return null;
        const value = Number(part);
        if (!Number.isSafeInteger(value))
            return null;
        out[i] = value;
    }
    return out;
}
/** Positive when `a` is newer than `b`, negative when older, 0 when equal/unknown. */
export function compareSemver(a: string | null | undefined, b: string | null | undefined): number {
    const av = parseSemver(a);
    const bv = parseSemver(b);
    if (av && bv) {
        for (let i = 0; i < 3; i += 1) {
            if (av[i] !== bv[i])
                return av[i] > bv[i] ? 1 : -1;
        }
        return 0;
    }
    if (av)
        return 1;
    if (bv)
        return -1;
    return 0;
}
export function isNewerVersion(candidate: string, current: string): boolean {
    return compareSemver(candidate, current) > 0;
}
export function isUpdateAvailable(currentVersion: string, latestVersion: string): boolean {
    if (!currentVersion.trim() || !latestVersion.trim())
        return false;
    return isNewerVersion(latestVersion, currentVersion);
}
export function isReleaseCompatible(release: LuaJitRelease): boolean {
    const os = release.os.trim().toLowerCase();
    const arch = release.arch.trim().toLowerCase();
    const osOk = !os || os === 'linux';
    const archOk = !arch || arch === 'amd64' || arch === 'x86_64';
    return osOk && archOk;
}
/**
 * Selects the recommended release independently of list order:
 * preferred compatibility build (newest semver first), then upstream, then any compatible.
 */
export function selectRecommendedRelease(releases: readonly LuaJitRelease[], recommendedId?: string | null): LuaJitRelease | null {
    if (recommendedId) {
        const marked = releases.find((release) => release.id === recommendedId);
        if (marked)
            return marked;
    }
    const newestByVersion = (items: readonly LuaJitRelease[]): LuaJitRelease | null => {
        let best: LuaJitRelease | null = null;
        for (const item of items) {
            if (!best) {
                best = item;
                continue;
            }
            const cmp = compareSemver(item.version, best.version);
            if (cmp > 0)
                best = item;
        }
        return best;
    };
    const compatible = releases.filter(isReleaseCompatible);
    const versionedCompatibility = compatible.filter((release) => release.channel === 'compatibility' && parseSemver(release.version) !== null);
    const compatBest = newestByVersion(versionedCompatibility);
    if (compatBest)
        return compatBest;
    const upstream = compatible.filter((release) => release.channel === 'upstream');
    const upstreamBest = newestByVersion(upstream);
    if (upstreamBest)
        return upstreamBest;
    const anyCompatibility = compatible.find((release) => release.channel === 'compatibility');
    if (anyCompatibility)
        return anyCompatibility;
    return compatible[0] ?? null;
}
export type ReleaseCacheState = 'cached' | 'bundled' | 'download';
export function releaseCacheState(release: LuaJitRelease): ReleaseCacheState {
    if (release.cached === true)
        return 'cached';
    if (release.bundled === true)
        return 'bundled';
    if (release.channel === 'compatibility')
        return 'bundled';
    if (release.sourceUrl && release.sourceUrl.trim() !== '')
        return 'download';
    return 'cached';
}
export function releaseCacheLabel(state: ReleaseCacheState): string {
    switch (state) {
        case 'bundled':
            return tr("\u5185\u7F6E\u53EF\u5C55\u5F00");
        case 'download':
            return tr("\u9700\u4E0B\u8F7D");
        default:
            return tr("\u5DF2\u7F13\u5B58");
    }
}
export function releaseCacheColor(state: ReleaseCacheState): 'green' | 'gold' | 'default' {
    switch (state) {
        case 'bundled':
            return 'green';
        case 'download':
            return 'gold';
        default:
            return 'default';
    }
}
export function shaShort(sha: string, head = 12, tail = 6): string {
    const value = typeof sha === 'string' ? sha.trim() : '';
    if (!value)
        return '';
    if (value.length <= head + tail + 1)
        return value;
    return `${value.slice(0, head)}…${value.slice(-tail)}`;
}
const STAGE_LABELS: Record<string, string> = {
    prepare: tr("\u51C6\u5907"),
    download: tr("\u4E0B\u8F7D"),
    verify: tr("\u6821\u9A8C SHA / \u5F52\u6863 / ELF"),
    dependencies: tr("\u8FD0\u884C\u5E93\u68C0\u67E5"),
    dependency: tr("\u8FD0\u884C\u5E93\u68C0\u67E5"),
    install: tr("\u5907\u4EFD\u4E8B\u52A1\u4E0E\u5B89\u88C5"),
    backup: tr("\u5907\u4EFD\u4E8B\u52A1"),
    inspect: tr("\u5B89\u88C5\u540E\u72B6\u6001\u786E\u8BA4"),
    rollback: tr("\u56DE\u6EDA"),
    uninstall: tr("\u5378\u8F7D"),
    done: tr("\u5B8C\u6210"),
};
export function jobStageLabel(stage: string | null | undefined): string {
    if (!stage)
        return tr("\u5904\u7406\u4E2D");
    const normalized = stage.trim().toLowerCase();
    return STAGE_LABELS[normalized] ?? stage;
}
const JOB_KIND_LABELS: Record<string, string> = {
    'luajit.download': tr("\u4E0B\u8F7D\u5E76\u7F13\u5B58\u5B89\u88C5\u5305"),
    'luajit.install': tr("\u5B89\u88C5 LuaJIT2"),
    'luajit.uninstall': tr("\u5378\u8F7D LuaJIT2"),
    'luajit.rollback': tr("\u56DE\u6EDA LuaJIT2"),
};
export function luajitJobKindLabel(kind: string | null | undefined): string {
    if (!kind)
        return tr("LuaJIT \u4EFB\u52A1");
    return JOB_KIND_LABELS[kind] ?? kind;
}
const ERROR_MESSAGES: Record<string, string> = {
    ERR_LUAJIT_UNSUPPORTED: trTpl("\u5F53\u524D\u73AF\u5883\u4E0D\u652F\u6301 LuaJIT2\u3002{0}", SUPPORT_REQUIREMENTS),
    ERR_GAME_RUNNING: tr("\u6709\u4E16\u754C\u6B63\u5728\u8FD0\u884C\uFF0C\u8BF7\u5148\u505C\u6B62\u6240\u6709\u4E16\u754C\u540E\u518D\u6267\u884C LuaJIT \u64CD\u4F5C\u3002"),
    ERR_LEASE_BUSY: tr("\u5DF2\u6709\u5B89\u88C5/\u4E0B\u8F7D\u4EFB\u52A1\u8FDB\u884C\u4E2D\uFF0C\u8BF7\u524D\u5F80\u4EFB\u52A1\u62BD\u5C49\u6216\u4EFB\u52A1\u4E2D\u5FC3\u67E5\u770B\u8FDB\u5EA6\u3002"),
    ERR_INVALID_PACKAGE: tr("LuaJIT \u5B89\u88C5\u5305\u6821\u9A8C\u5931\u8D25\u3002"),
    LUAJIT_INSTALL_FAILED: tr("LuaJIT2 \u5B89\u88C5\u5931\u8D25\u3002"),
    LUAJIT_DOWNLOAD_FAILED: tr("LuaJIT2 \u4E0B\u8F7D\u5931\u8D25\u3002"),
    ERR_NOT_FOUND: tr("\u8BF7\u6C42\u7684 LuaJIT \u8D44\u6E90\u4E0D\u5B58\u5728\u3002"),
    ERR_INVALID_REQUEST: tr("\u8BF7\u6C42\u53C2\u6570\u65E0\u6548\u3002"),
    ERR_TIMEOUT: tr("\u8BF7\u6C42\u8D85\u65F6\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002"),
};
export function errorCodeMessage(code: string | null | undefined): string | null {
    if (!code)
        return null;
    return ERROR_MESSAGES[code] ?? null;
}
/** Whether the release can be installed without a prior download step. */
export function canInstallDirectly(release: LuaJitRelease): boolean {
    const state = releaseCacheState(release);
    return state === 'cached' || state === 'bundled';
}
/** Whether a release needs a URL download step before install. */
export function needsDownloadFirst(release: LuaJitRelease): boolean {
    return releaseCacheState(release) === 'download' && Boolean(release.sourceUrl);
}
export const RUNTIME_MODES = ['game', 'luajit', 'arena-gc'] as const;
export type RuntimeMode = (typeof RUNTIME_MODES)[number];
export function isRuntimeMode(value: string | null | undefined): value is RuntimeMode {
    return value === 'game' || value === 'luajit' || value === 'arena-gc';
}
export function normalizeRuntimeMode(value: string | null | undefined): RuntimeMode {
    return isRuntimeMode(value) ? value : 'game';
}
export function runtimeModeLabel(mode: string | null | undefined): string {
    switch (mode) {
        case 'game':
            return tr("\u539F\u7248 Game Lua");
        case 'luajit':
            return 'LuaJIT';
        case 'arena-gc':
            return tr("\u5B9E\u9A8C\u6027\u5206\u4EE3 GC (arena-gc)");
        default:
            return mode ? mode : tr("\u672A\u77E5");
    }
}
export function runtimeModeColor(mode: string | null | undefined): 'default' | 'blue' | 'purple' {
    switch (mode) {
        case 'luajit':
            return 'blue';
        case 'arena-gc':
            return 'purple';
        default:
            return 'default';
    }
}

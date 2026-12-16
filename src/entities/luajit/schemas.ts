import { tr } from "../../shared/i18n/tr.ts";
import { z } from 'zod';
const finiteNumber = (fallback = 0) => z.preprocess((value) => {
    if (typeof value === 'string' && value.trim() !== '') {
        const parsed = Number(value);
        return Number.isFinite(parsed) ? parsed : value;
    }
    return value;
}, z.number().finite().catch(fallback));
const stringValue = (fallback = '') => z.string().catch(fallback);
const nullableString = () => z.string().nullish().catch(null);
const booleanValue = (fallback = false) => z.boolean().catch(fallback);
function tolerantArray<T extends z.ZodTypeAny>(schema: T) {
    return z
        .array(z.unknown())
        .catch([])
        .transform((items) => {
        const out: z.infer<T>[] = [];
        for (const item of items) {
            const parsed = schema.safeParse(item);
            if (parsed.success)
                out.push(parsed.data);
        }
        return out;
    });
}
function looseObject<T extends z.ZodRawShape>(shape: T) {
    return z.preprocess((value) => (value && typeof value === 'object' && !Array.isArray(value) ? value : {}), z.object(shape).loose());
}
const stringArray = () => z
    .array(z.unknown())
    .nullish()
    .catch([])
    .transform((items) => {
    if (!Array.isArray(items))
        return [];
    return items.filter((item): item is string => typeof item === 'string');
});
/** A LuaJIT2 release package (ID is the SHA-256 digest of the ZIP). */
export const luajitReleaseSchema = looseObject({
    id: stringValue(''),
    version: stringValue(''),
    revision: stringValue(''),
    os: stringValue(''),
    arch: stringValue(''),
    sha256: stringValue(''),
    size: finiteNumber(0),
    channel: stringValue(''),
    sourceUrl: stringValue(''),
    cached: z.boolean().optional().catch(undefined),
    bundled: z.boolean().optional().catch(undefined),
});
export type LuaJitRelease = z.infer<typeof luajitReleaseSchema>;
/** A local target/installation entry returned by the catalog. */
export const luajitInstallationSchema = looseObject({
    id: stringValue('default'),
    name: stringValue(tr("\u9ED8\u8BA4\u5B89\u88C5")),
    supported: booleanValue(false),
    reason: stringValue(''),
    layoutRoot: stringValue(''),
    canInstall: booleanValue(false),
});
export type LuaJitInstallation = z.infer<typeof luajitInstallationSchema>;
export const luajitCatalogSchema = looseObject({
    installations: tolerantArray(luajitInstallationSchema),
    releases: tolerantArray(luajitReleaseSchema),
    recommendedId: stringValue(''),
    cached: booleanValue(false),
    upstreamCheckedAt: nullableString(),
    warning: stringValue(''),
});
export type LuaJitCatalog = z.infer<typeof luajitCatalogSchema>;
export const luajitStatusSchema = looseObject({
    supported: booleanValue(false),
    reason: stringValue(''),
    installed: booleanValue(false),
    installedReleaseId: stringValue(''),
    version: stringValue(''),
    revision: stringValue(''),
    channel: stringValue(''),
    canEnable: booleanValue(false),
    packageVersion: stringValue(''),
    needsRepair: booleanValue(false),
    issues: stringArray(),
    latestVersion: stringValue(''),
    latestReleaseId: stringValue(''),
    updateAvailable: booleanValue(false),
    gameRunning: booleanValue(false),
    lastCheckedAt: stringValue(''),
    warning: stringValue(''),
});
export type LuaJitStatus = z.infer<typeof luajitStatusSchema>;
/** Response of GET /api/v2/luajit/releases. */
export const luajitReleasesSchema = looseObject({
    releases: tolerantArray(luajitReleaseSchema),
    recommendedId: stringValue(''),
    cached: booleanValue(false),
    warning: stringValue(''),
});
export type LuaJitReleases = z.infer<typeof luajitReleasesSchema>;
export const luajitModeResultSchema = looseObject({
    worldUuid: stringValue(''),
    mode: stringValue('game'),
    actualMode: nullableString(),
    lastRuntimeMode: stringValue(''),
    restartRequired: booleanValue(false),
});
export type LuaJitModeResult = z.infer<typeof luajitModeResultSchema>;
/** 202 job acceptance envelope shared by action endpoints. */
export const luajitJobAcceptedSchema = looseObject({
    jobId: finiteNumber(0),
    job: z.unknown().optional(),
});
export type LuaJitJobAccepted = z.infer<typeof luajitJobAcceptedSchema>;

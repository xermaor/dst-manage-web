import { z } from 'zod';

const finiteNumber = (fallback = 0) =>
    z.preprocess((value) => {
        if (typeof value === 'string' && value.trim() !== '') {
            const parsed = Number(value);
            return Number.isFinite(parsed) ? parsed : value;
        }
        return value;
    }, z.number().finite().catch(fallback));

const optionalFiniteNumber = () =>
    z.preprocess((value) => {
        if (value === undefined || value === null || value === '') return undefined;
        if (typeof value === 'string') {
            const parsed = Number(value);
            return Number.isFinite(parsed) ? parsed : undefined;
        }
        return value;
    }, z.number().finite().optional()).catch(undefined);

const nullableNumber = () =>
    z.preprocess((value) => {
        if (typeof value === 'string' && value.trim() !== '') {
            const parsed = Number(value);
            return Number.isFinite(parsed) ? parsed : value;
        }
        return value;
    }, z.number().finite().nullable().catch(null));

const stringValue = (fallback = '') => z.string().catch(fallback);
const booleanValue = (fallback = false) => z.boolean().catch(fallback);
const optionalText = () => z.string().nullish().catch(undefined);

function tolerantArray<T extends z.ZodTypeAny>(schema: T) {
    return z
        .array(z.unknown())
        .transform((items) => {
            const out: z.infer<T>[] = [];
            for (const item of items) {
                const parsed = schema.safeParse(item);
                if (parsed.success) out.push(parsed.data);
            }
            return out;
        });
}

const defaultVital = { current: null, max: null, percent: null };
const defaultEquipment = { hand: '', head: '', body: '' };
const defaultPosition = { x: 0, z: 0 };
const defaultInventorySummary = { items: 0, backpackItems: 0 };

export const monitorVitalSchema = z
    .object({
        current: nullableNumber(),
        max: nullableNumber(),
        percent: nullableNumber(),
    })
    .loose()
    .catch(defaultVital);

export const monitorPlayerSnapshotSchema = z
    .object({
        kuId: stringValue(''),
        steamId: stringValue(''),
        name: stringValue(''),
        prefab: stringValue(''),
        worldUuid: stringValue(''),
        day: finiteNumber(0),
        health: monitorVitalSchema,
        hunger: monitorVitalSchema,
        sanity: monitorVitalSchema,
        temperature: nullableNumber(),
        moisture: nullableNumber(),
        isGhost: booleanValue(false),
        isInvincible: booleanValue(false),
        gameplayState: stringValue('unknown'),
        position: z
            .object({ x: finiteNumber(0), z: finiteNumber(0) })
            .loose()
            .catch(defaultPosition),
        equipment: z
            .object({
                hand: stringValue(''),
                head: stringValue(''),
                body: stringValue(''),
            })
            .loose()
            .catch(defaultEquipment),
        inventorySummary: z
            .object({ items: finiteNumber(0), backpackItems: finiteNumber(0) })
            .loose()
            .catch(defaultInventorySummary),
        roles: z
            .array(z.unknown())
            .catch([])
            .transform((items) => items.filter((item): item is string => typeof item === 'string')),
        sessionStartedAt: optionalText(),
    })
    .loose()
    .catch({
        kuId: '',
        steamId: '',
        name: '',
        prefab: '',
        worldUuid: '',
        day: 0,
        health: defaultVital,
        hunger: defaultVital,
        sanity: defaultVital,
        temperature: null,
        moisture: null,
        isGhost: false,
        isInvincible: false,
        gameplayState: 'unknown',
        position: defaultPosition,
        equipment: defaultEquipment,
        inventorySummary: defaultInventorySummary,
        roles: [],
        sessionStartedAt: undefined,
    });

export const worldHistoryPointSchema = z
    .object({
        ts: optionalText(),
        cpuPercent: finiteNumber(0),
        rssBytes: finiteNumber(0),
        playersOnline: finiteNumber(0),
    })
    .loose();

export const worldStateSchema = z
    .object({
        uuid: stringValue(''),
        name: stringValue(''),
        isMaster: booleanValue(false),
        running: booleanValue(false),
        pid: finiteNumber(0),
        cpuPercent: finiteNumber(0),
        rssBytes: finiteNumber(0),
        vszBytes: finiteNumber(0),
        uptimeSec: finiteNumber(0),
        playersOnline: finiteNumber(0),
        day: finiteNumber(0),
        dayProgress: finiteNumber(0),
        season: stringValue(''),
        elapsedDaysInSeason: finiteNumber(0),
        remainingDaysInSeason: finiteNumber(0),
        seasonProgress: finiteNumber(0),
        phase: stringValue(''),
        phaseProgress: finiteNumber(0),
        isCave: booleanValue(false),
        moonPhase: stringValue(''),
        isWaxingMoon: booleanValue(false),
        isFullMoon: booleanValue(false),
        isNewMoon: booleanValue(false),
        temperature: finiteNumber(0),
        moisture: finiteNumber(0),
        wetness: finiteNumber(0),
        precipitation: stringValue(''),
        isRaining: booleanValue(false),
        isSnowing: booleanValue(false),
        isLunarHailing: booleanValue(false),
        isAcidRaining: booleanValue(false),
        snowLevel: finiteNumber(0),
        isSnowCovered: booleanValue(false),
        isAlterAwake: booleanValue(false),
        nightmarePhase: stringValue(''),
        worldInfoTs: optionalText(),
        error: stringValue(''),
        ts: optionalText(),
    })
    .loose();

export const eventDTOSchema = z
    .object({
        type: stringValue(''),
        time: stringValue(''),
        worldUuid: stringValue(''),
        name: stringValue(''),
        kuId: stringValue(''),
        role: stringValue(''),
        detail: stringValue(''),
    })
    .loose();

export const alertTargetSchema = z
    .object({
        kuId: stringValue('').optional(),
        worldUuid: stringValue('').optional(),
    })
    .loose()
    .catch({});

export const alertSchema = z
    .object({
        id: stringValue(''),
        rule: stringValue(''),
        severity: stringValue('info'),
        target: alertTargetSchema,
        message: stringValue(''),
        ts: stringValue(''),
        read: booleanValue(false),
    })
    .loose();

export const playersSnapshotSchema = z
    .object({
        worldUuid: stringValue(''),
        ts: optionalText(),
        players: z.preprocess(
            (value) => (value === null ? [] : value),
            z.array(monitorPlayerSnapshotSchema),
        ),
    })
    .loose();

export const playerUpdateSchema = z
    .object({
        worldUuid: stringValue(''),
        ts: optionalText(),
        player: monitorPlayerSnapshotSchema,
    })
    .loose();

export const systemMetricsSchema = z
    .object({
        cpuPercent: optionalFiniteNumber(),
        memPercent: optionalFiniteNumber(),
        memUsed: optionalFiniteNumber(),
        memTotal: optionalFiniteNumber(),
        goRoutines: optionalFiniteNumber(),
        uptimeSec: optionalFiniteNumber(),
        checkedAt: optionalText(),
    })
    .loose();

export const luajitStatusSummarySchema = z
    .object({
        supported: z.boolean().optional().catch(undefined),
        installed: z.boolean().optional().catch(undefined),
        version: optionalText(),
        revision: optionalText(),
        channel: optionalText(),
        packageVersion: optionalText(),
        needsRepair: z.boolean().optional().catch(undefined),
        warning: optionalText(),
        reason: optionalText(),
    })
    .loose();

export const sseEnvelopeSchema = z
    .object({
        epoch: z.string().optional(),
        seq: z.number().optional(),
        ts: z.string().optional(),
        payload: z.unknown(),
    })
    .loose();

const playersItemSchema = z.union([playersSnapshotSchema, monitorPlayerSnapshotSchema]);

const historyRecordSchema = z
    .record(z.string(), z.array(worldHistoryPointSchema))
    .optional()
    .catch(undefined);

export const monitorSnapshotSchema = z
    .object({
        epoch: z.string(),
        seq: z.number(),
        ts: z.string().optional(),
        clusterName: z.string().optional(),
        worlds: tolerantArray(worldStateSchema).optional().default([]),
        players: tolerantArray(playersItemSchema).optional().default([]),
        events: tolerantArray(eventDTOSchema).optional().default([]),
        alerts: tolerantArray(alertSchema).optional().default([]),
        jobs: z.array(z.unknown()).optional().default([]),
        luajit: z.unknown().optional(),
        system: systemMetricsSchema.optional(),
        worldsHistory: historyRecordSchema,
        // Accept a legacy singular alias defensively.
        worldHistory: historyRecordSchema,
    })
    .loose();

export type SseEnvelope = z.infer<typeof sseEnvelopeSchema>;
export type SSEEnvelope = SseEnvelope;
export type MonitorVital = z.infer<typeof monitorVitalSchema>;
export type MonitorPlayerSnapshot = z.infer<typeof monitorPlayerSnapshotSchema>;
export type WorldHistoryPoint = z.infer<typeof worldHistoryPointSchema>;
export type WorldState = z.infer<typeof worldStateSchema>;
export type EventDTO = z.infer<typeof eventDTOSchema>;
export type AlertTarget = z.infer<typeof alertTargetSchema>;
export type Alert = z.infer<typeof alertSchema>;
export type PlayersSnapshot = z.infer<typeof playersSnapshotSchema>;
export type PlayerUpdate = z.infer<typeof playerUpdateSchema>;
export type SystemMetrics = z.infer<typeof systemMetricsSchema>;
export type MonitorLuaJitSummary = z.infer<typeof luajitStatusSummarySchema>;
export type MonitorLuaJitStatus = MonitorLuaJitSummary;
export type MonitorSnapshot = z.infer<typeof monitorSnapshotSchema>;
export type Snapshot = MonitorSnapshot;

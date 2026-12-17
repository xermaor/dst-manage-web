import { z } from 'zod';
import { isRecord } from '../../shared/lib/guards.ts';

const finiteNumber = (fallback = 0) =>
    z.preprocess((value) => {
        if (typeof value === 'string' && value.trim() !== '') {
            const parsed = Number(value);
            return Number.isFinite(parsed) ? parsed : value;
        }
        return value;
    }, z.number().finite().catch(fallback));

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
const nullableString = () => z.union([z.string(), z.null()]).catch(null);

const textValue = z.preprocess(
    (value) => {
        if (typeof value === 'string') return value;
        if (value === null || value === undefined) return '';
        try {
            return JSON.stringify(value);
        } catch {
            return '';
        }
    },
    z.string().catch(''),
);

function tolerantArray<T extends z.ZodTypeAny>(schema: T) {
    return z
        .array(z.unknown())
        .catch([])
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

/** Current/max/percent triples for a player vitals bar. */
export const vitalSchema = z
    .object({
        current: nullableNumber(),
        max: nullableNumber(),
        percent: nullableNumber(),
    })
    .loose()
    .catch(defaultVital);

export const fieldStateSchema = z
    .object({
        availability: stringValue('unknown'),
        reason: stringValue(''),
    })
    .loose()
    .catch({ availability: 'unknown', reason: '' });

export const equipmentSchema = z
    .object({
        hand: stringValue(''),
        head: stringValue(''),
        body: stringValue(''),
    })
    .loose()
    .catch(defaultEquipment);

export const positionSchema = z
    .object({
        x: finiteNumber(0),
        z: finiteNumber(0),
    })
    .loose()
    .catch(defaultPosition);

export const inventorySummarySchema = z
    .object({
        items: finiteNumber(0),
        backpackItems: finiteNumber(0),
    })
    .loose()
    .catch(defaultInventorySummary);

/** Live snapshot of an in-world player gathered by the Lua snapshot script. */
export const playerSnapshotSchema = z
    .object({
        kuId: stringValue(''),
        steamId: stringValue(''),
        name: stringValue(''),
        prefab: stringValue(''),
        worldUuid: stringValue(''),
        day: finiteNumber(0),
        health: vitalSchema,
        hunger: vitalSchema,
        sanity: vitalSchema,
        temperature: nullableNumber(),
        moisture: nullableNumber(),
        isGhost: booleanValue(false),
        isInvincible: booleanValue(false),
        gameplayState: stringValue('unknown'),
        fields: z.record(z.string(), fieldStateSchema).catch({}),
        position: positionSchema,
        equipment: equipmentSchema,
        inventorySummary: inventorySummarySchema,
        roles: tolerantArray(z.string()),
        sessionStartedAt: nullableString(),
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
        fields: {},
        position: defaultPosition,
        equipment: defaultEquipment,
        inventorySummary: defaultInventorySummary,
        roles: [],
        sessionStartedAt: null,
    });

/** Aggregated known-player record across DB sources and access lists. */
export const identitySchema = z
    .object({
        kuId: stringValue(''),
        steamId: stringValue(''),
        name: stringValue(''),
        prefab: stringValue(''),
        lastOnlineAt: nullableString(),
        lastWorld: stringValue(''),
        ip: stringValue(''),
        roles: tolerantArray(z.string()),
        online: booleanValue(false),
        worldUuid: stringValue(''),
    })
    .loose()
    .catch({
        kuId: '',
        steamId: '',
        name: '',
        prefab: '',
        lastOnlineAt: null,
        lastWorld: '',
        ip: '',
        roles: [],
        online: false,
        worldUuid: '',
    });

/** Unified timeline event for a player. */
export const eventSchema = z
    .object({
        type: stringValue(''),
        time: stringValue(''),
        worldUuid: stringValue(''),
        name: stringValue(''),
        kuId: stringValue(''),
        role: stringValue(''),
        detail: stringValue(''),
        source: stringValue(''),
    })
    .loose()
    .catch({
        type: '',
        time: '',
        worldUuid: '',
        name: '',
        kuId: '',
        role: '',
        detail: '',
        source: '',
    });

export const playerDetailSchema = z
    .object({
        online: booleanValue(false),
        snapshot: z.union([playerSnapshotSchema, z.null()]).optional().catch(null),
        identity: identitySchema,
        recentEvents: tolerantArray(eventSchema),
    })
    .loose()
    .catch({
        online: false,
        snapshot: null,
        identity: {
            kuId: '',
            steamId: '',
            name: '',
            prefab: '',
            lastOnlineAt: null,
            lastWorld: '',
            ip: '',
            roles: [],
            online: false,
            worldUuid: '',
        },
        recentEvents: [],
    });

export const worldErrorSchema = z
    .object({
        worldUuid: stringValue(''),
        errorCode: stringValue(''),
        message: stringValue(''),
    })
    .loose()
    .catch({ worldUuid: '', errorCode: '', message: '' });

export const worldSnapshotSchema = z
    .object({
        worldUuid: stringValue(''),
        requestedAt: stringValue(''),
        players: tolerantArray(playerSnapshotSchema),
    })
    .loose()
    .catch({ worldUuid: '', requestedAt: '', players: [] });

export const onlineResultSchema = z
    .object({
        worlds: tolerantArray(worldSnapshotSchema),
        errors: tolerantArray(worldErrorSchema),
        requestedAt: stringValue(''),
    })
    .loose()
    .catch({ worlds: [], errors: [], requestedAt: '' });

/** One action parameter description from the server-owned catalog. */
export const paramMetaSchema = z
    .object({
        name: stringValue(''),
        type: stringValue(''),
        min: z.number().nullish().catch(null),
        max: z.number().nullish().catch(null),
        enum: tolerantArray(z.string()),
        pattern: stringValue(''),
        required: booleanValue(false),
        default: z.unknown().optional(),
        description: stringValue(''),
    })
    .loose();

export const actionMetaSchema = z
    .object({
        id: stringValue(''),
        group: stringValue(''),
        labelKey: stringValue(''),
        descriptionKey: stringValue(''),
        params: tolerantArray(paramMetaSchema),
        risk: stringValue('low'),
        requiresConfirm: booleanValue(false),
        requiresConfirmText: booleanValue(false),
        requiresReason: booleanValue(false),
        onlineOnly: booleanValue(false),
        batchable: booleanValue(false),
        idempotent: booleanValue(false),
        confirmText: stringValue(''),
        verify: stringValue(''),
        enabled: booleanValue(true),
        verificationNote: stringValue(''),
    })
    .loose()
    .catch({
        id: '',
        group: '',
        labelKey: '',
        descriptionKey: '',
        params: [],
        risk: 'low',
        requiresConfirm: false,
        requiresConfirmText: false,
        requiresReason: false,
        onlineOnly: false,
        batchable: false,
        idempotent: false,
        confirmText: '',
        verify: '',
        enabled: false,
        verificationNote: '',
    });

export const actionListSchema = z
    .object({
        items: tolerantArray(actionMetaSchema),
    })
    .loose();

export const operationRequestSchema = z
    .object({
        worldUuid: stringValue(''),
        playerIds: tolerantArray(z.string()),
        action: stringValue(''),
        params: z.record(z.string(), z.unknown()).catch({}),
        reason: stringValue(''),
        confirm: booleanValue(true),
        confirmText: stringValue(''),
    })
    .loose();

export const operationResultSchema = z
    .object({
        kuId: stringValue(''),
        status: stringValue(''),
        ok: booleanValue(false),
        message: stringValue(''),
        errorCode: stringValue(''),
        before: z.unknown().optional(),
        after: z.unknown().optional(),
        listStatus: stringValue(''),
        kickStatus: stringValue(''),
    })
    .loose()
    .catch({
        kuId: '',
        status: 'failed',
        ok: false,
        message: '',
        errorCode: '',
        before: null,
        after: null,
        listStatus: '',
        kickStatus: '',
    });

export const operationResponseSchema = z
    .object({
        results: tolerantArray(operationResultSchema),
        jobId: z
            .number()
            .nullish()
            .transform((value) => value ?? null)
            .catch(null),
    })
    .loose()
    .catch({ results: [], jobId: null });

export const operationHistoryItemSchema = z.preprocess(
    (raw) => {
        if (!isRecord(raw)) return {};
        return {
            ...raw,
            id: raw.id ?? raw.ID ?? 0,
            createdAt: raw.createdAt ?? raw.CreatedAt ?? '',
            updatedAt: raw.updatedAt ?? raw.UpdatedAt ?? '',
            completedAt: raw.completedAt ?? raw.CompletedAt ?? null,
        };
    },
    z
        .object({
            id: finiteNumber(0),
            createdAt: stringValue(''),
            updatedAt: stringValue(''),
            completedAt: nullableString(),
            operator: stringValue(''),
            clusterName: stringValue(''),
            worldUuid: stringValue(''),
            kuId: stringValue(''),
            steamId: stringValue(''),
            name: stringValue(''),
            action: stringValue(''),
            params: textValue,
            reason: stringValue(''),
            confirm: booleanValue(false),
            requestId: stringValue(''),
            jobId: finiteNumber(0),
            status: stringValue(''),
            errorCode: stringValue(''),
            message: stringValue(''),
            before: textValue,
            after: textValue,
            listStatus: stringValue(''),
            kickStatus: stringValue(''),
            durationMs: finiteNumber(0),
        })
        .loose(),
);

export const inventoryItemSchema = z
    .object({
        nodeId: stringValue(''),
        slot: stringValue(''),
        prefab: stringValue(''),
        name: stringValue(''),
        nameSource: stringValue(''),
        count: nullableNumber(),
        recordSource: stringValue(''),
        metrics: z.record(z.string(), z.unknown()).catch({}),
        contents: z.array(z.unknown()).catch([]),
        containerKind: stringValue(''),
        slotCount: nullableNumber(),
        warnings: tolerantArray(z.string()),
    })
    .loose();

export const inventoryCandidateSchema = z
    .object({
        sourceId: stringValue(''),
        worldId: stringValue(''),
        worldName: stringValue(''),
        sessionId: stringValue(''),
        fileModifiedAt: nullableString(),
    })
    .loose();

export const inventorySnapshotSchema = z
    .object({
        kuId: stringValue(''),
        worldUuid: stringValue(''),
        sourceId: stringValue(''),
        capturedAt: stringValue(''),
        savedAt: nullableString(),
        fileModifiedAt: nullableString(),
        timeSource: stringValue(''),
        levelName: stringValue(''),
        sessionId: stringValue(''),
        fileName: stringValue(''),
        character: stringValue(''),
        status: stringValue('complete'),
        coverage: stringValue(''),
        empty: booleanValue(false),
        slotCount: nullableNumber(),
        equipment: tolerantArray(inventoryItemSchema),
        inventory: tolerantArray(inventoryItemSchema),
        activeItem: z.union([inventoryItemSchema, z.null()]).optional().catch(null),
        warnings: tolerantArray(z.string()),
        limitsReached: tolerantArray(z.string()),
        candidates: tolerantArray(inventoryCandidateSchema),
        partial: booleanValue(false),
        source: stringValue(''),
    })
    .loose()
    .catch({
        kuId: '',
        worldUuid: '',
        sourceId: '',
        capturedAt: '',
        savedAt: null,
        fileModifiedAt: null,
        timeSource: '',
        levelName: '',
        sessionId: '',
        fileName: '',
        character: '',
        status: 'complete',
        coverage: '',
        empty: false,
        slotCount: null,
        equipment: [],
        inventory: [],
        activeItem: null,
        warnings: [],
        limitsReached: [],
        candidates: [],
        partial: false,
        source: '',
    });

const paginationFields = {
    total: finiteNumber(0),
    page: finiteNumber(1),
    pageSize: finiteNumber(20),
    totalPages: finiteNumber(0),
};

export const playerListSchema = z
    .object({
        items: tolerantArray(identitySchema),
        ...paginationFields,
    })
    .loose()
    .catch({ items: [], total: 0, page: 1, pageSize: 20, totalPages: 0 });

export const historyListSchema = z
    .object({
        items: tolerantArray(eventSchema),
        ...paginationFields,
    })
    .loose()
    .catch({ items: [], total: 0, page: 1, pageSize: 20, totalPages: 0 });

export const operationListSchema = z
    .object({
        items: tolerantArray(operationHistoryItemSchema),
        ...paginationFields,
    })
    .loose()
    .catch({ items: [], total: 0, page: 1, pageSize: 20, totalPages: 0 });

export type Vital = z.infer<typeof vitalSchema>;
export type FieldState = z.infer<typeof fieldStateSchema>;
export type InventoryCandidate = z.infer<typeof inventoryCandidateSchema>;
export type Equipment = z.infer<typeof equipmentSchema>;
export type Position = z.infer<typeof positionSchema>;
export type InventorySummary = z.infer<typeof inventorySummarySchema>;
export type PlayerSnapshot = z.infer<typeof playerSnapshotSchema>;
export type Identity = z.infer<typeof identitySchema>;
export type Event = z.infer<typeof eventSchema>;
export type PlayerDetail = z.infer<typeof playerDetailSchema>;
export type WorldError = z.infer<typeof worldErrorSchema>;
export type WorldSnapshot = z.infer<typeof worldSnapshotSchema>;
export type OnlineResult = z.infer<typeof onlineResultSchema>;
export type ParamMeta = z.infer<typeof paramMetaSchema>;
export type ActionMeta = z.infer<typeof actionMetaSchema>;
export type OperationRequest = z.infer<typeof operationRequestSchema>;
export type OperationResult = z.infer<typeof operationResultSchema>;
export type OperationResponse = z.infer<typeof operationResponseSchema>;
export type OperationHistoryItem = z.infer<typeof operationHistoryItemSchema>;
export type InventoryItem = z.infer<typeof inventoryItemSchema>;
export type InventorySnapshot = z.infer<typeof inventorySnapshotSchema>;
export type PlayerList = z.infer<typeof playerListSchema>;
export type HistoryList = z.infer<typeof historyListSchema>;
export type OperationList = z.infer<typeof operationListSchema>;

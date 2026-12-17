import { tr, trTpl } from "../../shared/i18n/tr.ts";
import { isRecord } from '../../shared/lib/guards.ts';
import { actionMetaSchema, operationHistoryItemSchema, playerSnapshotSchema, worldErrorSchema, worldSnapshotSchema, type ActionMeta, type OnlineResult, type OperationHistoryItem, type OperationResult, type ParamMeta, type PlayerSnapshot, type WorldError, type WorldSnapshot, } from './schemas.ts';
/* ------------------------------------------------------------------ */
/* Shared constants                                                    */
/* ------------------------------------------------------------------ */
export const MAX_REASON_LENGTH = 200;
export const MAX_BATCH_TARGETS = 100;
export const MAX_GIVE_ITEMS = 10;
const PREFAB_PATTERN = /^[a-z0-9_]{1,64}$/;
const KU_ID_PATTERN = /^KU_[A-Za-z0-9_]+$/;
export const ACTION_LABELS: Record<string, string> = {
    set_health: tr("\u8BBE\u7F6E\u751F\u547D\u503C"),
    set_hunger: tr("\u8BBE\u7F6E\u9965\u997F\u503C"),
    set_sanity: tr("\u8BBE\u7F6E\u7406\u667A\u503C"),
    set_temperature: tr("\u8BBE\u7F6E\u4F53\u6E29"),
    restore_vitals: tr("\u6062\u590D\u751F\u547D\u4F53\u5F81"),
    set_godmode: tr("\u8BBE\u7F6E\u65E0\u654C"),
    kill: tr("\u6740\u6B7B\u73A9\u5BB6"),
    respawn: tr("\u590D\u6D3B\u73A9\u5BB6"),
    despawn: tr("\u79FB\u9664\u73A9\u5BB6\u5B9E\u4F53"),
    kick: tr("\u8E22\u51FA\u73A9\u5BB6"),
    teleport_to_player: tr("\u4F20\u9001\u5230\u73A9\u5BB6"),
    goto_poi: tr("\u4F20\u9001\u5230\u9884\u8BBE\u5730\u70B9"),
    give_item: tr("\u7ED9\u4E88\u7269\u54C1"),
    give_items: tr("\u6279\u91CF\u7ED9\u4E88\u7269\u54C1"),
    drop_all: tr("\u4E22\u5F03\u5168\u90E8\u7269\u54C1"),
    grant_skill_xp: tr("\u6388\u4E88\u6280\u80FD\u7ECF\u9A8C"),
    reset_skill_tree: tr("\u91CD\u7F6E\u6280\u80FD\u6811"),
    repair_skill_sync: tr("\u91CD\u65B0\u540C\u6B65\u6280\u80FD\u6570\u636E"),
    set_wanda_age: tr("\u8C03\u6574\u65FA\u8FBE\u5E74\u9F84"),
    restore_woodie_human: tr("\u4F0D\u8FEA\u6062\u590D\u4EBA\u5F62"),
    set_wurt_form: tr("\u5207\u6362\u6C83\u7279\u5F62\u6001"),
    set_player_hunger_rate: tr("\u8C03\u6574\u9965\u997F\u6D88\u8017\u500D\u7387"),
    give_character_supplies: tr("\u53D1\u653E\u89D2\u8272\u7528\u54C1"),
    set_character_power: tr("\u8BBE\u7F6E\u89D2\u8272\u4E13\u5C5E\u80FD\u529B"),
    admin_add: tr("\u6DFB\u52A0\u7BA1\u7406\u5458"),
    admin_remove: tr("\u79FB\u9664\u7BA1\u7406\u5458"),
    whitelist_add: tr("\u6DFB\u52A0\u767D\u540D\u5355"),
    whitelist_remove: tr("\u79FB\u9664\u767D\u540D\u5355"),
    ban: tr("\u5C01\u7981\u73A9\u5BB6"),
    unban: tr("\u89E3\u5C01\u73A9\u5BB6"),
    set_moisture: tr("\u8BBE\u7F6E\u6F6E\u6E7F\u503C"),
    teleport_to_coordinates: tr("\u4F20\u9001\u5230\u5750\u6807"),
    remove_item: tr("\u79FB\u9664\u7269\u54C1"),
    message_player: tr("\u53D1\u9001\u63D0\u793A\u6D88\u606F"),
    reset_player_save: tr("\u91CD\u7F6E\u73A9\u5BB6\u5B58\u6863"),
    teleport_entity: tr("\u4F20\u9001\u5B9E\u4F53"),
    spawn_entity: tr("\u751F\u6210\u5B9E\u4F53"),
};
const ACTION_DESCRIPTIONS: Record<string, string> = {
    set_health: tr("\u8BBE\u7F6E\u73A9\u5BB6\u5F53\u524D\u751F\u547D\u503C\u6BD4\u4F8B\u3002"),
    set_hunger: tr("\u8BBE\u7F6E\u73A9\u5BB6\u5F53\u524D\u9965\u997F\u503C\u6BD4\u4F8B\u3002"),
    set_sanity: tr("\u8BBE\u7F6E\u73A9\u5BB6\u5F53\u524D\u7406\u667A\u503C\u6BD4\u4F8B\u3002"),
    set_temperature: tr("\u8BBE\u7F6E\u73A9\u5BB6\u4F53\u6E29\uFF08\u6444\u6C0F\u5EA6\uFF09\u3002"),
    restore_vitals: tr("\u6062\u590D\u751F\u547D\u3001\u9965\u997F\u3001\u7406\u667A\u7B49\u72B6\u6001\u3002"),
    set_godmode: tr("\u5F00\u542F\u6216\u5173\u95ED\u73A9\u5BB6\u65E0\u654C\u72B6\u6001\u3002"),
    kill: tr("\u7ACB\u5373\u6740\u6B7B\u76EE\u6807\u73A9\u5BB6\uFF0C\u9AD8\u98CE\u9669\u64CD\u4F5C\u3002"),
    respawn: tr("\u5C06\u76EE\u6807\u73A9\u5BB6\u590D\u6D3B\u3002"),
    despawn: tr("\u79FB\u9664\u76EE\u6807\u73A9\u5BB6\u5B9E\u4F53\uFF0C\u9AD8\u98CE\u9669\u64CD\u4F5C\u3002"),
    kick: tr("\u5C06\u76EE\u6807\u73A9\u5BB6\u8E22\u51FA\u5F53\u524D\u4E16\u754C\u3002"),
    teleport_to_player: tr("\u5C06\u76EE\u6807\u73A9\u5BB6\u4F20\u9001\u5230\u540C\u4E16\u754C\u53E6\u4E00\u540D\u5728\u7EBF\u73A9\u5BB6\u4F4D\u7F6E\u3002"),
    goto_poi: tr("\u5C06\u76EE\u6807\u73A9\u5BB6\u4F20\u9001\u5230\u9884\u8BBE\u5730\u70B9\u767D\u540D\u5355\u4E2D\u7684\u4F4D\u7F6E\u3002"),
    give_item: tr("\u7ED9\u4E88\u76EE\u6807\u73A9\u5BB6\u6307\u5B9A prefab \u7684\u7269\u54C1\u3002"),
    give_items: tr("\u4E00\u6B21\u7ED9\u4E88\u76EE\u6807\u73A9\u5BB6\u6700\u591A 10 \u9879\u7269\u54C1\u3002"),
    drop_all: tr("\u8BA9\u76EE\u6807\u73A9\u5BB6\u4E22\u5F03\u5168\u90E8\u7269\u54C1\uFF0C\u9AD8\u98CE\u9669\u64CD\u4F5C\u3002"),
    grant_skill_xp: tr("\u901A\u8FC7\u539F\u751F\u6280\u80FD\u7ECF\u9A8C\u63A5\u53E3\u7ED9\u4E88\u76EE\u6807\u73A9\u5BB6\u6280\u80FD\u7ECF\u9A8C\u3002"),
    reset_skill_tree: tr("\u901A\u8FC7 skilltreeupdater \u9010\u9879\u505C\u7528\u76EE\u6807\u73A9\u5BB6\u5DF2\u6FC0\u6D3B\u6280\u80FD\u3002"),
    repair_skill_sync: tr("\u91CD\u65B0\u5411\u76EE\u6807\u73A9\u5BB6\u540C\u6B65\u539F\u751F\u6280\u80FD\u6570\u636E\u3002"),
    set_wanda_age: tr("\u5C06\u5728\u7EBF\u65FA\u8FBE\u8C03\u6574\u4E3A\u9752\u5E74\u3001\u4E2D\u5E74\u6216\u8001\u5E74\u3002"),
    restore_woodie_human: tr("\u4F7F\u7528\u539F\u751F\u53D8\u8EAB\u6D41\u7A0B\u8BA9\u5728\u7EBF\u4F0D\u8FEA\u6062\u590D\u4EBA\u5F62\u3002"),
    set_wurt_form: tr("\u4EC5\u5207\u6362\u5728\u7EBF\u6C83\u7279\u7684\u666E\u901A\u6216\u7687\u5BB6\u5F62\u6001\u3002"),
    set_player_hunger_rate: tr("\u8BBE\u7F6E\u6216\u79FB\u9664\u9762\u677F\u72EC\u7ACB\u7684\u9965\u997F\u6D88\u8017\u500D\u7387\u3002"),
    give_character_supplies: tr("\u53EA\u53D1\u653E\u670D\u52A1\u7AEF\u7EF4\u62A4\u7684\u89D2\u8272\u7528\u54C1\u6E05\u5355\u3002"),
    set_character_power: tr("\u6309\u767D\u540D\u5355\u8C03\u6574\u89D2\u8272\u53CA\u4F19\u4F34\u7684\u4E13\u5C5E\u8D44\u6E90\u6216\u5F62\u6001\u3002"),
    admin_add: tr("\u5C06\u76EE\u6807\u73A9\u5BB6\u52A0\u5165\u7BA1\u7406\u5458\u540D\u5355\u3002"),
    admin_remove: tr("\u5C06\u76EE\u6807\u73A9\u5BB6\u79FB\u51FA\u7BA1\u7406\u5458\u540D\u5355\u3002"),
    whitelist_add: tr("\u5C06\u76EE\u6807\u73A9\u5BB6\u52A0\u5165\u767D\u540D\u5355\u3002"),
    whitelist_remove: tr("\u5C06\u76EE\u6807\u73A9\u5BB6\u79FB\u51FA\u767D\u540D\u5355\u3002"),
    ban: tr("\u5C06\u76EE\u6807\u73A9\u5BB6\u52A0\u5165\u9ED1\u540D\u5355\u5E76\u8E22\u51FA\uFF0C\u9700\u586B\u5199\u539F\u56E0\u3002"),
    unban: tr("\u5C06\u76EE\u6807\u73A9\u5BB6\u79FB\u51FA\u9ED1\u540D\u5355\u3002"),
    set_moisture: tr("\u8BBE\u7F6E\u73A9\u5BB6\u6F6E\u6E7F\u503C\u3002"),
    teleport_to_coordinates: tr("\u5C06\u76EE\u6807\u73A9\u5BB6\u4F20\u9001\u5230\u6307\u5B9A\u5750\u6807\u3002"),
    remove_item: tr("\u79FB\u9664\u76EE\u6807\u73A9\u5BB6\u7269\u54C1\u680F\u6216\u80CC\u5305\u4E2D\u7684\u6307\u5B9A\u69FD\u4F4D\u7269\u54C1\u3002"),
    message_player: tr("\u5411\u76EE\u6807\u73A9\u5BB6\u53D1\u9001\u63D0\u793A\u6D88\u606F\u3002"),
    reset_player_save: tr("\u91CD\u7F6E\u76EE\u6807\u73A9\u5BB6\u5B58\u6863\u6587\u4EF6\uFF0C\u9700\u505C\u670D\u5E76\u5907\u4EFD\u3002"),
    teleport_entity: tr("\u4F20\u9001\u9644\u8FD1\u6307\u5B9A\u5B9E\u4F53\u3002"),
    spawn_entity: tr("\u5728\u76EE\u6807\u73A9\u5BB6\u9644\u8FD1\u751F\u6210\u6307\u5B9A\u5B9E\u4F53\u3002"),
};
export const ACTION_GROUP_ORDER = [
    'vitals',
    'lifecycle',
    'movement',
    'inventory',
    'character',
    'moderation',
] as const;
export const ACTION_GROUP_LABELS: Record<string, string> = {
    vitals: tr("\u751F\u547D\u4F53\u5F81"),
    lifecycle: tr("\u751F\u547D\u5468\u671F"),
    movement: tr("\u79FB\u52A8"),
    inventory: tr("\u7269\u54C1\u680F"),
    character: tr("\u89D2\u8272"),
    moderation: tr("\u7BA1\u7406"),
};
const RISK_LABELS: Record<string, string> = {
    low: tr("\u4F4E\u98CE\u9669"),
    medium: tr("\u4E2D\u98CE\u9669"),
    high: tr("\u9AD8\u98CE\u9669"),
};
const RISK_COLORS: Record<string, string> = {
    low: 'green',
    medium: 'orange',
    high: 'red',
};
const OPERATION_STATUS_LABELS: Record<string, string> = {
    queued: tr("\u6392\u961F\u4E2D"),
    submitted: tr("\u5DF2\u63D0\u4EA4"),
    confirmed: tr("\u5DF2\u786E\u8BA4"),
    failed: tr("\u5931\u8D25"),
    unconfirmed: tr("\u5F85\u6838\u5B9E"),
};
export type PlayerOperationStatusTone = 'pending' | 'running' | 'success' | 'error' | 'warning' | 'unknown';
const OPERATION_STATUS_TONES: Record<string, PlayerOperationStatusTone> = {
    queued: 'pending',
    submitted: 'running',
    confirmed: 'success',
    failed: 'error',
    unconfirmed: 'warning',
};
const OPERATION_STATUS_COLORS: Record<string, string> = {
    queued: 'default',
    submitted: 'blue',
    confirmed: 'green',
    failed: 'red',
    unconfirmed: 'orange',
};
const HISTORY_TYPE_LABELS: Record<string, string> = {
    log: tr("\u73A9\u5BB6\u65E5\u5FD7"),
    connect: tr("\u8FDE\u63A5\u8BB0\u5F55"),
    operation: tr("\u7BA1\u7406\u64CD\u4F5C"),
    spawn: tr("\u89D2\u8272\u8BB0\u5F55"),
    regenerate: tr("\u4E16\u754C\u91CD\u7F6E"),
};
const ROLE_LABELS: Record<string, string> = {
    admin: tr("\u7BA1\u7406\u5458"),
    whitelisted: tr("\u767D\u540D\u5355"),
    whitelist: tr("\u767D\u540D\u5355"),
    banned: tr("\u5C01\u7981"),
    blacklist: tr("\u5C01\u7981"),
};
const QUICK_ACTION_IDS = ['restore_vitals', 'set_godmode', 'kick', 'respawn'] as const;
/* ------------------------------------------------------------------ */
/* Labels & tones                                                      */
/* ------------------------------------------------------------------ */
export function actionLabel(meta: Pick<ActionMeta, 'id'> | string): string {
    const id = typeof meta === 'string' ? meta : meta.id;
    return ACTION_LABELS[id] ?? (id || tr("\u672A\u77E5\u52A8\u4F5C"));
}
export function actionDescription(meta: Pick<ActionMeta, 'id' | 'descriptionKey'>): string {
    return ACTION_DESCRIPTIONS[meta.id] ?? meta.descriptionKey ?? '';
}
export function actionGroupLabel(group: string): string {
    return ACTION_GROUP_LABELS[group] ?? (group || tr("\u5176\u4ED6"));
}
export function riskLabel(risk: string): string {
    return RISK_LABELS[risk] ?? risk ?? tr("\u672A\u77E5");
}
export function riskColor(risk: string): string {
    return RISK_COLORS[risk] ?? 'default';
}
export function operationStatusLabel(status: string): string {
    const key = (status ?? '').toLowerCase();
    return OPERATION_STATUS_LABELS[key] ?? (status || tr("\u672A\u77E5"));
}
export function operationStatusTone(status: string): PlayerOperationStatusTone {
    const key = (status ?? '').toLowerCase();
    return OPERATION_STATUS_TONES[key] ?? 'unknown';
}
export function operationStatusColor(status: string): string {
    const key = (status ?? '').toLowerCase();
    return OPERATION_STATUS_COLORS[key] ?? 'default';
}
export function historyTypeLabel(type: string): string {
    const key = (type ?? '').toLowerCase();
    return HISTORY_TYPE_LABELS[key] ?? (type || tr("\u4E8B\u4EF6"));
}
export function roleLabel(role: string): string {
    return ROLE_LABELS[role] ?? role;
}
/** Matches the server KuID validation (trimmed, <= 64 chars, KU_ prefix). */
export function isValidKuId(value: unknown): value is string {
    if (typeof value !== 'string')
        return false;
    const trimmed = value.trim();
    return trimmed.length > 0 && trimmed.length <= 64 && KU_ID_PATTERN.test(trimmed);
}
/* ------------------------------------------------------------------ */
/* Vital thresholds                                                    */
/* ------------------------------------------------------------------ */
export type VitalTone = 'danger' | 'warning' | 'normal';
export function clampPercent(value: number): number {
    if (!Number.isFinite(value))
        return 0;
    return Math.min(100, Math.max(0, value));
}
/** Resolves the display percent for a vital, preferring server percent when present. */
export function vitalPercent(vital: {
    current?: number | null;
    max?: number | null;
    percent?: number | null;
} | null | undefined): number {
    if (!vital)
        return 0;
    const percent = typeof vital.percent === 'number' && Number.isFinite(vital.percent) ? vital.percent : 0;
    if (percent > 0)
        return clampPercent(percent);
    const current = typeof vital.current === 'number' && Number.isFinite(vital.current) ? vital.current : 0;
    const max = typeof vital.max === 'number' && Number.isFinite(vital.max) ? vital.max : 0;
    if (max > 0)
        return clampPercent((current / max) * 100);
    return clampPercent(percent);
}
/** <25 danger, <50 warning, otherwise normal. */
export function vitalTone(percent: number): VitalTone {
    const value = clampPercent(percent);
    if (value < 25)
        return 'danger';
    if (value < 50)
        return 'warning';
    return 'normal';
}
/* ------------------------------------------------------------------ */
/* Action form defaults, validation, confirm/reason                    */
/* ------------------------------------------------------------------ */
function cloneDefaultValue(value: unknown): unknown {
    if (Array.isArray(value))
        return value.map(cloneDefaultValue);
    if (isRecord(value)) {
        const out: Record<string, unknown> = {};
        for (const [key, item] of Object.entries(value))
            out[key] = cloneDefaultValue(item);
        return out;
    }
    return value;
}
/** Extracts default form values for the action's declared params. */
export function defaultActionParams(params: readonly ParamMeta[]): Record<string, unknown> {
    const values: Record<string, unknown> = {};
    for (const param of params) {
        if (param.default !== undefined && param.default !== null) {
            values[param.name] = cloneDefaultValue(param.default);
        }
        else if (param.type === 'bool') {
            values[param.name] = false;
        }
        else if (param.type === 'array') {
            values[param.name] = [];
        }
    }
    return values;
}
/** Validates one action parameter value; returns a Chinese error message or null. */
export function validateActionParam(param: ParamMeta, raw: unknown): string | null {
    const name = param.name || tr("\u53C2\u6570");
    if (raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '')) {
        return param.required ? trTpl("\u8BF7\u586B\u5199 {0}", name) : null;
    }
    switch (param.type) {
        case 'number': {
            const value = typeof raw === 'number'
                ? raw
                : typeof raw === 'string' && raw.trim() !== ''
                    ? Number(raw)
                    : Number.NaN;
            if (!Number.isFinite(value))
                return trTpl("{0} \u5FC5\u987B\u662F\u6570\u5B57", name);
            if (typeof param.min === 'number' && value < param.min) {
                return trTpl("{0} \u4E0D\u80FD\u5C0F\u4E8E {1}", name, param.min);
            }
            if (typeof param.max === 'number' && value > param.max) {
                return trTpl("{0} \u4E0D\u80FD\u5927\u4E8E {1}", name, param.max);
            }
            if ((param.name === 'amount' || param.name === 'count') && !Number.isInteger(value)) {
                return trTpl("{0} \u5FC5\u987B\u662F\u6574\u6570", name);
            }
            return null;
        }
        case 'bool':
            return typeof raw === 'boolean' ? null : trTpl("{0} \u5FC5\u987B\u662F\u5E03\u5C14\u503C", name);
        case 'string': {
            if (typeof raw !== 'string')
                return trTpl("{0} \u5FC5\u987B\u662F\u6587\u672C", name);
            const value = raw;
            if (param.enum && param.enum.length > 0 && !param.enum.includes(value)) {
                return trTpl("{0} \u4E0D\u5728\u5141\u8BB8\u7684\u9009\u9879\u4E2D", name);
            }
            if (param.pattern) {
                try {
                    if (!new RegExp(param.pattern).test(value))
                        return trTpl("{0} \u683C\u5F0F\u4E0D\u5408\u6CD5", name);
                }
                catch {
                    return trTpl("{0} \u683C\u5F0F\u6821\u9A8C\u89C4\u5219\u65E0\u6548", name);
                }
            }
            return null;
        }
        case 'array': {
            if (!Array.isArray(raw))
                return trTpl("{0} \u5FC5\u987B\u662F\u6570\u7EC4", name);
            if (raw.length === 0)
                return trTpl("{0} \u81F3\u5C11\u5305\u542B 1 \u9879", name);
            if (raw.length > MAX_GIVE_ITEMS)
                return trTpl("{0} \u6700\u591A\u5305\u542B {1} \u9879", name, MAX_GIVE_ITEMS);
            for (let index = 0; index < raw.length; index += 1) {
                const entry = raw[index];
                const position = index + 1;
                if (!isRecord(entry))
                    return trTpl("{0} \u7B2C {1} \u9879\u683C\u5F0F\u4E0D\u5408\u6CD5", name, position);
                const prefab = typeof entry.prefab === 'string' ? entry.prefab.trim() : '';
                if (!prefab)
                    return trTpl("\u7B2C {0} \u9879\u7F3A\u5C11\u7269\u54C1 prefab", position);
                if (!PREFAB_PATTERN.test(prefab))
                    return trTpl("\u7B2C {0} \u9879 prefab \u683C\u5F0F\u4E0D\u5408\u6CD5", position);
                const amount = typeof entry.amount === 'number'
                    ? entry.amount
                    : typeof entry.amount === 'string' && entry.amount.trim() !== ''
                        ? Number(entry.amount)
                        : Number.NaN;
                if (!Number.isFinite(amount) || !Number.isInteger(amount) || amount < 1 || amount > 100) {
                    return trTpl("\u7B2C {0} \u9879\u6570\u91CF\u9700\u4E3A 1-100 \u7684\u6574\u6570", position);
                }
            }
            return null;
        }
        default:
            return null;
    }
}
export function validateActionParams(params: readonly ParamMeta[], values: Record<string, unknown>): Record<string, string> {
    const errors: Record<string, string> = {};
    for (const param of params) {
        const error = validateActionParam(param, values[param.name]);
        if (error)
            errors[param.name] = error;
    }
    return errors;
}
/** Builds the params payload sent to the server, omitting empty optional values. */
export function collectActionParams(params: readonly ParamMeta[], values: Record<string, unknown>): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    for (const param of params) {
        const raw = values[param.name];
        if (raw === undefined || raw === null)
            continue;
        if (param.type === 'number') {
            const value = typeof raw === 'number' ? raw : Number(raw);
            if (Number.isFinite(value))
                result[param.name] = value;
            continue;
        }
        if (param.type === 'bool') {
            if (typeof raw === 'boolean')
                result[param.name] = raw;
            continue;
        }
        if (param.type === 'string') {
            if (typeof raw !== 'string')
                continue;
            const trimmed = raw.trim();
            if (trimmed !== '')
                result[param.name] = trimmed;
            continue;
        }
        if (param.type === 'array') {
            if (!Array.isArray(raw))
                continue;
            const items: Array<{
                prefab: string;
                amount: number;
            }> = [];
            for (const entry of raw) {
                if (!isRecord(entry))
                    continue;
                const prefab = typeof entry.prefab === 'string' ? entry.prefab.trim() : '';
                const amountRaw = typeof entry.amount === 'number' ? entry.amount : Number(entry.amount);
                const amount = Number.isFinite(amountRaw) ? amountRaw : 1;
                if (prefab)
                    items.push({ prefab, amount });
            }
            if (items.length > 0)
                result[param.name] = items;
            continue;
        }
        result[param.name] = raw;
    }
    return result;
}
/** For requiresConfirmText actions, typed input must equal confirmText exactly. */
export function isConfirmTextSatisfied(meta: Pick<ActionMeta, 'requiresConfirmText' | 'confirmText'>, typed: string): boolean {
    if (!meta.requiresConfirmText)
        return true;
    const expected = meta.confirmText ?? '';
    if (expected.length === 0)
        return false;
    return typed === expected;
}
/** Validates the reason field (required when meta.requiresReason, max 200 chars). */
export function validateReason(meta: Pick<ActionMeta, 'requiresReason'>, reason: string): string | null {
    const value = typeof reason === 'string' ? reason : '';
    if (meta.requiresReason && value.trim() === '')
        return tr("\u8BF7\u586B\u5199\u64CD\u4F5C\u539F\u56E0");
    if (Array.from(value).length > MAX_REASON_LENGTH) {
        return trTpl("\u64CD\u4F5C\u539F\u56E0\u4E0D\u80FD\u8D85\u8FC7 {0} \u4E2A\u5B57\u7B26", MAX_REASON_LENGTH);
    }
    return null;
}
/** Returns true when the action can run for a target with the given online state. */
export function isActionExecutable(meta: ActionMeta, online: boolean): boolean {
    if (!meta.enabled)
        return false;
    if (meta.onlineOnly && !online)
        return false;
    return true;
}
/** Batchable actions: enabled, batchable, and same-world for online-only actions. */
export function getBatchableActions(actions: readonly ActionMeta[], sameWorld = true): ActionMeta[] {
    return actions.filter((meta) => meta.batchable && meta.enabled && (sameWorld || !meta.onlineOnly));
}
/** Preferred quick actions for online player rows. */
export function getQuickActions(actions: readonly ActionMeta[]): ActionMeta[] {
    const byId = new Map(actions.map((meta) => [meta.id, meta]));
    const result: ActionMeta[] = [];
    for (const id of QUICK_ACTION_IDS) {
        const meta = byId.get(id);
        if (meta && meta.enabled)
            result.push(meta);
    }
    return result;
}
export function filterActions(actions: readonly ActionMeta[], group: string | null | undefined, query = ''): ActionMeta[] {
    const normalizedGroup = (group ?? '').trim().toLowerCase();
    const keyword = query.trim().toLowerCase();
    return actions.filter((meta) => {
        if (normalizedGroup && normalizedGroup !== 'all' && meta.group !== normalizedGroup) {
            return false;
        }
        if (!keyword)
            return true;
        const haystack = [
            meta.id,
            actionLabel(meta),
            actionDescription(meta),
            actionGroupLabel(meta.group),
            meta.labelKey,
        ].join(' ').toLowerCase();
        return haystack.includes(keyword);
    });
}
/* ------------------------------------------------------------------ */
/* Operation result summary                                            */
/* ------------------------------------------------------------------ */
export interface ResultSummary {
    total: number;
    confirmed: number;
    submitted: number;
    failed: number;
    other: number;
    ok: number;
    partialFailure: boolean;
}
export function summarizeResults(results: readonly OperationResult[] | null | undefined): ResultSummary {
    const summary: ResultSummary = {
        total: 0,
        confirmed: 0,
        submitted: 0,
        failed: 0,
        other: 0,
        ok: 0,
        partialFailure: false,
    };
    for (const result of results ?? []) {
        summary.total += 1;
        if (result.ok)
            summary.ok += 1;
        switch ((result.status ?? '').toLowerCase()) {
            case 'confirmed':
                summary.confirmed += 1;
                break;
            case 'submitted':
                summary.submitted += 1;
                break;
            case 'failed':
                summary.failed += 1;
                break;
            default:
                summary.other += 1;
                break;
        }
    }
    summary.partialFailure =
        summary.total > 1 && (summary.failed > 0 || summary.other > 0);
    return summary;
}
/* ------------------------------------------------------------------ */
/* Query builders                                                      */
/* ------------------------------------------------------------------ */
export interface PlayerListFilter {
    page?: number;
    pageSize?: number;
    q?: string;
    status?: string;
    role?: string;
    world?: string;
}
export interface PlayerHistoryFilter {
    page?: number;
    pageSize?: number;
    types?: readonly string[];
    from?: string;
    to?: string;
}
export interface OperationHistoryFilter {
    page?: number;
    pageSize?: number;
    operator?: string;
    action?: string;
    kuId?: string;
    status?: string;
    world?: string;
    from?: string;
    to?: string;
}
function normalizePage(page: number | undefined): number {
    return typeof page === 'number' && Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;
}
function normalizePageSize(pageSize: number | undefined): number {
    if (typeof pageSize !== 'number' || !Number.isFinite(pageSize) || pageSize <= 0)
        return 20;
    return Math.min(100, Math.floor(pageSize));
}
export function buildPlayerListQuery(filter: PlayerListFilter): Record<string, string | number> {
    const query: Record<string, string | number> = {
        page: normalizePage(filter.page),
        pageSize: normalizePageSize(filter.pageSize),
    };
    for (const key of ['q', 'status', 'role', 'world'] as const) {
        const value = (filter[key] ?? '').trim();
        if (value && !(key === 'world' && value === 'all'))
            query[key] = value;
    }
    return query;
}
export function buildPlayerHistoryQuery(filter: PlayerHistoryFilter): Record<string, string | number> {
    const query: Record<string, string | number> = {
        page: normalizePage(filter.page),
        pageSize: normalizePageSize(filter.pageSize),
    };
    const types = (filter.types ?? []).map((item) => item.trim()).filter(Boolean);
    if (types.length > 0)
        query.types = types.join(',');
    if (filter.from && filter.from.trim())
        query.from = filter.from.trim();
    if (filter.to && filter.to.trim())
        query.to = filter.to.trim();
    return query;
}
export function buildOperationHistoryQuery(filter: OperationHistoryFilter): Record<string, string | number> {
    const query: Record<string, string | number> = {
        page: normalizePage(filter.page),
        pageSize: normalizePageSize(filter.pageSize),
    };
    for (const key of ['operator', 'action', 'kuId', 'status', 'world', 'from', 'to'] as const) {
        const value = (filter[key] ?? '').trim();
        if (value && !(key === 'world' && value === 'all'))
            query[key] = value;
    }
    return query;
}
/* ------------------------------------------------------------------ */
/* Formatting                                                          */
/* ------------------------------------------------------------------ */
function pad2(value: number): string {
    return String(value).padStart(2, '0');
}
function parseDate(value: string | number | Date | null | undefined): Date | null {
    if (value === null || value === undefined || value === '')
        return null;
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}
export function formatDateTime(value: string | number | Date | null | undefined, fallback = '—'): string {
    if (value === null || value === undefined || value === '')
        return fallback;
    const date = parseDate(value);
    if (!date)
        return typeof value === 'string' ? value : fallback;
    const year = date.getFullYear();
    const month = pad2(date.getMonth() + 1);
    const day = pad2(date.getDate());
    const hours = pad2(date.getHours());
    const minutes = pad2(date.getMinutes());
    const seconds = pad2(date.getSeconds());
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}
export function formatRelativeTime(value: string | number | Date | null | undefined, now: number = Date.now()): string {
    if (value === null || value === undefined || value === '')
        return '—';
    const date = parseDate(value);
    if (!date)
        return typeof value === 'string' ? value : '—';
    const diff = now - date.getTime();
    if (!Number.isFinite(diff) || diff < 0)
        return formatDateTime(date);
    const seconds = Math.floor(diff / 1000);
    if (seconds < 60)
        return tr("\u521A\u521A");
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60)
        return trTpl("{0} \u5206\u949F\u524D", minutes);
    const hours = Math.floor(minutes / 60);
    if (hours < 24)
        return trTpl("{0} \u5C0F\u65F6\u524D", hours);
    const days = Math.floor(hours / 24);
    if (days < 30)
        return trTpl("{0} \u5929\u524D", days);
    return formatDateTime(date).slice(0, 16);
}
export function formatDuration(ms: number): string {
    if (!Number.isFinite(ms) || ms < 0)
        return '—';
    if (ms < 1000)
        return `${Math.round(ms)} ms`;
    const seconds = ms / 1000;
    if (seconds < 60)
        return `${seconds.toFixed(1)} s`;
    const minutes = Math.floor(seconds / 60);
    const rest = Math.round(seconds % 60);
    return trTpl("{0} \u5206 {1} \u79D2", minutes, rest);
}
export function formatBytes(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes <= 0)
        return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let value = bytes;
    let unitIndex = 0;
    while (value >= 1024 && unitIndex < units.length - 1) {
        value /= 1024;
        unitIndex += 1;
    }
    const precision = unitIndex === 0 || value >= 100 ? 0 : value >= 10 ? 1 : 2;
    return `${value.toFixed(precision)} ${units[unitIndex]}`;
}
export function parseJsonValue(raw: unknown): unknown {
    if (typeof raw !== 'string')
        return raw;
    const text = raw.trim();
    if (!text)
        return null;
    try {
        return JSON.parse(text);
    }
    catch {
        return text;
    }
}
export function formatJson(value: unknown, fallback = '—'): string {
    if (value === undefined || value === null || value === '')
        return fallback;
    const parsed = typeof value === 'string' ? parseJsonValue(value) : value;
    if (parsed === null || parsed === undefined || parsed === '')
        return fallback;
    if (typeof parsed === 'string')
        return parsed;
    try {
        return JSON.stringify(parsed, null, 2);
    }
    catch {
        return String(parsed);
    }
}
/* ------------------------------------------------------------------ */
/* Online aggregation & history parsing                                */
/* ------------------------------------------------------------------ */
export interface OnlinePlayer extends PlayerSnapshot {
    worldUuid: string;
}
/** Accepts aggregate `{worlds, errors}` or single-world `{worldUuid, players}` payloads. */
export function normalizeOnlineResult(raw: unknown): OnlineResult {
    const source = Array.isArray(raw) ? { players: raw } : raw;
    if (!isRecord(source))
        return { worlds: [], errors: [], requestedAt: '' };
    const requestedAt = typeof source.requestedAt === 'string' ? source.requestedAt : '';
    const worlds: WorldSnapshot[] = [];
    if (Array.isArray(source.worlds)) {
        for (const item of source.worlds) {
            const parsed = worldSnapshotSchema.safeParse(item);
            if (parsed.success)
                worlds.push(parsed.data);
        }
    }
    if (worlds.length === 0 && Array.isArray(source.players)) {
        const single = worldSnapshotSchema.safeParse({
            worldUuid: typeof source.worldUuid === 'string' ? source.worldUuid : '',
            requestedAt,
            players: source.players,
        });
        if (single.success)
            worlds.push(single.data);
    }
    const errors: WorldError[] = [];
    if (Array.isArray(source.errors)) {
        for (const item of source.errors) {
            const parsed = worldErrorSchema.safeParse(item);
            if (parsed.success)
                errors.push(parsed.data);
        }
    }
    const normalizedWorlds = worlds.map((world) => {
        const parsedPlayers: PlayerSnapshot[] = [];
        for (const rawPlayer of world.players) {
            const parsed = playerSnapshotSchema.safeParse(rawPlayer);
            if (!parsed.success)
                continue;
            const player = parsed.data;
            parsedPlayers.push(player.worldUuid || !world.worldUuid
                ? player
                : { ...player, worldUuid: world.worldUuid });
        }
        return { ...world, players: parsedPlayers };
    });
    return { worlds: normalizedWorlds, errors, requestedAt };
}
export function flattenOnlinePlayers(result: OnlineResult): OnlinePlayer[] {
    const players: OnlinePlayer[] = [];
    for (const world of result.worlds) {
        for (const player of world.players) {
            players.push({ ...player, worldUuid: player.worldUuid || world.worldUuid });
        }
    }
    return players;
}
export function playerRowKey(player: {
    worldUuid?: string;
    kuId?: string;
}): string {
    return `${player.worldUuid ?? ''}::${player.kuId ?? ''}`;
}
export function distinctWorlds(players: readonly {
    worldUuid?: string;
}[]): string[] {
    const seen = new Set<string>();
    const worlds: string[] = [];
    for (const player of players) {
        const world = (player.worldUuid ?? '').trim();
        if (!world || seen.has(world))
            continue;
        seen.add(world);
        worlds.push(world);
    }
    return worlds;
}
export interface PlayerBadges {
    online: boolean;
    ghost: boolean;
    invincible: boolean;
    admin: boolean;
    whitelisted: boolean;
    banned: boolean;
}
/** Derives status badges from a snapshot and/or identity roles. */
export function playerBadges(snapshot: PlayerSnapshot | null | undefined, identityRoles: readonly string[] = []): PlayerBadges {
    const roles = new Set<string>();
    for (const role of identityRoles)
        roles.add(role.trim().toLowerCase());
    for (const role of snapshot?.roles ?? [])
        roles.add(role.trim().toLowerCase());
    return {
        online: Boolean(snapshot),
        ghost: Boolean(snapshot?.isGhost),
        invincible: Boolean(snapshot?.isInvincible),
        admin: roles.has('admin'),
        whitelisted: roles.has('whitelisted') || roles.has('whitelist'),
        banned: roles.has('banned') || roles.has('blacklist'),
    };
}
export function normalizeActionList(raw: unknown): ActionMeta[] {
    const items = Array.isArray(raw)
        ? raw
        : isRecord(raw) && Array.isArray(raw.items)
            ? raw.items
            : [];
    const actions: ActionMeta[] = [];
    for (const item of items) {
        const parsed = actionMetaSchema.safeParse(item);
        if (parsed.success)
            actions.push(parsed.data);
    }
    return actions;
}
export function parseOperationHistoryItem(raw: unknown): OperationHistoryItem | null {
    const parsed = operationHistoryItemSchema.safeParse(raw);
    return parsed.success ? parsed.data : null;
}

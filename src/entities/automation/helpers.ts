import { tr, trTpl } from "../../shared/i18n/tr.ts";
export interface ScheduledTask {
    jobId: number;
    clusterName: string;
    levelName: string;
    uuid: string;
    cron: string;
    category: string;
    comment: string;
    announcement: string;
    next: string | null;
    prev: string | null;
    valid: boolean;
}
export interface TaskInstruct {
    key: string;
    label: string;
}
export interface TaskInput {
    levelName: string;
    uuid: string;
    cron: string;
    category: string;
    comment: string;
    announcement: string;
    sleep: number;
    times: number;
    script: number;
}
export interface AutoCheckRule {
    id: number;
    name: string;
    clusterName: string;
    levelName: string;
    uuid: string;
    enable: boolean;
    announcement: string;
    times: number;
    sleep: number;
    interval: number;
    checkType: string;
}
export interface AutoCheckInput {
    checkType: string;
    levelName: string;
    uuid: string;
    enable: boolean | number;
    interval: number;
    announcement: string;
    sleep: number;
    times: number;
}
export interface FLPatchOption {
    value: string;
    label: string;
}
export interface FLPatchField {
    key: string;
    group: string;
    type: string;
    label: string;
    default: string;
    description: string;
    category: string;
    recommended?: boolean;
    placement: string;
    min?: number;
    max?: number;
    options: FLPatchOption[];
    readonly: boolean;
    secret: boolean;
    omitIfEmpty: boolean;
}
export interface FLPatchProcess {
    pid: number;
    shard: string;
    loaded: boolean;
}
export interface FLPatchStatus {
    supported: boolean;
    reason: string;
    installed: boolean;
    enabled: boolean;
    managed: boolean;
    version: string;
    directory: string;
    arch: number;
    bin: number;
    config: string;
    defaultConfig: string;
    defaultVersion: string;
    metadataSource: string;
    aliases: Record<string, string>;
    cpuConfig: string;
    configError: string;
    schema: FLPatchField[];
    processes: FLPatchProcess[];
    processError: string;
    configExists: boolean;
}
export type CheckType = 'UPDATE_GAME' | 'LEVEL_DOWN' | 'LEVEL_MOD';
export const AUTO_CHECK_TYPES: readonly CheckType[] = ['UPDATE_GAME', 'LEVEL_DOWN', 'LEVEL_MOD'];
const AUTO_CHECK_LABELS: Record<string, string> = {
    UPDATE_GAME: tr("\u81EA\u52A8\u66F4\u65B0\u6E38\u620F"),
    LEVEL_DOWN: tr("\u6389\u7EBF\u81EA\u52A8\u91CD\u542F"),
    LEVEL_MOD: tr("\u81EA\u52A8\u66F4\u65B0\u6A21\u7EC4"),
};
const TASK_CATEGORY_LABELS: Record<string, string> = {
    backup: tr("\u5907\u4EFD"),
    update: tr("\u66F4\u65B0"),
    start: tr("\u542F\u52A8\u4E16\u754C"),
    stop: tr("\u505C\u6B62\u4E16\u754C"),
    restart: tr("\u91CD\u542F\u4E16\u754C"),
    regenerate: tr("\u91CD\u65B0\u751F\u6210\u4E16\u754C"),
    startGame: tr("\u542F\u52A8\u5168\u90E8\u4E16\u754C"),
    stopGame: tr("\u505C\u6B62\u5168\u90E8\u4E16\u754C"),
    none: tr("\u65E0\u64CD\u4F5C"),
};
export function autoCheckLabel(checkType: string): string {
    return AUTO_CHECK_LABELS[checkType] ?? checkType;
}
export function taskCategoryLabel(category: string, instructs: readonly TaskInstruct[] = []): string {
    const fromInstruct = instructs.find((item) => item.key === category)?.label;
    if (fromInstruct)
        return fromInstruct;
    return TASK_CATEGORY_LABELS[category] ?? (category || tr("\u672A\u77E5\u64CD\u4F5C"));
}
export function normalizeCron(expression: string): string {
    const fields = expression.trim().split(/\s+/).filter(Boolean);
    if (fields.length > 0 && (fields[0].startsWith('TZ=') || fields[0].startsWith('CRON_TZ='))) {
        fields.shift();
    }
    return fields.join(' ');
}
const CRON_FIELD_RANGES: readonly [
    number,
    number
][] = [
    [0, 59],
    [0, 23],
    [1, 31],
    [1, 12],
    [0, 6],
];
const CRON_FIELD_NAMES = [tr("\u5206\u949F"), tr("\u5C0F\u65F6"), tr("\u65E5"), tr("\u6708"), tr("\u661F\u671F")];
function parseCronAtom(atom: string, min: number, max: number): number | null {
    if (!/^\d+$/.test(atom))
        return null;
    const value = Number(atom);
    if (!Number.isInteger(value) || value < min || value > max)
        return null;
    return value;
}
function validateCronField(field: string, min: number, max: number): boolean {
    const segments = field.split(',');
    if (segments.length === 0)
        return false;
    return segments.every((segment) => {
        if (!segment)
            return false;
        const [rangePart, stepPart, ...rest] = segment.split('/');
        if (rest.length > 0 || rangePart === '')
            return false;
        if (stepPart !== undefined && (!/^\d+$/.test(stepPart) || Number(stepPart) <= 0))
            return false;
        if (rangePart === '*')
            return true;
        if (rangePart.includes('-')) {
            const [startRaw, endRaw, ...extra] = rangePart.split('-');
            if (extra.length > 0)
                return false;
            const start = parseCronAtom(startRaw, min, max);
            const end = parseCronAtom(endRaw, min, max);
            return start !== null && end !== null && start <= end;
        }
        return parseCronAtom(rangePart, min, max) !== null;
    });
}
export function validateCron(expression: string): string | null {
    const normalized = normalizeCron(expression);
    if (!normalized)
        return tr("Cron \u8868\u8FBE\u5F0F\u4E0D\u80FD\u4E3A\u7A7A");
    const fields = normalized.split(' ');
    if (fields.length !== 5) {
        return tr("Cron \u8868\u8FBE\u5F0F\u9700\u8981 5 \u4E2A\u5B57\u6BB5\uFF1A\u5206 \u65F6 \u65E5 \u6708 \u661F\u671F");
    }
    for (let index = 0; index < 5; index += 1) {
        const [min, max] = CRON_FIELD_RANGES[index];
        if (!validateCronField(fields[index], min, max)) {
            return trTpl("{0}\u5B57\u6BB5\u683C\u5F0F\u9519\u8BEF\uFF08\u5141\u8BB8\u8303\u56F4 {1}-{2}\uFF09", CRON_FIELD_NAMES[index], min, max);
        }
    }
    return null;
}
const WEEKDAY_LABELS = [tr("\u5468\u65E5"), tr("\u5468\u4E00"), tr("\u5468\u4E8C"), tr("\u5468\u4E09"), tr("\u5468\u56DB"), tr("\u5468\u4E94"), tr("\u5468\u516D")];
function pad2(value: number): string {
    return String(value).padStart(2, '0');
}
function describeOnceField(field: string, unit: string, formatter?: (value: number) => string): string | null {
    if (!/^\d+$/.test(field))
        return null;
    const value = Number(field);
    const text = formatter ? formatter(value) : `${pad2(value)}${unit}`;
    return text;
}
function describeStepField(field: string, unit: string): string | null {
    const match = /^\*\/(\d+)$/.exec(field);
    if (!match)
        return null;
    return trTpl("\u6BCF {0} {1}", match[1], unit);
}
export function describeCron(expression: string): string {
    const normalized = normalizeCron(expression);
    if (validateCron(normalized) !== null)
        return tr("\u65E0\u6548\u7684 Cron \u8868\u8FBE\u5F0F");
    const [minute, hour, day, month, weekday] = normalized.split(' ');
    if (normalized === '* * * * *')
        return tr("\u6BCF\u5206\u949F\u6267\u884C\u4E00\u6B21");
    const minuteStep = describeStepField(minute, tr("\u5206\u949F"));
    if (minuteStep && hour === '*' && day === '*' && month === '*' && weekday === '*') {
        return trTpl("{0}\u6267\u884C\u4E00\u6B21", minuteStep);
    }
    if (day === '*' && month === '*' && weekday === '*') {
        const hourText = describeOnceField(hour, tr("\u65F6"));
        const minuteText = describeOnceField(minute, tr("\u5206"));
        if (hourText && minuteText) {
            const hourValue = Number(hour);
            const minuteValue = Number(minute);
            return trTpl("\u6BCF\u5929 {0}:{1} \u6267\u884C", pad2(hourValue), pad2(minuteValue));
        }
        if (hour === '*' && /^\d+$/.test(minute)) {
            return trTpl("\u6BCF\u5C0F\u65F6\u7B2C {0} \u5206\u6267\u884C", Number(minute));
        }
        const hourStep = /^\*\/(\d+)$/.exec(hour);
        if (hourStep && /^\d+$/.test(minute)) {
            return trTpl("\u6BCF {0} \u5C0F\u65F6\u7684\u7B2C {1} \u5206\u6267\u884C", hourStep[1], Number(minute));
        }
    }
    if (day === '*' && month === '*' && weekday !== '*') {
        const weekdayValue = Number(weekday);
        if (/^\d+$/.test(weekday) && weekdayValue >= 0 && weekdayValue <= 6 && /^\d+$/.test(hour) && /^\d+$/.test(minute)) {
            return trTpl("\u6BCF{0} {1}:{2} \u6267\u884C", WEEKDAY_LABELS[weekdayValue], pad2(Number(hour)), pad2(Number(minute)));
        }
    }
    if (day !== '*' && month === '*' && weekday === '*' && /^\d+$/.test(day) && /^\d+$/.test(hour) && /^\d+$/.test(minute)) {
        return trTpl("\u6BCF\u6708 {0} \u65E5 {1}:{2} \u6267\u884C", Number(day), pad2(Number(hour)), pad2(Number(minute)));
    }
    return trTpl("\u81EA\u5B9A\u4E49\u8BA1\u5212\uFF1A\u5206 {0} / \u65F6 {1} / \u65E5 {2} / \u6708 {3} / \u5468 {4}", minute, hour, day, month, weekday);
}
export function buildJobsQuery(input: {
    page?: number;
    pageSize?: number;
    status?: string;
    kind?: string;
}): {
    page: number;
    pageSize: number;
    status?: string;
    kind?: string;
} {
    const page = Number.isFinite(input.page) && (input.page ?? 0) > 0 ? Math.floor(input.page as number) : 1;
    const pageSize = Number.isFinite(input.pageSize) && (input.pageSize ?? 0) > 0
        ? Math.min(200, Math.floor(input.pageSize as number))
        : 20;
    const status = input.status?.trim();
    const kind = input.kind?.trim();
    return {
        page,
        pageSize,
        ...(status ? { status } : {}),
        ...(kind ? { kind } : {}),
    };
}
export function buildAutoCheckQuery(checkType: string): {
    checkType: string;
} {
    return { checkType: checkType.trim() };
}
export function normalizeAutoCheckEnable(value: unknown): boolean {
    if (typeof value === 'boolean')
        return value;
    if (typeof value === 'number')
        return value !== 0;
    if (typeof value === 'string') {
        const text = value.trim().toLowerCase();
        return text === 'true' || text === '1';
    }
    return false;
}

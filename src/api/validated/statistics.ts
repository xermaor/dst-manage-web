import { z } from 'zod';
import { apiRequest } from '../../lib/http';
import {
    activePlayerSeriesSchema,
    regenerateItemSchema,
    roleRateItemSchema,
    type ActivePlayerSeries,
    type RoleRateItem,
} from '../../lib/schemas';

const topActiveItemSchema = z.object({
    name: z.string().default(''),
    count: z.number().default(0),
}).loose();

export type TopActiveItem = z.infer<typeof topActiveItemSchema>;
export type RegenerateItem = z.infer<typeof regenerateItemSchema>;

function timeRangeParams(start: number | string | Date, end: number | string | Date) {
    return {
        startDate: new Date(new Date(start).setHours(8)).toISOString(),
        endDate: new Date(new Date(end).setHours(7 + 24)).toISOString(),
    };
}

export async function getActivePlayers(
    start: number | string | Date,
    end: number | string | Date,
): Promise<ActivePlayerSeries> {
    return apiRequest(
        {
            method: 'GET',
            url: '/api/statistics/active/user',
            params: { unit: 'DAY', ...timeRangeParams(start, end) },
        },
        activePlayerSeriesSchema,
    );
}

export async function getTopActivePlayers(
    n: number,
    start: number | string | Date,
    end: number | string | Date,
): Promise<TopActiveItem[]> {
    return apiRequest(
        {
            method: 'GET',
            url: '/api/statistics/top/active',
            params: { N: n, ...timeRangeParams(start, end) },
        },
        z.array(topActiveItemSchema),
    );
}

export async function getRoleRate(
    start: number | string | Date,
    end: number | string | Date,
): Promise<RoleRateItem[]> {
    return apiRequest(
        {
            method: 'GET',
            url: '/api/statistics/rate/role',
            params: timeRangeParams(start, end),
        },
        z.array(roleRateItemSchema),
    );
}

export async function getRegenerateTimeline(n = 10): Promise<RegenerateItem[]> {
    return apiRequest(
        { method: 'GET', url: '/api/statistics/regenerate', params: { N: n } },
        z.array(regenerateItemSchema),
    );
}

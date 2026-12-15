import { z } from 'zod';
import { apiRequest } from '../../lib/http';

const kvValueSchema = z.string().nullable().transform((value) => value ?? '');

export async function getKv(key: string): Promise<string> {
    return apiRequest({ method: 'GET', url: '/api/kv', params: { key } }, kvValueSchema);
}

export async function saveKv(key: string, value: string): Promise<string> {
    return apiRequest(
        { method: 'POST', url: '/api/kv', data: { key, value } },
        kvValueSchema,
    );
}

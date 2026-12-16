import { z } from 'zod';

export const userInfoSchema = z
    .object({
        username: z.string(),
        password: z.string().optional(),
        displayName: z.string().nullish(),
        photoURL: z.string().nullish(),
    })
    .loose();

export const initStatusSchema = z
    .object({
        code: z.number().optional(),
        msg: z.string().optional(),
        data: z.unknown().optional(),
        initialized: z.boolean().optional(),
        isFirst: z.boolean().optional(),
    })
    .loose();

export type UserInfo = z.infer<typeof userInfoSchema>;
export type InitStatus = z.infer<typeof initStatusSchema>;

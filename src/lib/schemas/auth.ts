import { z } from 'zod';

export const loginFormSchema = z.object({
    username: z.string().trim().min(1, '请输入用户名'),
    password: z.string().min(1, '请输入密码'),
    remember: z.boolean().optional(),
});

export const loginResponseSchema = z.object({
    username: z.string(),
    displayName: z.string().nullish(),
    photoURL: z.string().nullish(),
});

export const profileFormSchema = z.object({
    username: z.string().trim().min(1, '请输入用户名'),
    displayName: z.string().trim().min(1, '请输入显示名称'),
    password: z.string().min(1, '请输入密码'),
    photoURL: z.string().optional(),
});

export type LoginFormValues = z.infer<typeof loginFormSchema>;
export type LoginResponse = z.infer<typeof loginResponseSchema>;
export type ProfileFormValues = z.infer<typeof profileFormSchema>;

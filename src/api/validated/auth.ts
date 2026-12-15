import { z } from 'zod';
import { apiAction, apiRequest, rawRequest } from '../../lib/http';
import { loginFormSchema, loginResponseSchema, type LoginFormValues } from '../../lib/schemas';

export const userSchema = z.object({
    username: z.string(),
    displayName: z.string().nullish(),
    photoURL: z.string().nullish(),
}).loose();

export type UserInfo = z.infer<typeof userSchema>;

export async function login(payload: LoginFormValues) {
    const body = loginFormSchema.parse(payload);
    return apiRequest(
        { method: 'POST', url: '/api/login', data: { username: body.username, password: body.password } },
        loginResponseSchema,
    );
}

export async function getCurrentUser() {
    return apiRequest({ method: 'GET', url: '/api/user' }, userSchema);
}

export async function logout() {
    await apiAction({ method: 'POST', url: '/api/logout' });
}

export async function isFirstInit(): Promise<boolean> {
    const envelope = await rawRequest(
        { method: 'GET', url: '/api/init' },
        z.object({ code: z.number() }).loose(),
    );
    return envelope.code === 200;
}

export async function initFirst(payload: LoginFormValues & { displayName?: string; photoURL?: string }) {
    await apiAction({
        method: 'POST',
        url: '/api/init',
        data: {
            userInfo: {
                username: payload.username,
                password: payload.password,
                displayName: payload.displayName,
                photoURL: payload.photoURL,
            },
        },
    });
}

export async function changePassword(newPassword: string) {
    await apiAction({
        method: 'POST',
        url: '/api/change/password',
        data: { newPassword },
    });
}

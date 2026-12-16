import { create } from 'zustand';
import { message } from '../lib/feedback';
import { ApiError, api } from '../shared/api/http';
import type { UserInfo } from '../entities/auth/schemas';
import i18next from '../locales/i18n';

export interface User {
    displayName: string;
    photoURL: string;
    username: string;
}

interface UserState {
    user: User | null;
    loading: boolean;
    initialized: boolean;
    fetchUser: () => Promise<void>;
    clearUser: () => void;
}

export const useUserStore = create<UserState>((set, get) => ({
    user: null,
    loading: false,
    initialized: false,

    fetchUser: async () => {
        if (get().loading) return;
        set({ loading: true });
        try {
            const user = await api.get<UserInfo>('/api/v2/user');
            set({
                user: {
                    username: user.username,
                    displayName: user.displayName ?? '',
                    photoURL: user.photoURL ?? '',
                },
                loading: false,
                initialized: true,
            });
        } catch (err: unknown) {
            if (err instanceof ApiError && err.status === 401) {
                localStorage.removeItem('token');
                localStorage.removeItem('user');
            } else {
                console.error('fetch user failed:', err instanceof Error ? err.message : String(err));
                message.warning(i18next.t('error.fetchUserFailed'));
            }
            set({ user: null, loading: false, initialized: true });
        }
    },

    clearUser: () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        set({ user: null, loading: false, initialized: false });
    },
}));
